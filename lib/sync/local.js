const key = location.hash.slice(1)
const $ = (id) => document.getElementById(id)
for (const shortcut of $('shortcuts').querySelectorAll('a'))
  shortcut.onclick = (e) => {
    e.preventDefault()
    const target = $(shortcut.hash.slice(1))
    target.tabIndex = -1
    target.focus()
    target.scrollIntoView()
  }
let copy,
  working,
  busy = false,
  timer,
  error
const names = {
  accept: 'Aceite',
  rule: 'Regra',
  analysis: 'Análise',
  link: 'Vínculo',
  html: 'Anexo HTML',
  document: 'Texto do documento',
}
const states = {
  local: 'Só neste dispositivo',
  pendente: 'Em revisão',
  aceita: 'Aceita',
  recusada: 'Recusada',
  conflito: 'A conciliar',
  'envio incerto': 'Envio sem confirmação',
}
const date = (value) => new Date(value).toLocaleString('pt-BR')
function add(element, tag, text, cls) {
  const child = document.createElement(tag)
  if (cls) child.className = cls
  if (text) child.textContent = text
  element.append(child)
  return child
}
async function request(path, body) {
  const response = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = await response.json()
  if (!response.ok) throw Error(data.error || 'Abra o link local indicado pelo terminal.')
  return data
}
function feedback(message, fail = false) {
  $('feedback').textContent = message
  $('feedback').className = fail ? 'error' : 'muted'
}
function selected() {
  return [copy.context.story, ...copy.context.sources].find((x) => x.id === $('target').value)
}
function selectFields(field) {
  const main = selected()?.id === copy.context.story.id
  let available =
    copy.context.actor.role === 'agent'
      ? ['analysis']
      : main
        ? ['accept', 'rule', 'analysis', 'link']
        : selected()?.source === 'stories'
          ? ['accept', 'rule', 'link']
          : selected()?.source || selected()?.kind === 'Checkpoint'
            ? ['link']
            : ['document', 'html', 'link']
  const options = [copy.context.story, ...copy.context.sources].filter(
    (x) => x.id !== selected()?.id && x.source !== 'releases',
  )
  if (!options.length) available = available.filter((k) => k !== 'link')
  $('field').replaceChildren(...available.map((k) => new Option(names[k], k)))
  if (available.includes(field)) $('field').value = field
  $('to').replaceChildren(...options.map((x) => new Option(x.title, x.id)))
  describe()
}
function describe() {
  const type = $('field').value
  $('relation').hidden = type !== 'link'
  $('file').hidden = type !== 'html'
  $('document').hidden = type !== 'document'
  $('draft').maxLength = { html: 500000, document: 100000, link: 100 }[type] || 4000
  $('draft').placeholder =
    {
      html: 'Cole o HTML completo. Até 500 KB.',
      link: 'Exemplo: Evidência de uso',
      document: 'Texto completo em Markdown.',
    }[type] || 'Escreva o que deve mudar e por quê.'
  $('label').textContent =
    { link: 'Nome do vínculo', html: 'HTML do anexo', document: 'Nova versão' }[type] ||
    'Sua proposta'
}
function editable(flag) {
  $('field').disabled = copy.context.actor.role === 'agent' || !flag
  $('target').disabled = !flag
}
function textOf(item) {
  if (item.field === 'link')
    return JSON.parse(item.text).name + ' → ' + JSON.parse(item.text).target
  if (item.field === 'html') return JSON.parse(item.text).title + ' · HTML'
  return item.text
}
function render(state) {
  copy = state
  const {
    context: { actor, story, sources = [], links = [], attachments = [], project },
    queue,
    revoked,
    pending,
    conflicts,
  } = copy
  const memory = copy.context.memory
  $('memory').hidden = !memory
  $('memory').replaceChildren()
  if (memory) {
    add($('memory'), 'h2', 'Memória da equipe')
    if (!memory.current)
      add($('memory'), 'p', 'Nenhuma decisão vigente visível neste recorte.', 'muted')
    const selected = [
      memory.current,
      ...memory.history.filter((x) => x.id !== memory.current?.id),
    ].filter(Boolean)
    for (const item of selected) {
      const box = add($('memory'), 'details')
      box.open = item.id === memory.current?.id
      add(
        box,
        'summary',
        box.open ? 'Decisão vigente' : 'Decisão anterior · ' + date(item.validFrom),
      )
      add(box, 'p', item.decision, 'text')
      add(
        box,
        'small',
        'Válida a partir de ' + date(item.validFrom) + ' · Registrada em ' + date(item.recordedAt),
      )
      add(box, 'p', item.reason, 'text')
      if (item.next) add(box, 'p', 'Próxima ação · ' + item.next, 'text')
      const evidence = memory.proposals.find((p) => p.id === item.proposalId)
      for (const obs of evidence?.observations || []) {
        add(box, 'small', obs.source.title + ' · ' + String(obs.source.version || '').slice(0, 10))
        add(box, 'p', obs.observed, 'text')
      }
    }
  }
  $('project').textContent = project + ' · ' + copy.name
  $('title').textContent = story.title
  $('meta').textContent =
    actor.name +
    ' · Versão ' +
    story.version.slice(0, 10) +
    ' · Última consulta em ' +
    date(copy.lastSync)
  $('rule').textContent = story.rule || 'Regra ainda não informada.'
  $('accept').textContent = story.accept || 'Aceite ainda não informado.'
  $('status').textContent = revoked
    ? copy.reason
    : [
        pending + ' para enviar',
        conflicts + ' a conciliar',
        queue.filter((op) => op.state === 'pendente').length + ' em revisão',
      ].join(' · ')
  $('status').className = revoked ? 'error' : ''
  $('editor').hidden = revoked || actor.role === 'reader'
  if (!working) {
    const priorTarget = $('target').value
    const options = [
      story,
      ...sources.filter((x) => actor.role !== 'agent' && copy.context.editableIds?.includes(x.id)),
    ]
    $('target').replaceChildren(
      ...options.map((x) => new Option(x.id === story.id ? 'Story principal' : x.title, x.id)),
    )
    if (options.some((o) => o.id === priorTarget)) $('target').value = priorTarget
    selectFields($('field').value)
    editable(true)
  }
  $('offline').hidden = revoked || actor.role === 'reader'
  $('refresh').disabled = revoked || busy
  $('send').disabled = revoked || !pending || busy
  const queuePane = $('queue')
  queuePane.replaceChildren()
  if (!queue.length) add(queuePane, 'p', 'As sugestões guardadas aparecem aqui.', 'muted')
  for (const item of [...queue].reverse()) {
    const entry = add(queuePane, 'article')
    const row = add(entry, 'div', '', 'row')
    add(row, 'strong', names[item.field])
    add(
      row,
      'span',
      states[item.state] || item.state,
      'status' + (item.changed || item.state === 'conflito' ? ' warning' : ''),
    )
    if (item.targetId !== story.id) add(entry, 'small', item.targetTitle)
    add(
      entry,
      'small',
      (item.agent ? item.agent + ' via ' : '') +
        item.actor.name +
        ' · ' +
        date(item.createdAt) +
        ' · Base ' +
        item.baseVersion.slice(0, 10),
    )
    if (item.field === 'analysis' && item.state === 'conflito')
      add(entry, 'p', 'A versão da Story mudou desde a análise.', 'muted')
    if (item.field !== 'analysis' && (item.changed || item.state === 'conflito')) {
      add(entry, 'h3', 'Quando você começou')
      add(entry, 'p', item.baseText || 'Sem texto inicial.', 'text muted')
      add(entry, 'h3', 'Versão da equipe')
      add(entry, 'p', item.remoteText || 'Sem texto atual.', 'text')
      add(entry, 'h3', 'Sua proposta')
    }
    add(entry, 'p', textOf(item), 'text')
    const receipt = copy.context.suggestions?.find((x) => x.id === item.id)
    if (receipt?.resolution) add(entry, 'p', 'Resolução · ' + receipt.resolution, 'text muted')
    if (item.state === 'local' && !revoked && item.id !== working?.id) {
      const cancel = add(entry, 'button', 'Descartar rascunho')
      cancel.onclick = async () => {
        if (!cancel.dataset.confirm) {
          cancel.dataset.confirm = '1'
          cancel.textContent = 'Confirmar descarte'
          return
        }
        try {
          render(await request('/cancel', { id: item.id, previous: item.text }))
        } catch (e) {
          feedback(e.message, true)
        }
      }
      if (item.agent) continue
      const button = add(entry, 'button', 'Editar sugestão')
      button.onclick = () => {
        if (working || $('draft').value) {
          feedback('Conclua a sugestão em edição antes de abrir outra.', true)
          return
        }
        working = { ...item }
        $('cancel').hidden = false
        $('target').value = item.targetId
        selectFields(item.field)
        editable(false)
        if (item.field === 'html') {
          const file = JSON.parse(item.text)
          $('filename').value = file.title
          $('draft').value = file.html
        } else if (item.field === 'link') {
          const link = JSON.parse(item.text)
          $('to').value = link.target
          $('draft').value = link.name
        } else $('draft').value = item.text
        $('draft').focus()
      }
    }
  }
  const pane = $('sources')
  pane.replaceChildren()
  const docs = [story, ...sources]
  if (!sources.length) add(pane, 'p', 'Este convite inclui apenas a Story.', 'muted')
  for (const source of sources) {
    const detail = add(pane, 'details')
    add(detail, 'summary', source.title)
    add(detail, 'small', 'Versão ' + String(source.version).slice(0, 10))
    add(
      detail,
      'pre',
      [source.summary, source.rule, source.accept, source.markdown].filter(Boolean).join('\n\n'),
    )
    for (const file of attachments.filter((a) => a.source === source.id)) {
      if (!file.available) {
        add(detail, 'p', file.name + ' · Indisponível offline', 'error')
        continue
      }
      const link = add(detail, 'button', 'Baixar cópia · ' + file.name)
      link.onclick = () => {
        const a = document.createElement('a')
        a.download = file.name.replace(/[^\w.-]/g, '_') + '.txt'
        a.href = URL.createObjectURL(
          new Blob([Uint8Array.from(atob(file.base64), (v) => v.charCodeAt(0))], {
            type: 'application/octet-stream',
          }),
        )
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      }
    }
  }
  const relations = $('links')
  relations.replaceChildren()
  const title = (id) => docs.find((d) => d.id === id)?.title
  for (const l of links) {
    const el = add(relations, 'article')
    add(el, 'small', title(l.from) + ' · ' + l.name)
    add(el, 'strong', title(l.to))
  }
  if (!links.length) add(relations, 'p', 'Nenhuma relação dentro deste recorte.', 'muted')
}
async function load() {
  const fresh = await request('/copy')
  $('access').hidden = fresh.connected || fresh.revoked
  render(fresh)
}
let writing = Promise.resolve()
function persist() {
  clearTimeout(timer)
  let text = $('draft').value
  if (!text.trim()) {
    if (working) {
      error = Error('O rascunho foi mantido. Edite a proposta ou cancele a edição.')
      $('saved').textContent = error.message
    } else $('saved').textContent = ''
    return writing
  }
  if (!working)
    working = {
      id: crypto.randomUUID(),
      field: $('field').value,
      targetId: selected().id,
      version: selected().version,
    }
  if (working.field === 'html') text = JSON.stringify({ title: $('filename').value, html: text })
  if (working.field === 'link') text = JSON.stringify({ name: text, target: $('to').value })
  $('cancel').hidden = false
  editable(false)
  const op = working
  writing = writing.then(async () => {
    if (text === op.text) {
      error = null
      $('saved').textContent = 'Guardada neste dispositivo.'
      return
    }
    try {
      const state = await request('/draft', {
        id: op.id,
        field: op.field,
        targetId: op.targetId,
        text,
        previous: op.text,
        version: op.version,
      })
      op.text = text
      error = null
      render(state)
      $('saved').textContent = 'Guardada neste dispositivo.'
    } catch (e) {
      error = e
      $('saved').textContent = 'Falha ao guardar. ' + e.message
    }
  })
  return writing
}
$('target').onchange = () => selectFields()
$('field').onchange = describe
$('prefill').onclick = () => {
  if (!$('draft').value) {
    $('draft').value = selected().markdown
    $('draft').focus()
  }
}
$('draft').oninput =
  $('to').onchange =
  $('filename').oninput =
    () => {
      $('saved').textContent = 'Guardando…'
      clearTimeout(timer)
      timer = setTimeout(persist, 220)
    }
