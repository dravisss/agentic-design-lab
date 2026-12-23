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
