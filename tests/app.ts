import test from 'node:test'
import assert from 'node:assert/strict'
import {select,validate,due,today,shift,type Input,type Job} from '../src/domain.ts'
import {local} from '../src/repository.ts'
import {applicationsCsv} from '../src/csv.ts'
import {translations} from '../src/i18n.ts'
const day='2026-12-15'
const input:Input={company:' North ',role:'Dev',status:'interview',url:null,notes:null,appliedOn:'2026-12-10',followUpOn:day}
test('calendar boundary',()=>{
 assert.equal(due(input,day),'today')
 assert.equal(due(input,'2026-12-16'),'overdue')
 assert.equal(due(input,'2026-12-14'),'later')
 assert.match(today('Europe/Bratislava'),/^\d{4}-\d\d-\d\d$/)
})
test('validation',()=>{
 assert.equal(validate(input,day).company,'North')
 for(const patch of [{role:' '},{appliedOn:'2026-02-29'},{appliedOn:'2026-12-16'},{status:'withdrawn'},{followUpOn:'2026-12-09'},{url:'javascript:void(0)'}])
 assert.throws(()=>validate({...input,...patch} as Input,day))
})
test('combined filters and null dates last',()=>{
 const rows=[{...input,id:'1',followUpOn:null},{...input,id:'2'}]
 for(const dir of [-1,1])assert.equal(select(rows,day,'','','','followUpOn',dir)[0].id,'2')
 assert.deepEqual(select(rows,day,'today','interview',' NORTH ','company',1),[rows[1]])
})
test('upcoming follow-ups cover tomorrow through seven days from today',()=>{
 const rows:Job[]=[-1,0,1,7,8].map(offset=>({...input,id:String(offset),followUpOn:shift(day,offset)}))
 rows.push({...rows[0],id:'no-date',followUpOn:null})
 assert.deepEqual(select(rows,day,'upcoming','interview',' NORTH ','followUpOn',1).map(j=>j.id),['1','7'])
})
test('CSV export preserves localized text, quoted fields and multiline notes',()=>{
 const csv=applicationsCsv([{
  ...input,id:'1',company:'Київ, "Обрій"',role:'=Developer',notes:'Перший рядок\nДругий рядок',followUpOn:null
 }],translations.uk)
 assert.equal(csv,'\uFEFF"Компанія","Посада","Статус","Дата відгуку","Дата наступного контакту","Посилання на вакансію","Нотатки"\r\n'+
  '"Київ, ""Обрій""","\'=Developer","Співбесіда","2026-12-10","","","Перший рядок\nДругий рядок"\r\n')
})
test('demo CRUD, reset and failed write',async()=>{
 const store=new Map<string,string>()
 Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v)}})
 const rows=await local.list()
 assert.equal(rows.length,18)
 assert.equal(rows.filter(j=>due(j,today())==='overdue').length,2)
 const j=await local.create({...input,appliedOn:today(),followUpOn:null})
 await local.replace(j.id,{...jToInput(j),role:'QA'})
 assert.equal((await local.list()).at(-1)?.role,'QA')
 await local.remove(j.id)
 assert.equal((await local.list()).length,18)
 await local.reset!()
 assert.equal((await local.reset!()).length,18)
 localStorage.setItem=()=>{throw Error('quota')}
 await assert.rejects(local.remove((await local.list())[0].id))
 assert.equal((await local.list()).length,18)
})
function jToInput({id,...rest}:Input&{id:string}){return rest}
