import {validate,type Input,type Job} from './domain.ts'

export type ImportEntry=Input & {id?:string}
export type ImportResult={rows:Job[],added:number,skipped:number}
export type ConfirmedImport={entries:ImportEntry[],expected:number[],selected?:number[]}

export class ImportChangedError extends Error{
 constructor(){super('Import preview changed.')}
}

export function validateImportEntry(entry:ImportEntry,day:string):ImportEntry{
 const {id,...input}=entry
 if(id!==undefined&&(typeof id!=='string'||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)))throw Error('Invalid ID.')
 const data=validate(input,day)
 return id===undefined?data:{...data,id:id.toLowerCase()}
}

function contentKey(job:Input){
 return JSON.stringify([job.company,job.role,job.status,job.appliedOn,job.followUpOn,job.url,job.notes])
}

export function planImport(rows:Job[],entries:ImportEntry[]):number[]{
 const byId=new Map(rows.map(job=>[job.id,job]))
 const available=new Map<string,number>()
 function count(job:Input,change:number){
  const key=contentKey(job)
  available.set(key,(available.get(key)??0)+change)
 }
 for(const job of rows)count(job,1)

 const seen=new Set<string>()
 const unmatched:number[]=[]
 entries.forEach((entry,index)=>{
  if(entry.id&&seen.has(entry.id))return
  if(entry.id)seen.add(entry.id)
  const existing=entry.id?byId.get(entry.id):undefined
  if(existing)count(existing,-1)
  else unmatched.push(index)
 })

 return unmatched.filter(index=>{
  const entry=entries[index]
  const key=contentKey(entry)
  if((available.get(key)??0)>0){
   count(entry,-1)
   return false
  }
  return true
 })
}

export function mergeImport(rows:Job[],entries:ImportEntry[],expected?:number[],selected?:number[]):ImportResult{
 const indices=planImport(rows,entries)
 if(expected&&(indices.length!==expected.length||indices.some((index,i)=>index!==expected[i])))throw new ImportChangedError()
 const selection=selected&&new Set(selected)
 const added=indices.filter(index=>!selection||selection.has(index)).map(index=>({...entries[index],id:entries[index].id??crypto.randomUUID()}))
 return {rows:[...rows,...added],added:added.length,skipped:entries.length-added.length}
}