$('draft').onblur = persist
function finish() {
  $('draft').value = ''
  $('filename').value = ''
  working = null
  $('cancel').hidden = true
  $('field').disabled = copy.context.actor.role === 'agent'
  render(copy)
}
$('cancel').onclick = async () => {
  clearTimeout(timer)
  await writing
  error = null
  $('saved').textContent = working?.text ? 'Último rascunho guardado em Suas contribuições.' : ''
  finish()
}
$('save').onclick = async () => {
  await persist()
  if (!error && working) finish()
}
async function sync(send) {
  await persist()
  if (error || busy) return
  if (working) finish()
  busy = true
  render(copy)
  feedback('Consultando a equipe…')
  try {
    await request(send ? '/send' : '/pull', { invite: $('invite').value.trim() })
    feedback(send ? 'Confira a situação de cada proposta.' : 'Versão da equipe atualizada.')
  } catch (e) {
    feedback(
      e.message === 'Failed to fetch' || e.message === 'fetch failed'
        ? 'Equipe indisponível. A cópia local continua acessível.'
        : e.message,
      true,
    )
  } finally {
    busy = false
    await load()
  }
}
$('send').onclick = () => sync(true)
$('refresh').onclick = () => sync(false)
window.onbeforeunload = (e) => {
  if (
    $('draft').value.trim() &&
    ($('saved').textContent !== 'Guardada neste dispositivo.' || !working)
  ) {
    e.preventDefault()
    e.returnValue = true
  }
}
load().catch((e) => {
  $('title').textContent = e.message
})
