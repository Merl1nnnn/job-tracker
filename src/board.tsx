import React from 'react'
import {due,statuses,type Input,type Job} from './domain.ts'
import type {Copy} from './i18n.ts'

type Props={
 rows:Job[]
 day:string
 copy:Copy
 formatDate:(value:string)=>string
 disabled:boolean
 edit:(job:Job)=>void
 changeStatus:(job:Job,status:Input['status'])=>void
}

export function JobBoard({rows,day,copy,formatDate,disabled,edit,changeStatus}:Props){
 return <div className="job-board">
  {statuses.map(status=>{
   const jobs=rows.filter(job=>job.status===status)
   return <section className="board-column" key={status} aria-label={copy[status]}>
    <h2>{copy[status]} <small>{jobs.length}</small></h2>
    <ul>{jobs.map(job=>{
     const reminder=due(job,day)
     return <li className="board-card" key={job.id}>
      <button className="board-company" disabled={disabled} onClick={()=>edit(job)}>{job.company}</button>
      <p>{job.role}</p>
      <small>{copy.appliedOn} · {formatDate(job.appliedOn)}</small>
      {job.followUpOn&&<small className={reminder}>
       {copy.followUpOn} · {reminder==='today'?copy.today:formatDate(job.followUpOn)}
       {reminder==='overdue'&&' · '+copy.overdue}
      </small>}
      <select value={job.status} disabled={disabled} aria-label={copy.changeStatus+' · '+job.company+' · '+job.role}
       onChange={event=>changeStatus(job,event.currentTarget.value as Input['status'])}>
       {statuses.map(option=><option key={option} value={option}>{copy[option]}</option>)}
      </select>
     </li>
    })}</ul>
   </section>
  })}
 </div>
}
