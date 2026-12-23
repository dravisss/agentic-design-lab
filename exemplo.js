const cards = [
  ['Encontrar uma furadeira', 'Antes de sair de casa, quero saber se há uma furadeira disponível para retirar hoje.', 'Como conferir?', 'Se a última unidade já está reservada, a ficha mostra quando vale a pena consultar de novo.'],
  ['Ver o prazo da reserva', 'Se reservo a furadeira às 14h, vejo que posso buscá-la no balcão até as 16h.', 'Por que duas horas?', 'Uma reserva pelo dia inteiro impediria outros moradores de usar a ferramenta se ninguém viesse buscá-la.'],
  ['Confirmar a retirada', 'Quando recebo a furadeira, vejo que o empréstimo começou e em que dia preciso devolvê-la.', 'O que falta decidir?', 'A biblioteca ainda precisa combinar com os moradores por quantos dias cada ferramenta pode ficar emprestada.'],
]
const buttons = document.querySelectorAll('.route button')
buttons.forEach((button, i) => button.addEventListener('click', () => {
  buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)))
  document.getElementById('number').textContent = 'Story 0' + (i + 1)
  const fields = ['title', 'example', 'label', 'reason']
  fields.forEach((field, n) => { document.getElementById(field).textContent = cards[i][n] })
}))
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

const lessons = [
  ['Investigar o problema', 'Visão, pesquisa e público', 'Vale a pena sair de casa?', 'Antes de desenhar o catálogo, peça ao agente para comparar serviços de empréstimo e separar o que vocês sabem do que precisam pesquisar com os moradores.', 'Hipótese de produto', 'A pessoa quer terminar um reparo hoje. Saber que existe uma furadeira no bairro ajuda pouco se ela já estiver emprestada.', 'Pergunta de pesquisa', 'Como você confere se a ferramenta ainda está lá antes de sair?'],
  ['Mapear a jornada', 'Necessidades, passos e Stories', 'O que precisa funcionar primeiro?', 'No Story Map, transforme o objetivo do morador em passos. Em cada passo, descreva uma ação que ele deve conseguir concluir. Essa é a Story que o agente vai implementar.', 'Primeira entrega', 'Encontrar uma furadeira disponível → reservar → retirar no balcão.', 'Story de reserva', 'Quero saber até que horas posso buscar a furadeira para decidir se consigo chegar a tempo.'],
  ['Prototipar a experiência', 'Referências, identidade e interface', 'O prazo ficou claro?', 'Peça ao agente duas opções de tela. Experimente mostrar o horário exato de retirada no lugar de uma contagem regressiva. Teste esta versão antes de construir o servidor.', 'Protótipo interativo · 14h', 'Furadeira disponível', '', ''],
  ['Desenhar a arquitetura', 'Regras, dados e tecnologia', 'E se ninguém aparecer?', 'Mapeie os estados da reserva. Peça ao agente para comparar formas de controlar a disponibilidade e registrar a decisão junto da Story.', 'Decisão técnica do exemplo', 'O servidor calcula e salva o prazo. A tela exibe esse horário. Assim, fechar o aplicativo não interrompe a contagem.', 'Dados da reserva', 'Ferramenta · morador · início · prazo de retirada · estado'],
  ['Programar e testar', 'Código e critérios de aceite', 'Como saber se ficou pronto?', 'Passe o link da Story ao agente com acesso ao código. Peça a implementação da regra e um teste para o instante em que a reserva expira.', 'Exemplo de teste · reserva às 14h', '15h59  →  Reservada para Ana<br>16h00  →  Disponível para outra pessoa', 'Caso que muda a regra', 'Se Ana retirou a furadeira às 15h50, às 16h ela continua emprestada. Inclua esse caso nos testes.'],
  ['Revisar e continuar', 'Entrega, evidências e retomada', 'O que o próximo agente precisa saber?', 'Confira o resultado, conecte as evidências à Story e registre um ponto de retomada. Outro agente conectado ao mesmo Lab pode abrir o link e seguir dali.', 'Exemplo de registro na Story', 'Escolhemos mostrar “Retire até as 16h”. Ainda precisamos confirmar se duas horas bastam para quem mora longe.', 'Próximo passo', 'Testar o prazo com moradores de diferentes bairros e decidir se vale experimentar três horas.']
]
const stages = document.querySelector('.stages')
const lesson = document.querySelector('#lesson')
const advance = document.querySelector('#advance')
let current = 0
function showLesson(i) {
  current = i
  Array.from(stages.children).forEach((el, n) => el.setAttribute('aria-pressed', String(n === i)))
  const [, , title, body, tag, result, label, detail] = lessons[i]
  lesson.innerHTML = '<h3>'+title+'</h3><p>'+body+'</p><div class="output"><p class="smallcaps">'+tag+'</p><p>'+result+'</p>'+(i === 2 ? '<button class="action" id="reserve">Reservar por 2 horas</button>' : '<p class="smallcaps">'+label+'</p><p>'+detail+'</p>')+'</div>'
  if(i === 2) document.querySelector('#reserve').onclick = e => {
    const reserved = e.target.textContent !== 'Recomeçar'
    e.target.previousElementSibling.textContent = reserved ? 'Reserva confirmada. Retire a furadeira no balcão até as 16h.' : 'Furadeira disponível'
    e.target.textContent = reserved ? 'Recomeçar' : 'Reservar por 2 horas'
  }
  advance.textContent = i === 5 ? 'Voltar à primeira etapa ↑' : lessons[i+1][0]+' →'
}
lessons.forEach(([title, subtitle],i) => {
  const el = document.createElement('button')
  el.innerHTML = '<span>0'+(i+1)+'</span><span>'+title+'<small>'+subtitle+'</small></span>'
  el.setAttribute('aria-controls','lesson')
  el.onclick = () => {showLesson(i); if(innerWidth <= 880) lesson.scrollIntoView({block:'start'})}
  stages.append(el)
})
advance.onclick = () => {showLesson((current+1)%lessons.length); if(innerWidth <= 880) lesson.scrollIntoView({block:'start'})}
showLesson(0)
