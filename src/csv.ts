import type {Job} from './domain.ts'
import type {Copy} from './i18n.ts'

function cell(value:string|null){
 const text=value??''
 const prefix=/^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/.test(text)?"'":''
 return '"'+prefix+text.replaceAll('"','""')+'"'
}

export function applicationsCsv(rows:Job[],copy:Copy){
 const header=[copy.company,copy.role,copy.status,copy.appliedOn,copy.followUpDate,copy.postingLink,copy.notes]
 const records=rows.map(job=>[
  job.company,job.role,copy[job.status],job.appliedOn,job.followUpOn,job.url,job.notes
 ])
 return '\uFEFF'+[header,...records].map(record=>record.map(cell).join(',')).join('\r\n')+'\r\n'
}
