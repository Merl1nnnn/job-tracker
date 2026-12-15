import {today,shift,statuses,validate,type Input,type Job} from './domain.ts'
export interface Repository{
 list():Promise<Job[]>
 create(input:Input):Promise<Job>
 replace(id:string,input:Input):Promise<Job>
 remove(id:string):Promise<void>
 reset?():Promise<Job[]>
}
const key='job-tracker:v1'
function seed():Job[]{
 const day=today()
 return 'Northline|Forma|Pine Works|Alto Labs|Meridian|Fieldnote|Slate Studio|Eastbank|Kern|Ridge|Woodtype|Orbit Labs|Folio|Copper|Tandem|Rail Works|Vista|Quill'.split('|').map((company,i)=>({
 company,id:crypto.randomUUID(),role:['Backend Developer','TypeScript Developer','Software Engineer Intern','Python Developer','Web Developer','Node.js Developer'][i%6],
 status:statuses[[0,0,1,1,3,0,2,4][i%8]],appliedOn:shift(day,-1-i*2),
 followUpOn:i===2?day:i===3||i===5?shift(day,-i+2):[0,1,6,9].includes(i)?shift(day,i+1):null,url:null,notes:null
 }))
}
function save(rows:Job[]){
 localStorage.setItem(key,JSON.stringify(rows))
 return rows
}
function read():Job[]{
 const raw=localStorage.getItem(key)
 if(raw===null)return save(seed())
 const rows=JSON.parse(raw)
 if(!Array.isArray(rows))throw Error()
 return rows.map(({id,...input})=>{
 if(typeof id!=='string')throw Error()
 return {id,...validate(input,'9999-12-31')}
 })
}
function index(rows:Job[],id:string){
 const i=rows.findIndex(j=>j.id===id)
 if(i<0)throw Error('Entry missing. Reload the page.')
 return i
}
export const local:Repository={
 async list(){return read()},
 async reset(){return save(seed())},
 async create(input){const j={...validate(input,today()),id:crypto.randomUUID()};save([...read(),j]);return j},
 async replace(id,input){const rows=read(),j={...validate(input,today()),id};rows[index(rows,id)]=j;save(rows);return j},
 async remove(id){const rows=read();rows.splice(index(rows,id),1);save(rows)}
}
async function request(method:string,id='',data?:Input){
 const res=await fetch('/api/applications'+(id?'/'+id:''),{method,body:JSON.stringify(data),headers:{'Content-Type':'application/json','X-Time-Zone':Intl.DateTimeFormat().resolvedOptions().timeZone}})
 if(!res.ok)throw Error((await res.json()).message)
 if(res.status!==204)return res.json()
}
export const api:Repository={list:()=>request('GET'),create:x=>request('POST','',x),replace:(id,x)=>request('PUT',id,x),remove:id=>request('DELETE',id)}
