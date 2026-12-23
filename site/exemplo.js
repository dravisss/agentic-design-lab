const copy = document.getElementById('copiar')
copy.hidden = false
copy.addEventListener('click', async () => {
  const source = document.getElementById('pedido')
  const message = document.getElementById('resposta')
  try {
    await navigator.clipboard.writeText(source.textContent)
    message.textContent = 'Pedido copiado.'
  } catch {
    const range = document.createRange()
    range.selectNodeContents(source)
    const selection = window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    message.textContent = 'Texto selecionado. Use o comando de copiar.'
  }
})

const resources = [
 ['visao','Visão','Defina o problema e o escopo.','Registre para quem o produto existe, o que ele resolve e quais hipóteses sustentam a primeira entrega. Revise a visão à medida que a pesquisa avança.','Compare a proposta com as referências que pesquisamos e destaque o que falta validar.','Visão do produto com problema, objetivos e princípios no editor.'],
 ['jobs','Papéis e Jobs','Identifique as necessidades.','Descreva o resultado que cada pessoa busca e em que situação. Os cartões de Jobs permitem filtrar por papel e distinguir hipóteses de necessidades já observadas.','A partir da visão, mapeie os papéis e o que cada um precisa conseguir.','Galeria de necessidades e Jobs com filtro por papel.'],
 ['balcao','Jornadas','Mapeie como o produto é usado.','Ligue cada jornada a um papel e a um objetivo. Organize os passos, os caminhos alternativos e as situações em que a pessoa precisa retomar uma tarefa.','Mostre como a jornada muda quando a equipe assume uma tarefa iniciada pelo cliente.','Passos de uma jornada da equipe no canvas.'],
 ['mapa','Story Map','Organize as funcionalidades.','Cada Story descreve uma capacidade do produto. No canvas, agrupe as Stories por passo da jornada e compare o que entra na primeira entrega com o que pode esperar.','Recorte a menor entrega que permita testar a jornada do início ao fim.','Stories organizadas por passo e release no canvas.'],
 ['camadas','Camadas','Compare as entregas.','Veja quais partes de uma jornada cada release cobre. Filtre por versão e status para identificar lacunas e revisar prioridades sem perder a visão de conjunto.','Mostre quais passos ficam sem cobertura se adiarmos a segunda release.','Camadas do canvas com as entregas de uma jornada.'],
 ['prototipo','Protótipos','Teste uma interface antes de implementar.','Experimente telas interativas na Biblioteca. Compare versões, registre observações e conecte o protótipo à Story que explica o comportamento esperado.','Crie uma versão para o caso em que a opção escolhida deixa de estar disponível.','Protótipo interativo na Biblioteca do ADL.'],
 ['regra','Stories','Especifique o comportamento.','Abra a ficha no mapa para definir regras e exemplos de aceite. Quem implementa pode conferir as condições de entrada e o resultado esperado sem sair da jornada.','Escreva um exemplo de aceite para dois pedidos simultâneos.','Ficha da Story aberta sobre o mapa com a regra e os critérios de aceite.'],
 ['decisao','Arquitetura','Documente decisões técnicas.','Compare opções de implementação, registre os motivos da escolha e vincule a decisão aos testes e às Stories afetadas. Defina quando vale a pena reavaliá-la.','Compare as alternativas e indique qual evidência mudaria a recomendação.','Decisão de arquitetura com justificativa e vínculos na Biblioteca.']
]
const q=s=>document.querySelector(s)
const extras={confirmado:'Versão revisada do protótipo.',inicial:'Recorte inicial do Story Map.'}
function picture(el,key){
 el.src='flora/'+key+'.jpg?v=canvas5b'
 el.alt=extras[key]||resources.find(a=>a[0]===key)[5]
}
document.querySelectorAll('.switch button').forEach((b,i)=>b.onclick=()=>{
 document.querySelectorAll('.switch button').forEach(t=>t.setAttribute('aria-pressed',String(t===b)))
 picture(q('#heroimg'),b.dataset.shot)
 q('#hint').textContent=['Story Map · Veja os passos da jornada nas colunas e as entregas nas linhas.','Camadas · Compare a cobertura de cada release na mesma jornada.','Story · Confira as regras e os critérios de aceite ao lado do mapa.'][i]
})
let current=0,alternate=false
const compare={prototipo:['confirmado','Protótipo inicial','Protótipo revisado'],mapa:['inicial','Mapa revisado','Mapa inicial']}
function display(){
 const key=resources[current][0],c=compare[key]
 picture(q('#screen'),alternate?c[0]:key)
 q('#caption').textContent='Studio Flora · '+(c?c[alternate?2:1]:resources[current][1])
 q('#compare').hidden=!c
 if(c)q('#compare').textContent='Ver '+c[alternate?1:2].toLowerCase()+' ↔'
}
function show(i,scroll){
 current=i;alternate=false
 const [,name,heading,body,prompt]=resources[i]
 Array.from(q('.trail').children).forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)))
 q('#lesson').innerHTML='<h3>'+heading+'</h3><p>'+body+'</p><p class="tag">Exemplo de pedido ao agente</p><blockquote>“'+prompt+'”</blockquote>'
 q('#next').textContent=resources[(i+1)%resources.length][1]+' →'
 display()
 if(scroll&&innerWidth<=900)q('.scene').scrollIntoView({block:'start'})
}
resources.forEach((a,i)=>{const b=document.createElement('button');b.textContent=a[1];b.onclick=()=>show(i,true);q('.trail').append(b)})
q('#next').onclick=()=>show((current+1)%resources.length,true)
q('#compare').onclick=()=>{alternate=!alternate;display()}
show(0,false)
const dialog=q('dialog')
document.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>{
 const img=b.querySelector('img'),full=dialog.querySelector('img')
 full.src=img.src;full.alt=img.alt;full.classList.remove('native')
 q('#zoom').setAttribute('aria-pressed','false')
 q('#zoom').textContent='Ampliar'
 dialog.showModal()
 dialog.querySelector('div').scrollTo(0,0)
})
q('.expand-view').onclick=()=>q('.showcase .shot').click()
function zoomImage(){
 const large=dialog.querySelector('img').classList.toggle('native')
 q('#zoom').setAttribute('aria-pressed',String(large))
 q('#zoom').textContent=large?'Ajustar à tela':'Ampliar'
 if(large) dialog.querySelector('div').focus()
}
q('#zoom').onclick=zoomImage
dialog.querySelector('img').onclick=zoomImage
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
