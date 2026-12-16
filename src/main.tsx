import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {closed,due,select,statuses,today,validate,type Input,type Job} from './domain.ts'
import {local,api} from './repository.ts'
import './style.css'

const repo=import.meta.env.VITE_DEMO_MODE==='true'?local:api
const themeKey='job-tracker:theme'
const root=document.documentElement
try{
 const saved=localStorage.getItem(themeKey)
 if(saved==='light'||saved==='dark')root.dataset.theme=saved
}catch{/* The app can still follow the system theme. */}

function ThemeSelect(){
 return <select aria-label="Color theme" defaultValue={root.dataset.theme??'system'} onChange={event=>{
 const theme=event.currentTarget.value
 root.dataset.theme=theme
 try{localStorage.setItem(themeKey,theme)}catch{/* Keep the theme for this page. */}
 }}>
 <option value="system">System theme</option>
 <option value="light">Light theme</option>
 <option value="dark">Dark theme</option>
 </select>
}

const label=(s:string)=>s[0].toUpperCase()+s.slice(1)
const options=statuses.map(s=><option key={s} value={s}>{label(s)}</option>)
const columns={company:'Company / Role',appliedOn:'Applied',followUpOn:'Follow-up'}
type Sort=keyof typeof columns
const keys=Object.keys(columns) as Sort[]
function date(d:string,day:string){
 return new Date(d+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:d.slice(0,4)!==day.slice(0,4)?'numeric':undefined})
}
function App(){
 const [day,setDay]=useState(today()),[rows,setRows]=useState<Job[]>([])
 const [state,setState]=useState('loading'),[edit,setEdit]=useState<Job|null>()
 const [addedId,setAddedId]=useState<string>()
 const [q,search]=useState(''),[status,filter]=useState(''),[view,show]=useState('')
 const [sort,setSort]=useState<Sort>('appliedOn'),[dir,order]=useState(-1)
 function clear(){search('');filter('');show('');setAddedId(undefined)}
 async function load(reset=false){
 if(reset&&!confirm('Replace all demo entries with new samples?'))return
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
 function heading(k:Sort){
 return <th aria-sort={sort!==k?'none':dir===1?'ascending':'descending'}><button onClick={()=>{order(sort===k?-dir:1);setSort(k)}}>{columns[k]} {sort===k&&(dir===1?'↑':'↓')}</button></th>
 }
 return <main><header><h1>Applications</h1><div className="header-actions">
 <ThemeSelect/>
 <button className="primary" disabled={state!=='ready'} onClick={()=>setEdit(null)}>+ Add application</button>
 </div></header>
 <nav>{['','overdue','today'].map((v,i)=><button key={v} aria-pressed={view===v} onClick={()=>show(v)}>{['All','Overdue','Due today'][i]} <small>{v?rows.filter(j=>due(j,day)===v).length:rows.length}</small></button>)}</nav>
 <section><input type="search" aria-label="Search" placeholder="Search company or role" value={q} onChange={e=>search(e.target.value)}/>
 <select aria-label="Status" value={status} onChange={e=>filter(e.target.value)}><option value="">All statuses</option>{options}</select>
 <select className="mobile" aria-label="Sort" value={sort+dir} onChange={e=>{const [key]=keys.filter(k=>e.target.value.startsWith(k));setSort(key);order(Number(e.target.value.slice(key.length)))}}>
 {keys.flatMap(k=>[1,-1].map(n=><option key={k+n} value={k+n}>{columns[k]} {n===1?'↑':'↓'}</option>))}</select>
 {(view||status||q)&&<button onClick={clear}>Clear filters</button>}<small>{list.length} shown</small></section>
 {addedIsHidden&&<p><span role="status">Application added. Current filters hide it.</span> <button onClick={clear}>Show all</button></p>}
 {state==='loading'?<p>Loading applications…</p>:state==='error'?<p role="alert">Couldn’t load applications. <button onClick={()=>load()}>Retry</button></p>:!list.length?<p>{rows.length?'No applications match these filters.':'No applications yet.'}</p>:
 <table><thead><tr>{heading('company')}<th>Status</th>{heading('appliedOn')}{heading('followUpOn')}</tr></thead>
 <tbody>{list.map(j=><tr key={j.id} onClick={()=>setEdit(j)}>
 <td><button onClick={()=>setEdit(j)}>{j.company}</button><small>{j.role}</small><small className="mobile">{label(j.status)}</small></td>
 <td>{label(j.status)}</td><td>{date(j.appliedOn,day)}</td>
 <td className={due(j,day)}>{!j.followUpOn?'—':j.followUpOn===day?'Today':date(j.followUpOn,day)}{due(j,day)==='overdue'&&' · Overdue'}</td></tr>)}</tbody></table>}
 <footer>{repo.reset?<><span>Demo · Saved in this browser</span><button onClick={()=>load(true)}>Reset demo</button></>:<span>Local database</span>}
 {!import.meta.env.DEV&&<a href="./docs/">API docs</a>}</footer>
 {edit!==undefined&&<Editor job={edit} day={day} close={()=>setEdit(undefined)} done={j=>{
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
 }}/>}</main>
}
function Editor({job,day,close,done}:{job:Job|null,day:string,close:()=>void,done:(j?:Job)=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 const [status,set]=useState<Input['status']>(job?.status??'applied')
 const [follow,change]=useState(job?.followUpOn??''),[dirty,mark]=useState(false)
 const [busy,wait]=useState(false),[error,fail]=useState('')
 useEffect(()=>{ref.current!.showModal()},[])
 function cancel(){if(!busy&&(!dirty||confirm('Discard changes?')))close()}
 async function submit(form?:FormData){
 if(busy)return
 wait(true);fail('')
 try{
 if(!form&&job){await repo.remove(job.id);done();return}
 const get=(k:string)=>String(form!.get(k)||'')
 const data=validate({company:get('company'),role:get('role'),status,appliedOn:get('appliedOn'),followUpOn:closed(status)?null:follow||null,url:get('url'),notes:get('notes')},today())
 done(await (job?repo.replace(job.id,data):repo.create(data)))
 }catch(e){fail(e instanceof Error&&e.name==='Error'?e.message:'Changes weren’t saved. Please retry.')}
 finally{wait(false)}
 }
 return <dialog ref={ref} aria-label="Application" onCancel={e=>{e.preventDefault();cancel()}}>
 <form onChange={()=>mark(true)} onSubmit={e=>{e.preventDefault();submit(new FormData(e.currentTarget))}}>
 <h2>{job?'Edit':'Add'} application</h2>
 <fieldset disabled={busy}>
 <label>Company<input autoFocus required name="company" maxLength={120} defaultValue={job?.company}/></label>
 <label>Role<input required name="role" maxLength={120} defaultValue={job?.role}/></label>
 <label>Status<select value={status} onChange={e=>set(e.target.value as Input['status'])}>{options}</select></label>
 <label>Applied<input required type="date" name="appliedOn" max={day} defaultValue={job?.appliedOn??day}/></label>
 <label>Follow-up date<input type="date" aria-describedby="follow-up-help" disabled={closed(status)} value={follow} onChange={e=>change(e.target.value)}/></label>
 <small id="follow-up-help">When you plan to contact the employer again.</small>
 {follow&&(closed(status)?<small>Saving will clear this reminder.</small>:<button type="button" onClick={()=>{change('');mark(true)}}>Mark done</button>)}
 <label>Posting link<input type="url" name="url" maxLength={2048} defaultValue={job?.url??''}/></label>
 <label>Notes<textarea name="notes" rows={4} maxLength={4000} defaultValue={job?.notes??''}/></label>
 {job&&<button type="button" className="overdue" onClick={()=>{if(confirm('Delete '+job.role+' at '+job.company+'?'))submit()}}>Delete application</button>}
 </fieldset>
 <footer>{error&&<div role="alert">{error}</div>}<button type="button" onClick={cancel}>Cancel</button><button disabled={busy} className="primary">Save</button></footer>
 </form></dialog>
}
createRoot(document.getElementById('root')!).render(<App/>)
