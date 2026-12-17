import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {closed,due,followUpViews,isPostingUrl,matchesFollowUp,select,shift,statuses,today,validate,type FollowUpView,type Input,type Job} from './domain.ts'
import {applicationsCsv,CsvImportError,importCsv} from './csv.ts'
import {JobBoard} from './board.tsx'
import {ImportChangedError,planImport,type ConfirmedImport} from './import.ts'
import {errorKey,languages,translations,type Copy,type Language} from './i18n.ts'
import {local,api} from './repository.ts'
import './style.css'

const repo=import.meta.env.VITE_DEMO_MODE==='true'?local:api
const themeKey='job-tracker:theme'
const languageKey='job-tracker:language'
const displayKey='job-tracker:display'
const root=document.documentElement

function readPreference(key:string){
 try{return localStorage.getItem(key)}
 catch{return null}
}
function savePreference(key:string,value:string){
 try{localStorage.setItem(key,value)}
 catch{/* The preference still applies for this page. */}
}

const savedTheme=readPreference(themeKey)
if(savedTheme==='light'||savedTheme==='dark')root.dataset.theme=savedTheme
const savedLanguage=readPreference(languageKey)
const initialLanguage=savedLanguage==='uk'||savedLanguage==='ru'?savedLanguage:'en'
const locale={en:'en-GB',uk:'uk-UA',ru:'ru-RU'}

function ThemeSelect({copy}:{copy:Copy}){
 return <select aria-label={copy.theme} defaultValue={root.dataset.theme??'system'} onChange={event=>{
  const theme=event.currentTarget.value
  root.dataset.theme=theme
  savePreference(themeKey,theme)
 }}>
  <option value="system">{copy.system}</option>
  <option value="light">{copy.light}</option>
  <option value="dark">{copy.dark}</option>
 </select>
}

const columns={company:'companyRole',appliedOn:'appliedOn',followUpOn:'followUpOn'} as const
type Sort=keyof typeof columns
const keys=Object.keys(columns) as Sort[]
const viewLabels={'':'all',overdue:'overdue',today:'dueToday',upcoming:'upcoming'} as const
type ImportFeedback={type:'done',added:number,skipped:number}|{type:'invalid',record?:number}|{type:'failed'}
type Preview=ConfirmedImport & {selected:number[],fileName:string,message?:'importChanged'|'importError'}

function date(d:string,day:string,language:Language){
 return new Date(d+'T12:00:00').toLocaleDateString(locale[language],{
  day:'numeric',month:'short',year:d.slice(0,4)!==day.slice(0,4)?'numeric':undefined
 })
}

