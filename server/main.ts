import express from 'express'
import pg from 'pg'
import {readFile} from 'node:fs/promises'
import {closed,statuses,validate,today,type Input,type Job} from '../src/domain.ts'
import {ImportChangedError,mergeImport,validateImportEntry,type ImportEntry} from '../src/import.ts'
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL})
await pool.query(await readFile(new URL('./001.sql',import.meta.url),'utf8'))
const app=express()
const path='/api/applications',item=path+'/:id'
const fields=`id,company,role,status,to_char(applied_on,'YYYY-MM-DD') AS "appliedOn",
 to_char(follow_up_on,'YYYY-MM-DD') AS "followUpOn",url,notes`
function validIndices(indices:unknown,count:number):indices is number[]{
 return Array.isArray(indices)&&indices.every((index,i)=>Number.isInteger(index)&&index>=0&&index<count&&(i===0||index>indices[i-1]))
}
app.post(path+'/import',express.json({limit:'16mb'}),async(req,res)=>{
 let entries:ImportEntry[]
 let expected:number[]|undefined
 let selected:number[]|undefined
 try{
  const zone=req.get('X-Time-Zone')
  const legacy=Array.isArray(req.body)
  const batch=legacy?req.body:req.body?.entries
  if(!zone||!Array.isArray(batch))throw Error('Invalid request.')
  if(!legacy){
   const {expected:indices,selected:selection}=req.body
   if(!validIndices(indices,batch.length))throw Error('Invalid preview.')
   expected=indices
   if(selection!==undefined){
    const candidates=new Set(expected)
    if(!validIndices(selection,batch.length)||selection.some(index=>!candidates.has(index)))throw Error('Invalid selection.')
    selected=selection
   }
  }
  const day=today(zone)
  entries=batch.map(entry=>validateImportEntry(entry,day))
 }catch{
  res.status(400).json({message:'Invalid request.'})
  return
 }

 const client=await pool.connect()
 try{
  await client.query('BEGIN')
  await client.query('LOCK TABLE applications IN SHARE ROW EXCLUSIVE MODE')
  const {rows}=await client.query<Job>('SELECT '+fields+' FROM applications')
  const result=mergeImport(rows,entries,expected,selected)
  if(result.added)await client.query(`
   INSERT INTO applications(id,company,role,status,applied_on,follow_up_on,url,notes)
   SELECT id,company,role,status,"appliedOn","followUpOn",url,notes
   FROM jsonb_to_recordset($1) AS entries(id uuid,company text,role text,status text,"appliedOn" date,"followUpOn" date,url text,notes text)
  `,[JSON.stringify(result.rows.slice(rows.length))])
  await client.query('COMMIT')
  res.json(result)
 }catch(error){
  await client.query('ROLLBACK')
  if(error instanceof ImportChangedError){
   res.status(409).json({message:error.message})
   return
  }
  throw error
 }finally{client.release()}
})
app.use(express.json({limit:'64kb'}))
app.param('id',(_req,res,next,id)=>{
 if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))res.status(400).json({message:'Invalid ID.'})
 else next()
})
app.get(path,async(_,res)=>{res.json((await pool.query('SELECT '+fields+' FROM applications')).rows)})
const write:express.RequestHandler=async(req,res)=>{
 let data:Input
 try{
 const zone=req.get('X-Time-Zone')
 if(!zone)throw Error('Missing time zone.')
 data=validate(req.body,today(zone))
 }catch(e){res.status(400).json({message:e instanceof Error?e.message:'Invalid input.'});return}
 const create=req.method==='POST'
 const query=create?
 'INSERT INTO applications(company,role,status,applied_on,follow_up_on,url,notes,id) VALUES($1,$2,$3,$4,$5,$6,$7,$8)':
 'UPDATE applications SET company=$1,role=$2,status=$3,applied_on=$4,follow_up_on=$5,url=$6,notes=$7 WHERE id=$8'
 const result=await pool.query(query+' RETURNING '+fields,[data.company,data.role,data.status,data.appliedOn,data.followUpOn,data.url,data.notes,create?crypto.randomUUID():req.params.id])
 if(!result.rowCount)res.status(404).json({message:'Application missing.'})
 else res.status(create?201:200).json(result.rows[0])
}
app.post(path,write)
app.put(item,write)
app.patch(item+'/status',async(req,res)=>{
 const status=req.body?.status
 if(!statuses.includes(status)){
  res.status(400).json({message:'Invalid status.'})
  return
 }
 const result=await pool.query('UPDATE applications SET status=$1,follow_up_on=CASE WHEN $2 THEN NULL ELSE follow_up_on END WHERE id=$3 RETURNING '+fields,[status,closed(status),req.params.id])
 if(!result.rowCount)res.status(404).json({message:'Application missing.'})
 else res.json(result.rows[0])
})
app.delete(item,async(req,res)=>{
 const result=await pool.query('DELETE FROM applications WHERE id=$1',[req.params.id])
 if(!result.rowCount)res.status(404).json({message:'Application missing.'})
 else res.status(204).end()
})
app.use(express.static('dist'))
const errors:express.ErrorRequestHandler=(err,_req,res,_next)=>{
 if(err.status===400||err.status===413)res.status(400).json({message:'Invalid request.'})
 else res.status(500).json({message:'Storage error. Please retry.'})
}
app.use(errors)
app.listen(3000,process.env.HOST||'127.0.0.1')
