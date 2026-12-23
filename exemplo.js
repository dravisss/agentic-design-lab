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
 ['prototipo','Protótipo','A tela ofereceu uma vaga impossível.','Simule duas clientes tentando marcar o mesmo corte às 18h. O que a segunda vê?','Lia ficou com a vaga. Ana recebeu três opções, incluindo 18h30. A tela sabia que o início estava ocupado, mas ainda ignorava a duração do corte.','Voltar à visão','Protótipo na Biblioteca do ADL com a sugestão de 18h30 para Ana.'],
 ['visao','Visão','O salão tinha duas portas de entrada.','E se alguém pedir um encaixe pelo telefone enquanto a Lia usa o app?','A primeira visão prometia marcar um corte sem trocar mensagens. Ao incluir o balcão, a promessa mudou. A cliente só pode confiar na confirmação se todos consultarem e atualizarem a mesma agenda.','Conhecer os papéis','Visão revisada do Studio Flora com o problema operacional e as consequências para o negócio.'],
 ['jobs','Papéis e Jobs','Quem precisa decidir o quê?','Separe o que a cliente quer resolver do que a recepção, a profissional e a gestão precisam decidir.','A recepção precisa encaixar Ana. Bia precisa saber se tem tempo para atendê-la. A gestora quer decidir se mantém um turno. Cada objetivo virou um Job ligado ao papel de quem toma a decisão.','Seguir a recepção','Quatro cartões de Jobs com necessidades e hipóteses por papel.'],
 ['balcao','Jornadas','O balcão entrou no mapa.','Siga o pedido da Ana pela recepção, enquanto a Lia confirma pelo app.','A jornada da recepção revelou outra forma de criar o mesmo conflito. Mesmo que o app esconda as 18h30, o balcão também precisa conferir se o corte inteiro cabe.','Comparar os mapas','Canvas do atendimento no balcão com consulta da agenda e tentativa de encaixe.'],
 ['mapa','Story Map','Perder a vaga mudou a primeira entrega.','Compare o primeiro mapa com o revisado. O que a Ana consegue fazer depois da recusa?','Escolher outra vaga era um complemento. Passou para a primeira entrega junto com a confirmação. Agora Ana pode tentar de novo sem perder o serviço e a profissional que escolheu.','Ver as entregas','Story Map revisado com a nova tentativa na primeira entrega.'],
 ['camadas','Camadas','O que podia esperar?','Separe as entregas pelo risco que precisamos testar primeiro.','A primeira versão reúne seis Stories de duas jornadas para testar a agenda compartilhada. A segunda cobre cancelamentos e dias lotados. A terceira ajuda Bia e a gestão a decidir sobre encaixes e turnos.','Abrir a Story','Camadas do canvas com as três releases da jornada selecionada.'],
 ['regra','Story','Quando uma reserva vale?','Escreva um exemplo de aceite para duas pessoas confirmando a mesma vaga.','Só uma pode receber a confirmação. A outra precisa ver a disponibilidade atualizada. A Story liga esse resultado à regra que o agente deve respeitar ao gravar a reserva.','Conferir a decisão','Ficha da Story de confirmação aberta sobre o canvas, com a regra de disponibilidade.'],
 ['decisao','Decisão','A mudança chegou ao banco.','Mostre onde a primeira regra falhou e como testar a correção.','Dois pedidos com inícios diferentes podem ocupar a mesma profissional. A decisão registrada compara os intervalos na hora de gravar. Voltamos ao protótipo para retirar das opções os horários que não cabem.','Testar os horários','Decisão de arquitetura sobre reservas por intervalo ligada à Story.']
]
const q=s=>document.querySelector(s)
const extras={confirmado:'Protótipo revisado com 19h e 19h30 disponíveis para Ana.',inicial:'Primeiro mapa com a escolha de outra vaga fora do recorte mínimo.'}
function picture(el,key){
 el.src='flora/'+key+'.jpg?v=flora4'
 el.alt=extras[key]||steps.find(a=>a[0]===key)[6]
}
document.querySelectorAll('.switch button').forEach((b,i)=>b.onclick=()=>{
 document.querySelectorAll('.switch button').forEach(t=>t.setAttribute('aria-pressed',String(t===b)))
 picture(q('#heroimg'),b.dataset.shot)
 q('#hint').textContent=['Cada coluna é um passo da cliente. As linhas mostram em qual versão o salão pretende entregar cada parte.','Cada camada mostra o que entra em uma entrega. Abra uma Story para ver a regra e o exemplo de aceite.','A Story abre ao lado do mapa. Dá para conferir a regra sem perder o percurso.'][i]
})
let current=0,alternate=false
const compare={
 prototipo:['confirmado','Antes · 18h30 aparece livre','Depois · A primeira opção é 19h','Ver a correção','Ver a falha'],
 mapa:['inicial','Mapa revisado · A nova tentativa entrou na primeira entrega','Mapa inicial · Tentar de novo era opcional','Ver mapa inicial','Ver mapa revisado']
}
function display(){
 const key=steps[current][0],c=compare[key]
 picture(q('#screen'),alternate?c[0]:key)
 q('#caption').textContent=c?c[alternate?2:1]:'Captura do ADL · Studio Flora'
 q('#compare').hidden=!c
 if(c)q('#compare').textContent=c[alternate?4:3]+' ↔'
}
function show(i,scroll){
 current=i;alternate=false
 const [key,,heading,prompt,result,next]=steps[i]
 Array.from(q('.trail').children).forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)))
 q('#lesson').innerHTML='<h3>'+heading+'</h3><p class="tag">Você pede ao agente</p><blockquote>“'+prompt+'”</blockquote><p class="tag">O que mudou</p><p>'+result+'</p>'
 q('#next').textContent=next+' →'
 display()
 if(scroll&&innerWidth<=900)q('.scene').scrollIntoView({block:'start'})
}
steps.forEach((a,i)=>{const b=document.createElement('button');b.textContent=a[1];b.onclick=()=>show(i,true);q('.trail').append(b)})
q('#next').onclick=()=>{if(current===steps.length-1){q('#teste').scrollIntoView();q('.times button').focus({preventScroll:true})}else show(current+1,true)}
q('#compare').onclick=()=>{
 alternate=!alternate
 display()
 const explaining=q('#lesson p:last-child')
 if(current===0)explaining.textContent=alternate?'O app passou a conferir a duração do corte. Como os horários começam a cada meia hora, a primeira opção para Ana agora é 19h.':steps[0][4]
 else explaining.textContent=alternate?'O primeiro mapa tratava a confirmação como o fim do percurso. Se a vaga sumisse, Ana poderia ficar sem saber se precisava começar tudo de novo.':steps[current][4]
}
show(0,false)
const times=document.querySelectorAll('.times button')
function choose(i){
 times.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)))
 q('#ana').setAttribute('transform','translate('+(150+60*i)+' 0)')
 q('#ana text').textContent=['Ana · 18h30 – 19h15','Ana · 18h45 – 19h30','Ana · 19h – 19h45'][i]
 q('#clash').style.display=i?'none':''
 q('#ana rect').setAttribute('fill',i?'#c9dfbf':'#f8d8bf')
 q('#verdict').textContent=['Não cabe. Às 18h30, ainda faltam 15 minutos para Bia terminar o corte de Lia.','Cabe no limite. O corte termina às 18h45. A regra aceita esse início, mas a grade de meia em meia hora do app só oferece 19h.','Cabe na agenda e na grade do app. Bia tem 15 minutos livres entre os dois cortes.'][i]
}
times.forEach((b,i)=>b.onclick=()=>choose(i));choose(0)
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
