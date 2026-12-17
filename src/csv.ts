import {statuses,type Input,type Job} from './domain.ts'
import {translations,type Copy} from './i18n.ts'
import {validateImportEntry,type ImportEntry} from './import.ts'

const formulaStart=/^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/

function cell(value:string|null){
 const text=value??''
 const prefix=text.startsWith("'")||formulaStart.test(text)?"'":''
 return '"'+prefix+text.replaceAll('"','""')+'"'
}

function columns(copy:Copy){
 return [copy.company,copy.role,copy.status,copy.appliedOn,copy.followUpDate,copy.postingLink,copy.notes]
}

export function applicationsCsv(rows:Job[],copy:Copy){
 const header=[...columns(copy),'ID']
 const records=rows.map(job=>[
  job.company,job.role,copy[job.status],job.appliedOn,job.followUpOn,job.url,job.notes,job.id
 ])
 return '\uFEFF'+[header,...records].map(record=>record.map(cell).join(',')).join('\r\n')+'\r\n'
}

export class CsvImportError extends Error{
 readonly record?:number
 constructor(record?:number){
  super('Invalid CSV')
  this.record=record
 }
}

function parseRecords(content:string){
 const records:{number:number,fields:string[]}[]=[]
 let fields:string[]=[],field='',quoted=false,closed=false,number=1
 const text=content.replace(/^\uFEFF/,'')
 function finishField(){
  fields.push(field)
  field=''
  closed=false
 }
 function finishRecord(){
  finishField()
  if(fields.length>1||fields[0].trim())records.push({number,fields})
  fields=[]
  number++
 }

 for(let i=0;i<text.length;i++){
  const char=text[i]
  if(quoted){
   if(char==='"'){
    if(text[i+1]==='"'){field+='"';i++}
    else{quoted=false;closed=true}
   }else field+=char
  }else if(char===','){
   finishField()
  }else if(char==='\r'||char==='\n'){
   finishRecord()
   if(char==='\r'&&text[i+1]==='\n')i++
  }else if(char==='"'&&!field&&!closed){
   quoted=true
  }else if(closed||char==='"'){
   throw new CsvImportError(number)
  }else field+=char
 }

 if(quoted)throw new CsvImportError(number)
 if(field||fields.length||closed)finishRecord()
 return records
}

function decode(value:string,hasId:boolean){
 if(!value.startsWith("'"))return value
 const text=value.slice(1)
 return formulaStart.test(text)||(hasId&&text.startsWith("'"))?text:value
}

export function importCsv(content:string,day:string):ImportEntry[]{
 const [header,...records]=parseRecords(content)
 const headings=header?.fields.map(value=>value.trim())
 if(!headings)throw new CsvImportError()
 const hasId=headings.at(-1)==='ID'
 const labels=hasId?headings.slice(0,-1):headings
 const copy=Object.values(translations).find(language=>{
  const expected=columns(language)
  return labels.length===expected.length&&labels.every((label,index)=>label===expected[index])
 })
 if(!copy)throw new CsvImportError()

 return records.map(({number,fields})=>{
  if(fields.length!==headings.length)throw new CsvImportError(number)
  const [company,role,statusLabel,appliedOn,followUpOn,url,notes,id]=fields.map(value=>decode(value,hasId))
  const status=statuses.find(key=>copy[key]===statusLabel.trim()||key===statusLabel.trim())
  if(!status)throw new CsvImportError(number)
  const input:Input={company,role,status,appliedOn:appliedOn.trim(),followUpOn:followUpOn.trim()||null,url,notes}
  try{return validateImportEntry({...input,id:id?.trim()||undefined},day)}
  catch{throw new CsvImportError(number)}
 })
}
