import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {randomUUID} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'

const {all,sessions,projects,lessonDatabase}=vm.runInNewContext(readFileSync('Src/wwwroot/curriculum.js','utf8')+';({all,sessions,projects,lessonDatabase})')
const host=process.env.ATLAS_URL||'http://127.0.0.1:5086'
async function api(path,method='POST',data){
 const response=await fetch(host+'/api/'+path,{method,headers:{'X-Atlas':'studio','Content-Type':'application/json'},body:JSON.stringify(data)})
 const body=await response.text()
 assert.ok(response.ok,path+' '+body.slice(0,200))
 return body?JSON.parse(body):null
}
const run=async (lab,session,sql,options={})=>await api(lab+'/execute','POST',{session,sql,...options})
const close=async key=>await api('sessions/'+key,'DELETE')
const reset=async lab=>await api(lab+'/reset')
function check(r){assert.equal(r.error,null,JSON.stringify([r.number,r.line,r.error]))}
async function isolated(lab,sql){
 const key=randomUUID()
 try{const r=await run(lab,key,sql);check(r);return r}finally{await close(key)}
}
async function pair(id,lab){
 const A=randomUUID(),B=randomUUID(),steps=sessions[id]
 const step=async i=>await run(lab,steps[i][0]==='A'?A:B,steps[i][1])
 try{
  if(id==='4-6'){
   check(await step(0));check(await step(1))
   const a=step(2);await delay(350)
   const results=await Promise.all([a,step(3)])
   assert.equal(results.filter(r=>r.number===1205).length,1)
   check(results.find(r=>r.number!==1205))
   for(const conn of [A,B])check(await run(lab,conn,steps[4][1]))
  }else{
   const values=[]
   for(let i=0;i<steps.length;i++){let r=await step(i);check(r);if(r.results.length)values.push(Number(r.results[0].rows[0][0]))}
   assert.deepEqual(values,{'4-3':[0,1000],'4-4':[3,4],'4-5':[1000,800]}[id])
  }
 }finally{await Promise.all([close(A),close(B)])}
}

test('SQL Server curriculum',async t=>{
 assert.equal(all.length,73)
 for(const lab of ['SqlLearning','ConcurrencyLab','ArchitectureLab'])await reset(lab)
 for(const l of all)await t.test(l.id+' '+l.title,async()=>{
  const lab=lessonDatabase(l.id)
  if(['3-1','4-3','5-6'].includes(l.id))await reset(lab)
  if(sessions[l.id])return await pair(l.id,lab)
  const r=await isolated(lab,l.sql)
  if(l.id==='1-1')assert.deepEqual(r.results[0].rows,[[1,1],[2,2]])
  if(l.id==='3-1')assert.ok(r.plans.length)
  if(l.id==='5-6')assert.equal(r.results.at(-1).rows[0]?.[1],'Ali')
  if(l.id==='5-2')assert.equal(r.results[0].rows[0][1],'Idle')
 })
 await reset('SqlLearning')
 for(const [name,,sql] of projects)await t.test('Project '+name,async()=>{await isolated('SqlLearning',sql)})
})