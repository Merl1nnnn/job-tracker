export const statuses=['applied','interview','offer','rejected','withdrawn'] as const
export const followUpViews=['','overdue','today','upcoming'] as const
export type FollowUpView=typeof followUpViews[number]
export type Input={company:string,role:string,status:typeof statuses[number],appliedOn:string,followUpOn:string|null,url:string|null,notes:string|null}
export type Job=Input & {id:string}
export const closed=(s:string)=>s==='rejected'||s==='withdrawn'
export function today(zone?:string){
 const parts=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'})
 return parts.format(new Date())
}
export function shift(day:string,n:number){
 const d=new Date(day+'T12:00:00Z')
 d.setUTCDate(d.getUTCDate()+n)
 return d.toISOString().slice(0,10)
}
function valid(d:string){
 return /^\d{4}-\d\d-\d\d$/.test(d)&&d>='0001-01-01'&&Number.isFinite(Date.parse(d))&&shift(d,0)===d
}
export function isPostingUrl(url:string){
 return /^https?:\/\//i.test(url)&&URL.canParse(url)
}
export function validate(x:Input,day:string):Input{
 const required=['company','role','status','appliedOn']
 const optional=['url','followUpOn','notes']
 if(!x||Object.keys(x).length!==7||required.some(k=>typeof x[k as keyof Input]!=='string')||
 optional.some(k=>x[k as keyof Input]!==null&&typeof x[k as keyof Input]!=='string')||JSON.stringify(x).includes('\\u0000'))throw Error('Invalid application fields.')
 const company=x.company.trim(),role=x.role.trim(),url=x.url?.trim()||null,notes=x.notes?.trim()||null
 if(!company||!role||Math.max(company.length,role.length)>120)throw Error('Enter company and role (up to 120 characters).')
 if(!statuses.includes(x.status))throw Error('Invalid status.')
 if(!valid(x.appliedOn)||x.appliedOn>day)throw Error('Check the application date.')
 if(x.followUpOn!==null&&(closed(x.status)||!valid(x.followUpOn)||x.followUpOn<x.appliedOn))throw Error('Check the follow-up date.')
 if(url&&(url.length>2048||!isPostingUrl(url)))throw Error('Use an HTTP or HTTPS link.')
 if(notes&&notes.length>4000)throw Error('Notes exceed 4000 characters.')
 return {...x,company,role,url,notes}
}
export function due(j:Input,day:string){
 return !j.followUpOn||j.followUpOn>day?'later':j.followUpOn===day?'today':'overdue'
}
export function matchesFollowUp(j:Input,day:string,view:FollowUpView){
 if(view==='')return true
 if(view==='upcoming')return j.followUpOn!==null&&j.followUpOn>day&&j.followUpOn<=shift(day,7)
 return due(j,day)===view
}
export function select(rows:Job[],day:string,view:FollowUpView,status:string,q:string,key:'company'|'appliedOn'|'followUpOn',dir:number){
 const term=q.trim().toLowerCase()
 return rows.filter(j=>matchesFollowUp(j,day,view)&&(!status||j.status===status)&&[j.company,j.role].some(s=>s.toLowerCase().includes(term)))
 .sort((a,b)=>{
 const x=a[key],y=b[key]
 return (x&&y?dir*x.localeCompare(y):Number(!x)-Number(!y))||a.id.localeCompare(b.id)
 })
}
