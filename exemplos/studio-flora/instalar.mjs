import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const dir=path.dirname(fileURLToPath(import.meta.url))
const read=f=>fs.readFileSync(path.join(dir,f),'utf8')
const cli=path.resolve(process.argv[2]||'adl.mjs')
const run=(args,body)=>JSON.parse(execFileSync(process.execPath,[cli,...args],{input:body&&JSON.stringify(body),encoding:'utf8',maxBuffer:8e6}))
const id='studio-flora'
const releases=JSON.parse(read('releases.json')),plan=JSON.parse(read('plano.json'))
const ids=plan.jornadas.flatMap(j=>j.passos.flatMap(s=>s.stories.map(x=>'story-'+x.id)))
assert.deepEqual(releases.flatMap(x=>x.stories).sort(),ids.sort())
run(['projeto','validar',path.join(dir,'plano.json')])
if(run(['projeto','status']).some(x=>x.id===id))throw Error('Studio Flora já existe neste registro. Preserve a base existente.')
run(['manager','iniciar'])
const p=run(['projeto','novo',id,'Studio Flora',dir,path.join(dir,'plano.json')])
const origin=p.projeto.split('/#')[0],url=x=>origin+'/#p/'+x
const ler=x=>run(['objetos','ler',url(x)])
const {project,revision}=ler('story-reserva')
assert.equal(project,id)
const actions=[]
for(const {id,title,outcome,success,stories} of releases){
 actions.push({op:'criar',source:'releases',id,data:{title,outcome,success}})
 for(const story of stories)actions.push({op:'editar',id:story,data:{release:id}})
}
for(const [slug,title,file,kind,name] of [
 ['pesquisa','Como outros salões organizam a agenda','pesquisa.md','Pesquisa','Referências'],
 ['roteiro','O que testar em cada entrega','roteiro.md','Estudo','Plano'],
 ['decisao','Como impedir reservas sobrepostas','decisao.md','Decisão','Decisão'],
 ['teste','Disputa pela agenda de Bia','teste.log','Evidência','Evidência'],
 ['experimento','O que acontece quando a vaga acaba?','','Protótipo','Protótipo']
]){
 const id='flora-'+slug
 actions.push({op:'criar',id,parent:'investigacoes',kind,data:{title},markdown:file?read(file):'Experimente a disputa pelo mesmo horário e confira como retomar a escolha.'})
 if(!file)actions.push({op:'html',id,block:'agenda-flora',title:'Studio Flora',html:read('prototipo.html')})
 actions.push({op:'ligar',id:'story-reserva',target:id,name})
}
actions.push({op:'ligar',id:'flora-decisao',target:'flora-teste',name:'Evidência'})
run(['objetos','aplicar',origin,'-'],{project,revision,actions})
for(const x of ['flora-experimento','flora-pesquisa','flora-teste','flora-decisao','flora-roteiro',...ids,...releases.map(r=>r.id)])assert.equal(ler(x).object.id,x)
console.log(JSON.stringify({...p,story:url('story-reserva'),prototipo:url('flora-experimento'),decisao:url('flora-decisao')},null,2))
