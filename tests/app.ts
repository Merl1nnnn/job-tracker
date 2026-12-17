import test from 'node:test'
import assert from 'node:assert/strict'
import {select,validate,due,today,shift,type Input,type Job} from '../src/domain.ts'
import {local} from '../src/repository.ts'
import {applicationsCsv,CsvImportError,importCsv} from '../src/csv.ts'
import {translations} from '../src/i18n.ts'
import {ImportChangedError,mergeImport,planImport} from '../src/import.ts'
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
 const job={...input,id:'b7436548-912a-4de4-81db-d135e2aef518',company:'Київ, "Обрій"',role:'=Developer',notes:"'Перший рядок\nДругий рядок",followUpOn:null}
 const csv=applicationsCsv([job],translations.uk)
 assert.match(csv,/^\uFEFF"Компанія","Посада","Статус",/)
 assert.ok(csv.includes('"Київ, ""Обрій""","\'=Developer","Співбесіда","2026-12-10","","","\'\'Перший рядок\nДругий рядок"'))
 for(const copy of Object.values(translations))assert.deepEqual(importCsv(applicationsCsv([job],copy),day),[job])
})
test('CSV import accepts older exports and identifies a malformed record',()=>{
 const header='"Company","Role","Status","Applied","Follow-up date","Posting link","Notes"\r\n'
 const record='"North","Dev","Interview","2026-12-10","","",""\r\n'
 assert.deepEqual(importCsv(header+record,day),[{...input,company:'North',followUpOn:null}])
 assert.throws(()=>importCsv(header+record+'"broken',day),error=>error instanceof CsvImportError&&error.record===3)
 assert.throws(()=>importCsv(header+record.replace('2026-12-10','2026-02-31'),day),error=>error instanceof CsvImportError&&error.record===2)
})
test('repeat imports skip matches without overwriting edits or collapsing identical source rows',()=>{
 const entry={...input,company:'North'}
 const [first,second]=[crypto.randomUUID(),crypto.randomUUID()]
 const entries=[{...entry,id:first},{...entry,id:second}]
 const initial=mergeImport([],entries)
 assert.equal(initial.added,2)
 const edited=[{...initial.rows[0],notes:'Updated locally'},initial.rows[1]]
 assert.deepEqual(mergeImport(edited,entries),{rows:edited,added:0,skipped:2})
 const legacy=mergeImport([initial.rows[0]],[entry,entry])
 assert.equal(legacy.added,1)
 assert.deepEqual(mergeImport(legacy.rows,[entry,entry]),{rows:legacy.rows,added:0,skipped:2})
})
test('import preview reports row decisions and rejects a stale confirmation',()=>{
 const existing={...input,company:'North',id:crypto.randomUUID()}
 const second={...existing,id:crypto.randomUUID()}
 const third={...existing,company:'South',id:crypto.randomUUID()}
 const entries=[second,existing,third,third]
 const expected=planImport([existing],entries)
 assert.deepEqual(expected,[0,2])
 assert.deepEqual(mergeImport([existing],entries,expected),{rows:[existing,second,third],added:2,skipped:2})
 assert.deepEqual(mergeImport([existing],entries,expected,[2]),{rows:[existing,third],added:1,skipped:3})
 assert.deepEqual(mergeImport([existing],entries,expected,[]),{rows:[existing],added:0,skipped:4})
 assert.throws(()=>mergeImport([existing,third],entries,expected),ImportChangedError)
})
test('demo CRUD, reset and failed write',async()=>{
 const store=new Map<string,string>()
 Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v)}})
 const rows=await local.list()
 assert.equal(rows.length,18)
 assert.equal(rows.filter(j=>due(j,today())==='overdue').length,2)
 const j=await local.create({...input,appliedOn:today(),followUpOn:shift(today(),1),notes:'Keep these notes'})
 await local.replace(j.id,{...jToInput(j),role:'QA'})
 assert.equal((await local.list()).at(-1)?.role,'QA')
 const rejected=await local.changeStatus(j.id,'rejected')
 assert.equal(rejected.status,'rejected')
 assert.equal(rejected.followUpOn,null)
 assert.equal(rejected.notes,'Keep these notes')
 assert.equal((await local.changeStatus(j.id,'interview')).followUpOn,null)
 await local.remove(j.id)
 assert.equal((await local.list()).length,18)
 await local.reset!()
 assert.equal((await local.reset!()).length,18)
 localStorage.setItem=()=>{throw Error('quota')}
 await assert.rejects(local.remove((await local.list())[0].id))
 assert.equal((await local.list()).length,18)
})
function jToInput({id,...rest}:Input&{id:string}){return rest}
