const $ = (selector) => document.querySelector(selector)
const node = (tag, text, cls) => {
  const n = document.createElement(tag)
  n.textContent = text
  if (cls) n.className = cls
  return n
}
const fields = {
  accept: 'Aceite',
  rule: 'Regra',
  analysis: 'Análise',
  link: 'Vínculo',
  html: 'Anexo HTML',
  document: 'Documento',
}
const roles = {
  owner: 'Responsável',
  reader: 'Leitura',
  designer: 'Sugestões',
  agent: 'Agente',
}
const date = (s) =>
  new Date(s).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  })
const form = $('#proposal'),
  text = form.elements.text,
  field = form.elements.field
const token =
  new URLSearchParams(location.hash.slice(1)).get('convite') ||
  sessionStorage.getItem('convite')
if (token) {
  sessionStorage.setItem('convite', token)
  history.replaceState(null, '', location.pathname)
}
let ctx,
  draft,
  disconnected,
  closed = false
const notice = (message) => {
  $('#message').textContent = message
}
function end() {
  closed = true
  sessionStorage.removeItem('convite')
  $('main').remove()
  $('#identity').textContent = ''
  $('#state').textContent = 'Acesso encerrado'
  notice(
    'O convite expirou ou foi revogado. Nenhum novo envio será feito. Peça outro convite à pessoa responsável.',
  )
}
async function call(path, body) {
  const r = await fetch('/api/' + path, {
    method: body ? 'POST' : 'GET',
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
    headers: {
      Authorization: 'Bearer ' + token,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await r.json()
  if (!r.ok) {
    if (
      r.status === 403 &&
      ['contexto', 'alteracoes'].includes(path.split('?')[0])
    )
      end()
    throw Error(data.error)
  }
  return data
}
function busy(button, fn) {
  if (button.disabled || closed) return
  button.disabled = true
  notice('')
  Promise.resolve()
    .then(fn)
    .catch((e) => {
      if (!closed)
        notice(e.message || 'Confira a conexão antes de tentar novamente.')
    })
    .finally(() => {
      button.disabled = false
    })
}
const draftKey = () =>
  ['adl-equipe', ctx.project, ctx.story.id, ctx.actor.id].join(':')
function draftInfo() {
  $('#draft').textContent = !draft
    ? ''
    : draft.baseVersion === ctx.story.version
      ? 'Rascunho salvo neste dispositivo.'
      : 'A Story mudou. Sua proposta irá para comparação com a nova versão.'
}
function save() {
  if (text.value) {
    draft = {
      id: crypto.randomUUID(),
      baseVersion: draft?.baseVersion || ctx.story.version,
      text: text.value,
      field: field.value,
    }
    localStorage.setItem(draftKey(), JSON.stringify(draft))
  } else {
    draft = null
    localStorage.removeItem(draftKey())
  }
  draftInfo()
}
text.oninput = field.onchange = save
form.onsubmit = (e) => {
  e.preventDefault()
  busy(e.submitter, async () => {
    if (!draft) save()
    const sending = draft
    await call('sugestoes', sending)
    if (draft === sending) {
      text.value = ''
      save()
    }
    await refresh()
    notice('Contribuição registrada.')
  })
}
$('#invite').onsubmit = (e) => {
  e.preventDefault()
  const f = e.currentTarget.elements
  busy(e.submitter, async () => {
    const data = await call('convidar', {
      name: f.name.value,
      role: f.role.value,
      hours: Number(f.hours.value),
    })
    $('#link').value = data.link
    $('output').hidden = false
    $('#link').select()
    await refresh()
  })
}
function drawMemory({ current, history, proposals }) {
  const box = $('#memory')
  box.hidden = false
  box.replaceChildren(node('h2', 'Memória da decisão'))
  if (!current)
    box.append(node('p', 'Sem decisão vigente disponível para este convite.'))
  for (const decision of [...history].reverse()) {
    const group = proposals.find((x) => x.id === decision.proposalId)
    const now = decision.id === current?.id
    const section = node(now ? 'div' : 'details', '')
    if (!now)
      section.append(node('summary', 'Histórico · ' + date(decision.validFrom)))
    section.append(
      node('strong', decision.decision),
      node(
        'small',
        group.topic.title +
          ' · Vigência ' +
          date(decision.validFrom) +
          ' · Registro ' +
          date(decision.recordedAt),
      ),
      node('p', decision.reason),
    )
    if (decision.next)
      section.append(node('p', 'Próxima ação · ' + decision.next))
    for (const observation of group.observations) {
      const proof = node('details', '')
      proof.append(
        node(
          'summary',
          observation.source.title +
            ' · ' +
            observation.source.version.slice(0, 10),
        ),
        node('p', observation.observed),
      )
      section.append(proof)
    }
    box.append(section)
  }
}
function drawInvites() {
  $('#invites').replaceChildren(
    ...ctx.invites.map(({ actor, revokedAt, expiresAt }) => {
      const box = node('section', '')
      box.append(
        node('strong', actor.name),
        node(
          'small',
          roles[actor.role] +
            ' · ' +
            (revokedAt ? 'Revogado' : 'Até ' + date(expiresAt)),
        ),
      )
      if (!revokedAt && Date.parse(expiresAt) > Date.now()) {
        const revoke = node('button', 'Revogar acesso')
        revoke.onclick = () =>
          busy(revoke, async () => {
            await call('revogar', { id: actor.id })
            $('#link').value = ''
            $('output').hidden = true
            await refresh()
          })
        box.append(revoke)
      }
      return box
    }),
  )
}
function sourceFor(item) {
  return ctx.sources.find((x) => x.id === item.targetId) || ctx.story
}
function suggestion(item) {
  const target = sourceFor(item)
  const card = node('section', '')
  card.append(
    node('strong', item.actor.name + ' · ' + fields[item.field]),
    node(
      'small',
      target.title +
        ' · ' +
        date(item.createdAt) +
        ' · ' +
        item.state +
        ' · base ' +
        item.baseVersion.slice(0, 8),
    ),
    node('p', item.text),
  )
  if (item.actor.role === 'agent')
    card.append(node('small', 'Delegação de ' + item.actor.delegatedBy))
  if (item.state === 'conflito') {
    const current = target[item.field === 'document' ? 'markdown' : item.field]
    if (current)
      card.append(node('small', 'Versão vigente'), node('p', current))
  }
  if (item.baseText) {
    const compare = node('details', '')
    compare.append(
      node('summary', 'Comparar com o original'),
      node('p', item.baseText),
    )
    card.append(compare)
  }
  if (item.reviewer)
    card.append(
      node(
        'small',
        'Revisão por ' + item.reviewer.name + ' · ' + date(item.reviewedAt),
      ),
    )
  if (item.resolution && item.resolution !== item.text)
    card.append(node('p', 'Versão incorporada\n' + item.resolution))
  if (
    ctx.actor.role === 'owner' &&
    ['pendente', 'conflito'].includes(item.state)
  ) {
    const analysis = item.field === 'analysis'
    const review = node('form', '')
    if (!analysis) {
      const label = node(
        'label',
        item.state === 'conflito'
          ? 'Resolva a diferença antes de incorporar'
          : 'Texto a incorporar',
      )
      const edit = node('textarea', '')
      edit.rows = item.field === 'document' ? 8 : 3
      edit.maxLength = 1001000
      edit.required = true
      edit.value = item.state === 'conflito' ? '' : item.text
      label.append(edit)
      review.append(label)
    }
    const accept = node('button', analysis ? 'Registrar revisão' : 'Incorporar')
    const reject = node('button', 'Recusar', 'secondary')
    reject.formNoValidate = true
    review.append(accept, reject)
    const version = target.version
    review.onsubmit = (e) => {
      e.preventDefault()
      const proceed = e.submitter === accept
      const value = review.querySelector('textarea')?.value
      busy(e.submitter, async () => {
        await call('revisar', {
          id: item.id,
          action: proceed ? 'accept' : 'reject',
          version,
          text: proceed ? value : undefined,
        })
        await refresh()
        notice(proceed ? 'Revisão registrada.' : 'Proposta recusada.')
      })
    }
    card.append(review)
  }
  return card
}
let pending
async function refresh() {
  if (pending) return pending
  pending = (async () => {
    const next = await call('contexto')
    if (closed) return
    const first = !ctx,
      previous = ctx
    ctx = next
    $('#identity').textContent =
      ctx.actor.name +
      ' · ' +
      roles[ctx.actor.role] +
      (ctx.expiresAt ? ' · até ' + date(ctx.expiresAt) : '')
    $('#state').textContent = 'Ao vivo'
    $('main').hidden = false
    $('#project').textContent =
      ctx.project + ' / Story · ' + ctx.story.version.slice(0, 8)
    $('h1').textContent = ctx.story.title
    $('#rule').textContent = ctx.story.rule
    $('#accept').textContent = ctx.story.accept
    if (
      ctx.memory &&
      JSON.stringify(ctx.memory) !== JSON.stringify(previous?.memory)
    )
      drawMemory(ctx.memory)
    $('#docs').hidden = !ctx.sources.length
    if (ctx.revision !== previous?.revision) {
      $('#sources').replaceChildren(
        ...ctx.sources.map((source) => {
          const details = node('details', '')
          details.append(
            node('summary', source.title),
            node(
              'p',
              [source.rule, source.accept, source.markdown || source.summary]
                .filter(Boolean)
                .join('\n\n'),
            ),
          )
          if (ctx.editableIds.includes(source.id))
            details.append(node('small', 'Aceita sugestões'))
          const names = ctx.attachments
            .filter((a) => a.source === source.id)
            .map((a) => a.name)
          if (names.length)
            details.append(node('small', 'Anexos · ' + names.join(' · ')))
          return details
        }),
      )
    }
    if (first) {
      if (ctx.actor.role === 'agent')
        field.replaceChildren(new Option('Análise', 'analysis'))
      form.hidden = ctx.actor.role === 'reader'
      if (!form.hidden) {
        draft = JSON.parse(localStorage.getItem(draftKey()) || 'null')
        if (draft) {
          field.value = draft.field
          text.value = draft.text
        }
      }
    }
    draftInfo()
    if (ctx.invites) {
      $('#admin').hidden = false
      $('#scope').textContent =
        'O convite inclui esta Story, as contribuições da sala e ' +
        ctx.sources.length +
        ' fonte(s) acima, com seus anexos. Aceitam propostas de mudança: ' +
        [ctx.story, ...ctx.sources]
          .filter((x) => ctx.editableIds.includes(x.id))
          .map((x) => x.title)
          .join(' · ') +
        '.'
      if (ctx.memory)
        $('#scope').textContent +=
          ' Inclui as decisões aprovadas com todas as provas autorizadas.'
      if (JSON.stringify(ctx.invites) !== JSON.stringify(previous?.invites))
        drawInvites()
    }
    const feed = $('#feed')
    if (
      ctx.revision !== previous?.revision ||
      ctx.story.version !== previous?.story.version
    ) {
      const existing = new Map(
        [...feed.children].map((el) => [el.dataset.item, el]),
      )
      for (const s of ctx.suggestions) {
        const old = existing.get(s.id)
        const stamp = s.state + sourceFor(s).version
        if (old?.dataset.stamp === stamp) continue
        const card = suggestion(s)
        card.dataset.item = s.id
        card.dataset.stamp = stamp
        if (old) {
          const local = old.querySelector('textarea')
          const fresh = card.querySelector('textarea')
          if (local && fresh && local.value !== s.text) {
            fresh.value = local.value
          }
          old.replaceWith(card)
        } else feed.prepend(card)
      }
    }
    if (disconnected) {
      notice('Conexão retomada. Confira o rascunho antes de enviá-lo.')
      disconnected = false
    }
  })()
  try {
    await pending
  } finally {
    pending = null
  }
}
async function watch() {
  while (!closed) {
    try {
      await refresh()
      await call('alteracoes?desde=' + ctx.revision)
    } catch {
      if (closed) break
      disconnected = true
      $('#state').textContent = 'Sem conexão'
      notice('Aguardando o servidor. O rascunho fica neste dispositivo.')
      await new Promise((resolve) => setTimeout(resolve, 2500))
    }
  }
}
if (!token) end()
else watch()
