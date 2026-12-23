import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { projectMemory, memoryInput, registerMemory } from '../runtime/metanoiadocs-lab/server/src/lab-wiki-memory.js'
import { scopedMemory } from '../lib/mcp/wiki-memory.mjs'
import { exportMemory } from '../lib/wiki/wiki-memory.mjs'

const story = { id: 's', docId: 'story-doc', title: 'Reserva', accept: 'Um por horário.' }
const sources = ['decisao', 'antes', 'depois'].map(id => ({id, docId: id+'-doc'}))
const graph = { story, sources }
const date = day => '2026-01-0' + day + 'T12:00:00.000Z'
function fact(source, decision, day, known, action='accepted') {
  const id = randomUUID(), recorded_at = new Date(date(known))
  const refs = [[story.id,story.docId],['decisao','decisao-doc'],[source,source+'-doc']]
  return [
    {id,proposal_id:id,recorded_at,payload:{refs,action:'propose',topic:{id:'decisao'},proposal:decision,
      source:{id:source,version:'v1',markdown:'Prova de '+source}}},
    {id:randomUUID(),proposal_id:id,recorded_at,payload:{refs,action,decision,validFrom:date(day),next:source}},
  ]
}
const rows=[...fact('antes','Início',1,1),...fact('depois','Intervalo',2,3),...fact('antes','Experimento',4,4,'rejected')]
test('a data de vigência e o conhecimento disponível são independentes',()=>{
  assert.equal(projectMemory(rows,graph,{at:date(2)}).current.decision,'Intervalo')
  assert.equal(projectMemory(rows,graph,{at:date(2),knownAt:date(2)}).current.decision,'Início')
  assert.equal(projectMemory(rows,graph,{at:date(5)}).history.at(-1).action,'rejected')
  assert.equal(projectMemory(rows,graph,{at:date(5)}).current.decision,'Intervalo')
  assert.throws(()=>projectMemory(rows,graph,{at:'2026-02-31T12:00:00Z'}),/calendário/)
})
test('revogar ou substituir documento bloqueia derivações e não reativa decisão superada',()=>{
  const changed={story,sources:[...sources.slice(0,2),{id:'depois',docId:'outra-pagina'}]}
  for(const g of [changed,{story,sources:sources.slice(0,2)}]){
    const result=projectMemory(rows,g)
    assert.equal(result.current,null)
    assert.doesNotMatch(JSON.stringify(result),/Intervalo|depois/)
    assert.equal(result.history.length,2)
  }
})
test('MCP só devolve grupos com todas as fontes e não expõe a decisão sem sua prova',()=>{
  const memory={...projectMemory(rows,graph),canDecide:true,impacts:sources}
  const limited=scopedMemory(memory,id=>id!=='depois')
  assert.equal(limited.canDecide,false)
  assert.doesNotMatch(JSON.stringify(limited),/Intervalo|depois/)
  assert.equal(limited.current,null)
  assert.equal(scopedMemory(memory,id=>id!=='decisao').proposals.length,0)
})
test('a API recusa nota bruta, contato, credencial e decisão pelo perfil de revisão',()=>{
  process.env.ADL_WORKSPACE='teste'
  const data={project:'teste',revision:2,requestId:randomUUID(),action:'propose',topicId:'decisao',
    source:{id:'teste',version:'a'.repeat(64)},observed:'Divergência',commit:'r1',proposal:'Rever regra'}
  const review={id:'lab-leo'}
  assert.equal(memoryInput({...data,excerpt:'Pedir revisão.'},review).excerpt,'Pedir revisão.')
  assert.throws(()=>memoryInput({...data,observed:'{"token":"demo"}'},review),/credenciais/)
  assert.throws(()=>memoryInput({...data,privateNote:'contato'},review),/autorizados/)
  assert.throws(()=>memoryInput({...data,excerpt:'pessoa@example.invalid'},review),/contatos/)
  assert.throws(()=>memoryInput({...data,excerpt:'senha=exemplo'},review),/credenciais/)
  assert.throws(()=>memoryInput({...data,action:'accepted'},review),/responsável/)
  assert.throws(()=>memoryInput({...data,action:'accepted'},{id:'lab-ana',kind:'agent'}),/responsável/)
})
test('exportação navega por arquivos locais e recusa sobrescrita ou credenciais', t=>{
  const base=mkdtempSync(join(tmpdir(),'adl-memory-'))
  t.after(()=>rmSync(base,{recursive:true,force:true}))
  const dir=join(base,'recorte')
  const memory={...projectMemory(rows,graph),story}
  memory.proposals[0].proposal='Nota\r<img src="https://example.invalid">'
  const receipt=exportMemory(memory,dir)
  assert.match(readFileSync(join(dir,'README.md'),'utf8'),/^ {8}<img/m)
  for(const file of receipt.files){
    const content=readFileSync(join(dir,file),'utf8')
    for(const [,link] of content.matchAll(/\]\(\.\/([^)]*)\)/g))assert.ok(receipt.files.includes(link))
  }
  assert.throws(()=>exportMemory(memory,dir),/EEXIST/)
  assert.throws(()=>exportMemory({...memory,story:{...story,rule:'token=exemplo'}},dir+'x'),/credencial/)
  assert.throws(()=>exportMemory({...memory,story:{...story,rule:'{"token":"demo"}'}},dir+'x'),/credencial/)
  assert.equal(existsSync(dir+'x'),false)
})

test('uma edição do aceite separa as próximas execuções e bloqueia aprovação obsoleta',async()=>{
  process.env.ADL_WORKSPACE='teste'
  let save, revision=0, markdown='Resultado do teste.'
  const local={...graph,topics:[sources[0]],story:{...story}}
  const events=[]
  const db={query:async (sql,values)=>{
    if(sql.startsWith('SELECT id,proposal_id'))return {rows:events}
    if(sql.startsWith('INSERT INTO lab_memory_events')) {
      const [id,,rev,proposal_id,,,payload]=values
      events.push({id,proposal_id,payload,recorded_at:new Date()})
      revision=rev
    }
    return {rows:[]}
  }}
  const version='f'.repeat(64)
  await registerMemory({get(){},post(_,handler){save=handler}},'memory',{
    pool:db,transaction:f=>f,endpoint:f=>f,getHub:()=>null,storyGraph:async()=>local,
    capture:async()=>({version,markdown})})
  const write=body=>save({body:{project:'teste',revision,requestId:randomUUID(),...body},
    user:{id:'lab-ana',name:'Ana'},params:{id:story.id}},db,{revision})
  const proposal={action:'propose',topicId:'decisao',source:{id:'antes',version},
    observed:'Divergência',proposal:'Revisar',commit:'v1'}
  const first=await write(proposal)
  assert.equal((await write(proposal)).body.proposalId,first.body.proposalId)
  local.story.accept='Dois por horário.'
  const review={action:'accepted',proposalId:first.body.proposalId,decision:'Continuar',reason:'Teste',validFrom:date(5)}
  await assert.rejects(write(review),/aceite mudou/)
  assert.notEqual((await write(proposal)).body.proposalId,first.body.proposalId)
  assert.ok((await write({...review,action:'returned'})).created)
  markdown='  '
  await assert.rejects(write(proposal),/texto compartilhável/)
  assert.equal(events.length,4)
})
