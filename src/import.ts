import {validate,type Input,type Job} from './domain.ts'

export type ImportEntry=Input & {id?:string}
export type ImportResult={rows:Job[],added:number,skipped:number}

export function validateImportEntry(entry:ImportEntry,day:string):ImportEntry{
 const {id,...input}=entry
 if(id!==undefined&&(typeof id!=='string'||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)))throw Error('Invalid ID.')
 const data=validate(input,day)
 return id===undefined?data:{...data,id:id.toLowerCase()}
}

function contentKey(job:Input){
 return JSON.stringify([job.company,job.role,job.status,job.appliedOn,job.followUpOn,job.url,job.notes])
}

export function mergeImport(rows:Job[],entries:ImportEntry[]):ImportResult{
 const byId=new Map(rows.map(job=>[job.id,job]))
 const available=new Map<string,number>()
 function count(job:Input,change:number){
  const key=contentKey(job)
  available.set(key,(available.get(key)??0)+change)
 }
 for(const job of rows)count(job,1)

 const seen=new Set<string>()
 const unmatched=entries.filter(entry=>{
  if(!entry.id)return true
  if(seen.has(entry.id))return false
  seen.add(entry.id)
  const existing=byId.get(entry.id)
  if(!existing)return true
  count(existing,-1)
  return false
 })

 const added:Job[]=[]
 for(const entry of unmatched){
  const key=contentKey(entry)
  if((available.get(key)??0)>0){
   count(entry,-1)
  }else{
   added.push({...entry,id:entry.id??crypto.randomUUID()})
  }
 }
 return {rows:[...rows,...added],added:added.length,skipped:entries.length-added.length}
}
