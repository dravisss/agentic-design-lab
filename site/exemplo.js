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
    message.textContent = 'Texto selecionado. Use ⌘C para copiar.'
  }
})

const steps = [
 ['prototipo','Protótipo','A tela já existe.','Monte uma tela para a Lia escolher o horário do corte e confirmar a reserva.','O agente guarda uma tela interativa na Biblioteca. Quando você experimenta a confirmação, surge a dúvida sobre a última vaga.', 'Voltar ao problema','Protótipo com três horários na Biblioteca do Lab'],
 ['visao','Visão','Qual é a promessa do app?','Antes de mudar a tela, escreva o problema que estamos tentando resolver.','A visão explica por que o salão quer substituir as mensagens de ida e volta. A cliente precisa sair de casa sabendo que vai ser atendida.', 'Ouvir os dois lados','Visão do produto com problema, proposta e primeira entrega'],
 ['jobs','Necessidades','O que cada pessoa precisa?','Separe o que a cliente quer resolver do que a equipe do salão precisa garantir.','Cada cartão descreve um objetivo, chamado de Job. A cliente quer encaixar o corte na rotina. A equipe precisa evitar dois atendimentos no mesmo horário.', 'Montar o percurso','Galeria de Jobs ligados aos papéis de cliente e equipe'],
 ['mapa','Story Map','O que entregamos primeiro?','Mostre o caminho mais curto para marcar um corte. O que dá para deixar para depois?','O agente organiza a jornada em passos. Cada ficha é uma Story, uma pequena parte do software que você consegue testar. Filtrar pelo fim do dia pode esperar.', 'Ver as conexões','Mapa com três passos e duas linhas de Stories'],
 ['camadas','Camadas','O que pode ficar para depois?','Mostre em camadas o que precisamos testar agora e o que pode esperar.','Cada coluna é um passo da cliente. A camada de cima reúne as três Stories do primeiro ensaio. A de baixo mostra os complementos. E se oferecer uma nova vaga for essencial para a reserva funcionar?', 'Escrever a regra','Canvas com três passos e duas camadas de Stories, primeiro ensaio e complementos'],
 ['regra','Story','E se as duas tocarem juntas?','Abra a Story da reserva e escreva um exemplo que o agente de código consiga testar.','A ficha mostra o critério de aceite. Só uma cliente recebe a confirmação. A outra deve poder escolher as 19h sem preencher tudo de novo.', 'Conferir a decisão','Story aberta com regra e exemplo de aceite junto ao mapa'],
 ['decisao','Decisão','O que a gente já sabe?','Teste dois pedidos ao mesmo tempo e registre na Story o resultado e o que ainda falta.','A página ligada à Story guarda a escolha técnica, o resultado do teste e a pergunta em aberto. A próxima mudança começa de volta na tela, com a cliente que perdeu a vaga.', 'Voltar ao protótipo','Decisão sobre concorrência com evidência e próximo teste']
]
const q = s=>document.querySelector(s)
function picture(el,key) {
 el.src='flora/'+key+'.jpg?v=canvas3'
 el.alt=steps.find(a=>a[0]===key)?.[6]||'Reserva das 18h confirmada no protótipo'
}
document.querySelectorAll('.switch button').forEach((b,i)=>b.onclick=()=>{
 document.querySelectorAll('.switch button').forEach(t=>t.setAttribute('aria-pressed',String(t===b)))
 picture(q('#heroimg'),b.dataset.shot)
 q('#hint').textContent=['Leia da esquerda para a direita. A primeira linha mostra o que já dá para testar.','Compare as três Stories do primeiro ensaio com os complementos de cada passo.','Confira a regra e o exemplo de aceite sem perder a jornada de vista.'][i]
})
let current=0,confirmed=false
function show(i,scroll){
 current=i;confirmed=false
 const [key,,heading,prompt,result,next]=steps[i]
 Array.from(q('.trail').children).forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)))
 q('#lesson').innerHTML='<h3>'+heading+'</h3><p class="tag">Você pede ao agente</p><blockquote>“'+prompt+'”</blockquote><p class="tag">No Lab</p><p>'+result+'</p>'
 q('#next').textContent=next+' →'
 q('#compare').hidden=!!i
 q('#compare').textContent='Ver confirmação ↗'
 picture(q('#screen'),key)
 if(scroll&&innerWidth<900)q('.scene').scrollIntoView({block:'start'})
}
steps.forEach((a,i)=>{const b=document.createElement('button');b.textContent=a[1];b.onclick=()=>show(i,true);q('.trail').append(b)})
q('#next').onclick=()=>show((current+1)%steps.length,true)
q('#compare').onclick=()=>{confirmed=!confirmed;picture(q('#screen'),confirmed?'confirmado':'prototipo');q('#compare').textContent=confirmed?'Ver horários ↩':'Ver confirmação ↗'}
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
function zoomImage(){
 const large=dialog.querySelector('img').classList.toggle('native')
 q('#zoom').setAttribute('aria-pressed',String(large))
 q('#zoom').textContent=large?'Ajustar à tela':'Ampliar'
 if(large) dialog.querySelector('div').focus()
}
q('#zoom').onclick=zoomImage
dialog.querySelector('img').onclick=zoomImage
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