function App(){
 const [language,setLanguage]=useState<Language>(initialLanguage)
 const copy=translations[language]
 const [day,setDay]=useState(today()),[rows,setRows]=useState<Job[]>([])
 const [state,setState]=useState('loading'),[edit,setEdit]=useState<Job|null>()
 const [addedId,setAddedId]=useState<string>()
 const [q,search]=useState(''),[status,filter]=useState(''),[view,show]=useState<FollowUpView>('')
 const [sort,setSort]=useState<Sort>('appliedOn'),[dir,order]=useState(-1)
 const [display,setDisplay]=useState<'list'|'board'>(()=>readPreference(displayKey)==='board'?'board':'list')
 const [updating,setUpdating]=useState(false)
 const [statusFeedback,setStatusFeedback]=useState<keyof Copy>()
 const csvInput=useRef<HTMLInputElement>(null)
 const [importing,setImporting]=useState(false)
 const [feedback,setFeedback]=useState<ImportFeedback>()
 const [preview,setPreview]=useState<Preview>()

 useEffect(()=>{
  root.lang=language
  document.title=copy.applications+' · Job Tracker'
 },[language,copy])

 function clear(){search('');filter('');show('');setAddedId(undefined)}
 async function load(reset=false){
  if(reset&&!confirm(copy.resetConfirm))return
  setState('loading')
  try{setRows(await (reset?repo.reset!():repo.list()));if(reset)clear();setState('ready')}
  catch{setState('error')}
 }
 useEffect(()=>{
  void load()
  let timer:number
  function refresh(){
   setDay(today())
   const next=new Date()
   next.setHours(24,0,0,0)
   clearTimeout(timer)
   timer=window.setTimeout(refresh,next.getTime()-Date.now()+50)
  }
  refresh();window.addEventListener('focus',refresh)
  return ()=>{clearTimeout(timer);window.removeEventListener('focus',refresh)}
 },[])

 const list=select(rows,day,view,status,q,sort,dir)
 const addedIsHidden=addedId!==undefined&&!list.some(j=>j.id===addedId)
 const canWrite=state==='ready'&&!importing&&!updating
 async function changeStatus(job:Job,status:Input['status']){
  if(!canWrite||status===job.status)return
  if(closed(status)&&job.followUpOn&&!confirm(copy.closeStatusConfirm))return
  setStatusFeedback(undefined)
  setUpdating(true)
  try{
   const updated=await repo.changeStatus(job.id,status)
   setRows(current=>current.map(row=>row.id===updated.id?updated:row))
   setStatusFeedback('statusChanged')
  }catch(error){setStatusFeedback(errorKey(error))}
  finally{setUpdating(false)}
 }
 async function importFile(file:File){
  setFeedback(undefined)
  setImporting(true)
  try{
   const entries=importCsv(await file.text(),today())
   const current=await repo.list()
   setRows(current)
   const expected=planImport(current,entries)
   setPreview({entries,expected,selected:expected,fileName:file.name})
  }catch(error){
   setFeedback(error instanceof CsvImportError?{type:'invalid',record:error.record}:{type:'failed'})
  }finally{setImporting(false)}
 }
 async function confirmImport(currentPreview:Preview){
  if(!currentPreview.selected.length)return
  setImporting(true)
  try{
   const {entries,expected,selected}=currentPreview
   const result=await repo.importRows(entries,expected,selected)
   setRows(result.rows)
   setFeedback({type:'done',added:result.added,skipped:result.skipped})
   setPreview(undefined)
  }catch(error){
   if(error instanceof ImportChangedError){
    try{
     const current=await repo.list()
     setRows(current)
     const expected=planImport(current,currentPreview.entries)
     const previousSelection=new Set(currentPreview.selected)
     setPreview({...currentPreview,expected,selected:expected.filter(index=>previousSelection.has(index)),message:'importChanged'})
    }catch{setPreview({...currentPreview,message:'importError'})}
   }else setPreview({...currentPreview,message:'importError'})
  }finally{setImporting(false)}
 }
 function exportCsv(){
  const all=select(rows,day,'','','',sort,dir)
  const file=new Blob([applicationsCsv(all,copy)],{type:'text/csv;charset=utf-8'})
  const url=URL.createObjectURL(file)
  const link=document.createElement('a')
  link.href=url
  link.download='job-tracker-'+today()+'.csv'
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 function heading(k:Sort){
  return <th aria-sort={sort!==k?'none':dir===1?'ascending':'descending'}><button onClick={()=>{order(sort===k?-dir:1);setSort(k)}}>{copy[columns[k]]} {sort===k&&(dir===1?'↑':'↓')}</button></th>
 }

 return <main>
  <header>
   <h1>{copy.applications}</h1>
   <div className="header-actions">
    <select aria-label={copy.language} value={language} onChange={event=>{
     const chosen=event.currentTarget.value as Language
     setLanguage(chosen)
     savePreference(languageKey,chosen)
    }}>
     {Object.entries(languages).map(([code,name])=><option key={code} value={code} lang={code}>{name}</option>)}
    </select>
    <ThemeSelect copy={copy}/>
    <button className="primary" disabled={!canWrite} onClick={()=>setEdit(null)}>+ {copy.add}</button>
   </div>
  </header>
  <nav>{followUpViews.map(v=>
   <button key={v} aria-pressed={view===v} onClick={()=>show(v)}>
    <span>{copy[viewLabels[v]]}</span>
    <small>{v?rows.filter(j=>matchesFollowUp(j,day,v)).length:rows.length}</small>
   </button>
  )}</nav>
  <section className="filters">
   <div className="view-switch" role="group" aria-label={copy.displayMode}>
    {(['list','board'] as const).map(mode=><button key={mode} aria-pressed={display===mode} onClick={()=>{
     setDisplay(mode)
     savePreference(displayKey,mode)
    }}>{mode==='list'?copy.displayList:copy.displayBoard}</button>)}
   </div>
   <input type="search" aria-label={copy.search} placeholder={copy.searchPlaceholder} value={q} onChange={e=>search(e.target.value)}/>
   <select aria-label={copy.status} value={status} onChange={e=>filter(e.target.value)}>
    <option value="">{copy.allStatuses}</option>
    {statuses.map(s=><option key={s} value={s}>{copy[s]}</option>)}
   </select>
   <select className={display==='list'?'mobile':undefined} aria-label={copy.sort} value={sort+dir} onChange={e=>{
    const [key]=keys.filter(k=>e.target.value.startsWith(k))
    setSort(key);order(Number(e.target.value.slice(key.length)))
   }}>
    {keys.flatMap(k=>[1,-1].map(n=><option key={k+n} value={k+n}>{copy[columns[k]]} {n===1?'↑':'↓'}</option>))}
   </select>
   <div className="list-tools">
    {(view||status||q)&&<button onClick={clear}>{copy.clear}</button>}
    <small>{copy.shown.replace('{count}',String(list.length))}</small>
    <button className="csv-action" disabled={!canWrite||rows.length===0} onClick={exportCsv}>{copy.exportCsv}</button>
    <button className="csv-action" disabled={!canWrite} onClick={()=>csvInput.current?.click()}>{importing?copy.importingCsv:copy.importCsv}</button>
    <input ref={csvInput} type="file" accept=".csv,text/csv" hidden onChange={event=>{
     const file=event.currentTarget.files?.[0]
     event.currentTarget.value=''
     if(file&&canWrite)void importFile(file)
    }}/>
   </div>
  </section>
  {feedback?.type==='done'&&<p role="status">{copy.importedCsv.replace('{added}',String(feedback.added)).replace('{skipped}',String(feedback.skipped))}</p>}
  {feedback?.type==='invalid'&&<p role="alert">{feedback.record?copy.invalidCsvRecord.replace('{record}',String(feedback.record)):copy.invalidCsv}</p>}
  {feedback?.type==='failed'&&<p role="alert">{copy.importError}</p>}
  {statusFeedback&&<p role={statusFeedback==='statusChanged'?'status':'alert'}>{copy[statusFeedback]}</p>}
  {addedIsHidden&&<p><span role="status">{copy.addedHidden}</span> <button onClick={clear}>{copy.showAll}</button></p>}
  {state==='loading'?<p>{copy.loading}</p>:state==='error'?<p role="alert">{copy.loadError} <button onClick={()=>load()}>{copy.retry}</button></p>:!list.length?<p>{rows.length?copy.noMatches:copy.empty}</p>:display==='board'?
   <JobBoard rows={list} day={day} copy={copy} formatDate={value=>date(value,day,language)} disabled={!canWrite} edit={setEdit} changeStatus={changeStatus}/>:
   <table>
    <thead><tr>{heading('company')}<th>{copy.status}</th>{heading('appliedOn')}{heading('followUpOn')}</tr></thead>
    <tbody>{list.map(j=><tr key={j.id} onClick={()=>{if(canWrite)setEdit(j)}}>
     <td>
      <button disabled={!canWrite} onClick={()=>setEdit(j)}>{j.company}</button>
      <small>{j.role}{j.url&&isPostingUrl(j.url)&&
       <a className="posting-link" href={j.url} target="_blank" rel="noreferrer" aria-label={copy.openPosting+' · '+j.company+' · '+j.role} onClick={event=>event.stopPropagation()}>{copy.openPosting}</a>
      }</small>
      <small className="mobile">{copy[j.status]}</small>
     </td>
     <td>{copy[j.status]}</td><td>{date(j.appliedOn,day,language)}</td>
     <td className={due(j,day)}>
      {!j.followUpOn?'—':j.followUpOn===day?copy.today:date(j.followUpOn,day,language)}
      {due(j,day)==='overdue'&&' · '+copy.overdue}
     </td>
    </tr>)}</tbody>
   </table>}
  <footer>
   {repo.reset?<><span>{copy.demo}</span><button disabled={importing||updating} onClick={()=>load(true)}>{copy.reset}</button></>:<span>{copy.database}</span>}
   {!import.meta.env.DEV&&<a href="./docs/">{copy.apiDocs}</a>}
  </footer>
  {preview&&<ImportPreview preview={preview} day={day} language={language} busy={importing}
   close={()=>setPreview(undefined)} confirm={()=>confirmImport(preview)} select={selected=>setPreview({...preview,selected})}/>}
  {edit!==undefined&&<Editor job={edit} day={day} copy={copy} close={()=>setEdit(undefined)} done={j=>{
   const next=rows.filter(r=>r.id!==edit?.id)
   setAddedId(undefined)
   if(j){
    next.push(j)
    if(!select([j],day,view,status,q,sort,dir).length){
     if(edit===null)setAddedId(j.id)
     else clear()
    }
   }
   setRows(next);setEdit(undefined)
  }}/>}
 </main>
}

function ImportPreview({preview,day,language,busy,close,confirm,select}:{preview:Preview,day:string,language:Language,busy:boolean,close:()=>void,confirm:()=>void,select:(indices:number[])=>void}){
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{dialog.current!.showModal()},[])
 const copy=translations[language]
 const additions=new Set(preview.expected)
 const selected=new Set(preview.selected)
 const skipped=preview.entries.filter((_,index)=>!additions.has(index))
 function entryDetails(entry:Preview['entries'][number]){
  return <span><strong>{entry.company}</strong> · {entry.role}
   <small>{copy[entry.status]} · {date(entry.appliedOn,day,language)}</small>
  </span>
 }

 return <dialog ref={dialog} className="import-preview" aria-labelledby="import-preview-title" onCancel={event=>{
  event.preventDefault()
  if(!busy)close()
 }}>
  <h2 id="import-preview-title">{copy.importPreview}</h2>
  <p>{preview.fileName}</p>
  {preview.message&&<p role="alert">{copy[preview.message]}</p>}
  <section className="preview-group" aria-label={copy.importAdd}>
   <h3>{copy.importAdd} ({additions.size})</h3>
   {additions.size>0&&<>
    <div className="preview-tools">
     <small role="status">{copy.importSelected.replace('{count}',String(selected.size))}</small>
     <button disabled={busy||selected.size===additions.size} onClick={()=>select(preview.expected)}>{copy.selectAll}</button>
     <button disabled={busy||!selected.size} onClick={()=>select([])}>{copy.clearSelection}</button>
    </div>
    <ul>{preview.expected.map(index=><li key={index}>
     <label className="preview-choice">
      <input type="checkbox" checked={selected.has(index)} disabled={busy} onChange={event=>{
       if(event.currentTarget.checked)selected.add(index)
       else selected.delete(index)
       select(preview.expected.filter(candidate=>selected.has(candidate)))
      }}/>
      {entryDetails(preview.entries[index])}
     </label>
    </li>)}</ul>
   </>}
  </section>
  <section className="preview-group" aria-label={copy.importSkip}>
   <h3>{copy.importSkip} ({skipped.length})</h3>
   {skipped.length>0&&<ul>{skipped.map((entry,index)=><li key={index}>{entryDetails(entry)}</li>)}</ul>}
  </section>
  <footer className="preview-actions">
   <button autoFocus disabled={busy} onClick={close}>{additions.size?copy.cancel:copy.close}</button>
   {additions.size>0&&<button className="primary" disabled={busy||!selected.size} onClick={confirm}>{busy?copy.importingCsv:copy.importConfirm}</button>}
  </footer>
 </dialog>
}

const quickDates=[[1,'tomorrow'],[3,'inThreeDays'],[7,'inOneWeek']] as const

function Editor({job,day,copy,close,done}:{job:Job|null,day:string,copy:Copy,close:()=>void,done:(j?:Job)=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 const [status,set]=useState<Input['status']>(job?.status??'applied')
 const [follow,change]=useState(job?.followUpOn??''),[dirty,mark]=useState(false)
 const [busy,wait]=useState(false),[error,fail]=useState<keyof Copy>()
 const isClosed=closed(status)
 useEffect(()=>{ref.current!.showModal()},[])
 function cancel(){if(!busy&&(!dirty||confirm(copy.discard)))close()}
 function setFollowUp(value:string){change(value);mark(true)}
 async function submit(form?:FormData){
  if(busy)return
  wait(true);fail(undefined)
  try{
   if(!form&&job){await repo.remove(job.id);done();return}
   const get=(k:string)=>String(form!.get(k)||'')
   const data=validate({company:get('company'),role:get('role'),status,appliedOn:get('appliedOn'),followUpOn:isClosed?null:follow||null,url:get('url'),notes:get('notes')},today())
   done(await (job?repo.replace(job.id,data):repo.create(data)))
  }catch(e){fail(errorKey(e))}
  finally{wait(false)}
 }

 return <dialog ref={ref} aria-labelledby="editor-title" onCancel={e=>{e.preventDefault();cancel()}}>
  <form onChange={()=>mark(true)} onSubmit={e=>{e.preventDefault();submit(new FormData(e.currentTarget))}}>
   <h2 id="editor-title">{job?copy.edit:copy.add}</h2>
   <fieldset disabled={busy}>
    <label>{copy.company}<input autoFocus required name="company" maxLength={120} defaultValue={job?.company}/></label>
    <label>{copy.role}<input required name="role" maxLength={120} defaultValue={job?.role}/></label>
    <label>{copy.status}<select value={status} onChange={e=>set(e.target.value as Input['status'])}>
     {statuses.map(s=><option key={s} value={s}>{copy[s]}</option>)}
    </select></label>
    <label>{copy.appliedOn}<input required type="date" name="appliedOn" max={day} defaultValue={job?.appliedOn??day}/></label>
    <label>{copy.followUpDate}<input type="date" aria-describedby="follow-up-help" disabled={isClosed} value={follow} onChange={e=>setFollowUp(e.target.value)}/></label>
    <small id="follow-up-help">{copy.followUpHelp}</small>
    {isClosed?follow&&<p><small>{copy.clearReminder}</small></p>:
     <div className="follow-up-actions">
      {quickDates.map(([offset,key])=><button key={key} type="button" onClick={()=>setFollowUp(shift(today(),offset))}>{copy[key]}</button>)}
      {follow&&<button type="button" onClick={()=>setFollowUp('')}>{copy.markDone}</button>}
     </div>}
    <label>{copy.postingLink}<input type="url" name="url" maxLength={2048} defaultValue={job?.url??''}/></label>
    <label>{copy.notes}<textarea name="notes" rows={4} maxLength={4000} defaultValue={job?.notes??''}/></label>
    {job&&<button type="button" className="overdue" onClick={()=>{
     if(confirm(copy.deleteConfirm+'\n'+job.role+' · '+job.company))submit()
    }}>{copy.delete}</button>}
   </fieldset>
   <footer>
    {error&&<div role="alert">{copy[error]}</div>}
    <button type="button" onClick={cancel}>{copy.cancel}</button>
    <button disabled={busy} className="primary">{copy.save}</button>
   </footer>
  </form>
 </dialog>
}

createRoot(document.getElementById('root')!).render(<App/>)
