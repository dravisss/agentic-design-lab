import { randomBytes, randomUUID, createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  lstatSync,
  unlinkSync,
} from 'node:fs'
import { join } from 'node:path'
import { storyLink, wikiClient } from '../wiki/wiki-client.mjs'
import { teamMemory } from './memory.mjs'
import { applyReview, validateProposal } from './review-source.mjs'
import { authorizedSources } from '../sync/sources.mjs'

const hash = (value) => createHash('sha256').update(value).digest('hex')
const secret = () => randomBytes(32).toString('base64url')
const iso = () => new Date().toISOString()
export function verify(ok, message, status = 400) {
  if (!ok) throw Object.assign(Error(message), { status })
}
function checkText(text, max) {
  verify(
    typeof text === 'string' && text.trim() && text.length <= max,
    'Informe um texto com até ' + max + ' caracteres.',
  )
  return text.trim()
}
function write(path, data) {
  const tmp = path + '.' + randomUUID()
  writeFileSync(tmp, JSON.stringify(data), {
    mode: 0o600,
    flag: 'wx',
    flush: true,
  })
  renameSync(tmp, path)
}
function load(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
  }
}
export function acquire(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const stat = lstatSync(dir)
  verify(
    stat.isDirectory() &&
      (process.platform === 'win32' ||
        (stat.uid === process.getuid() && !(stat.mode & 0o077))),
    'Use uma pasta privada da equipe com permissão 700.',
  )
  const path = join(dir, 'servidor.pid')
  const claim = () =>
    writeFileSync(path, String(process.pid), { flag: 'wx', mode: 0o600 })
  try {
    claim()
  } catch (e) {
    if (e.code !== 'EEXIST') throw e
    // Only a confirmed absent PID allows us to retire the old claim.
    // Serialize recovery attempts so one restart cannot evict another.
    const guard = path + '.recuperando'
    writeFileSync(guard, String(process.pid), { flag: 'wx', mode: 0o600 })
    try {
      const prior = readFileSync(path, 'utf8').trim()
      const occupied =
        'Sala já aberta ou PID incerto. Confira o processo antes de retirar servidor.pid.'
      verify(
        /^[1-9][0-9]{0,9}$/.test(prior) && Number(prior) <= 2147483647,
        occupied,
      )
      let dead = false
      try {
        process.kill(Number(prior), 0)
      } catch (error) {
        dead = error.code === 'ESRCH'
      }
      verify(dead, occupied)
      unlinkSync(path)
      claim()
    } finally {
      unlinkSync(guard)
    }
  }
  return () => unlinkSync(path)
}

function scopedStory(object) {
  const { id, title, accept = '', rule = '' } = object
  const story = { id, title, accept, rule }
  return { ...story, version: hash(JSON.stringify(story)) }
}
export async function openRoom({
  link,
  dir,
  sourceIds = [],
  editableIds = [],
  memory = false,
  ownerName = 'Responsável',
  onChange = () => {},
}) {
  const { origin, id } = storyLink(link)
  verify(
    sourceIds.every(
      (s) => /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,159}$/.test(s) && s !== id,
    ),
    'Use apenas os IDs das fontes públicas.',
  )
  const db = join(dir, 'sala.json')
  const admin = join(dir, 'owner.json')
  const read = () => wikiClient(origin).objects({ op: 'ler', id })
  const first = await read()
  const scope = {
    project: first.project,
    storyId: id,
    docId: first.object.docId,
    sourceIds: [...new Set(sourceIds)].sort(),
  }
  if (memory) {
    verify(
      scope.sourceIds.length >= 2,
      'Para compartilhar a memória, autorize o tópico e as provas com --fontes.',
    )
    scope.memory = true
  }
  verify(
    editableIds.every((s) => scope.sourceIds.includes(s)),
    'Inclua os IDs editáveis no recorte de --fontes.',
  )
  if (editableIds.length) scope.editableIds = [...new Set(editableIds)].sort()
  const writable = [id, ...(scope.editableIds || [])]
  verify(
    first.object.source === 'stories' && !first.object.archived && scope.docId,
    'Selecione uma Story ativa.',
  )
  let state = load(db)
  verify(
    !state || isDeepStrictEqual(state.scope, scope),
    'Essa pasta pertence a outro recorte. Escolha uma pasta nova.',
  )
  const token = load(admin)?.token || secret()
  const owner = {
    id: randomUUID(),
    role: 'owner',
    name: checkText(ownerName, 80),
  }
  if (!state)
    state = {
      scope,
      access: [{ hash: hash(token), actor: owner }],
      versions: [],
      suggestions: [],
      revision: 0,
    }
  verify(
    state.access[0].hash === hash(token),
    'Credencial de administração ausente. Restaure a pasta privada da sala.',
  )
  let connected = false
  function commit(next) {
    next.revision = state.revision + 1
    if (connected) write(db, next)
    state = next
    onChange()
  }
  function auth(key) {
    const entry = key && state.access.find((x) => x.hash === hash(key))
    verify(
      entry &&
        !entry.revokedAt &&
        (!entry.expiresAt || Date.parse(entry.expiresAt) > Date.now()),
      'Convite inválido, expirado ou revogado.',
      403,
    )
    return entry
  }
  function check(current) {
    verify(
      current.project === scope.project &&
        current.object.docId === scope.docId &&
        !current.object.archived &&
        current.object.source === 'stories',
      'Story indisponível.',
      409,
    )
    return scopedStory(current.object)
  }
  function remember(granted) {
    const previous = state.latest || []
    const versions = granted.map(({ id, version }) => [id, version])
    if (isDeepStrictEqual(previous, versions)) return
    const unseen = granted.filter(
      (x) =>
        writable.includes(x.id) &&
        !state.versions.some((v) => v.id === x.id && v.version === x.version),
    )
    commit({
      ...state,
      latest: versions,
      versions: [...state.versions, ...unseen],
    })
  }
  async function snapshot(current) {
    const story = check(current)
    const files = await authorizedSources({
      origin,
      project: scope.project,
      story: current.object,
      sourceIds: scope.sourceIds,
    })
    const granted = [story, ...files.sources]
    remember(granted)
    return { story, files, granted, revision: current.revision }
  }
  const initial = await snapshot(first)
  verify(
    initial.files.sources.length === scope.sourceIds.length,
    'Há fontes inexistentes ou arquivadas no recorte.',
  )
  function connect(publicUrl) {
    write(admin, { origin: publicUrl, token })
    write(db, state)
    connected = true
  }
  const pending = (s) => ['pendente', 'conflito'].includes(s.state)
  async function context(key) {
    const { actor, expiresAt } = auth(key)
    const { story, files, granted } = await snapshot(await read())
    if (scope.memory) {
      const history = await wikiClient(origin).memory(id)
      verify(
        history.project === scope.project && history.story.id === id,
        'Memória de outra Story.',
        409,
      )
      files.memory = teamMemory(history, files.sources)
    }
    auth(key)
    return {
      project: scope.project,
      story,
      ...files,
      actor,
      expiresAt,
      revision: state.revision,
      editableIds: writable,
      suggestions: state.suggestions
        .filter((s) => granted.some((v) => v.id === (s.targetId || id)))
        .map((s) => {
          const current = granted.find((v) => v.id === (s.targetId || id))
          return pending(s) && s.baseVersion !== current.version
            ? { ...s, state: 'conflito' }
            : s
        }),
      ...(actor.role === 'owner'
        ? { invites: state.access.slice(1).map(({ hash, ...a }) => a) }
        : {}),
    }
  }
  function invite(body, publicUrl) {
    const { role, hours = 24 } = body
    verify(
      ['designer', 'agent', 'reader'].includes(role) &&
        Number.isInteger(hours) &&
        hours >= 1 &&
        hours <= 720,
      'Escolha designer, agent ou reader e duração de 1 a 720 horas.',
    )
    const actor = {
      id: randomUUID(),
      name: checkText(body.name, 80),
      role,
      delegatedBy: state.access[0].actor.name,
    }
    const token = secret(),
      expiresAt = new Date(Date.now() + hours * 3600000).toISOString()
    commit({
      ...state,
      access: [...state.access, { actor, hash: hash(token), expiresAt }],
    })
    return {
      origin: publicUrl,
      token,
      link: publicUrl + '/#convite=' + token,
      actor,
      expiresAt,
      project: scope.project,
      storyId: id,
      sourceIds: scope.sourceIds,
      editableIds: writable,
    }
  }
  function revoke(body) {
    const entry = state.access.slice(1).find((x) => x.actor.id === body.id)
    verify(entry, 'Convite indisponível.', 404)
    const revokedAt = entry.revokedAt || iso()
    commit({
      ...state,
      access: state.access.map((x) => (x === entry ? { ...x, revokedAt } : x)),
    })
    return { id: body.id, revokedAt }
  }
  async function propose(key, body) {
    const { actor } = auth(key)
    const { id: op, baseVersion, field, targetId = id } = body
    verify(
      actor.role !== 'reader' &&
        (actor.role !== 'agent' || field === 'analysis') &&
        writable.includes(targetId),
      'Seu convite não permite esta ação.',
      403,
    )
    verify(
      typeof op === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(op),
      'Confira o ID da contribuição.',
    )
    const text = typeof body.text === 'string' ? body.text.trim() : ''
    const existing = state.suggestions.find((s) => s.id === op)
    if (existing) {
      verify(
        existing.actor.id === actor.id &&
          existing.text === text &&
          existing.baseVersion === baseVersion &&
          existing.field === field &&
          (existing.targetId || id) === targetId,
        'ID já usado para outra contribuição.',
        409,
      )
      return existing
    }
    const base = state.versions.find(
      (v) => v.id === targetId && v.version === baseVersion,
    )
    verify(base, 'Versão de origem desconhecida. Reabra a sala.', 409)
    const { granted } = await snapshot(await read())
    auth(key)
    const target = granted.find((v) => v.id === targetId)
    validateProposal({ field, text, targetId }, target, granted)
    const proposal = {
      id: op,
      actor,
      baseVersion,
      field,
      text,
      targetId,
      baseText: base[field === 'document' ? 'markdown' : field] || '',
      createdAt: iso(),
      state: baseVersion === target.version ? 'pendente' : 'conflito',
    }
    commit({ ...state, suggestions: [...state.suggestions, proposal] })
    return proposal
  }
  async function review(body) {
    const { id: op, action, version } = body
    const item = state.suggestions.find((s) => s.id === op)
    verify(item && pending(item), 'Proposta inexistente ou já revisada.', 409)
    verify(['accept', 'reject'].includes(action), 'Ação de revisão inválida.')
    const { granted, revision } = await snapshot(await read())
    const targetId = item.targetId || id
    const target = granted.find((x) => x.id === targetId)
    verify(
      target && version === target.version,
      'A versão mudou. Confira novamente antes de decidir.',
      409,
    )
    const approved = action === 'accept'
    const result = {
      ...item,
      targetId,
      state: approved ? 'aceita' : 'recusada',
      reviewedAt: iso(),
      reviewer: state.access[0].actor,
      reviewedVersion: version,
    }
    if (approved && item.field !== 'analysis') {
      verify(
        item.baseVersion === version || body.text !== undefined,
        'Compare as versões e informe a resolução do conflito.',
        409,
      )
      result.resolution =
        body.text === undefined ? item.text : checkText(body.text, 1001000)
      await applyReview({
        origin,
        project: scope.project,
        revision,
        review: result,
        target,
        granted,
      })
    }
    // Save the decision before refreshing any remote projection.
    commit({
      ...state,
      suggestions: state.suggestions.map((s) => (s === item ? result : s)),
    })
    return result
  }
  async function dispatch(key, path, body, publicUrl) {
    const { actor } = auth(key)
    if (path === '/api/contexto' && !body) return context(key)
    verify(
      body && typeof body === 'object' && !Array.isArray(body),
      'Informe a operação em JSON.',
    )
    if (path === '/api/sugestoes') return propose(key, body)
    verify(
      actor.role === 'owner',
      'Apenas a pessoa responsável pode administrar a sala.',
      403,
    )
    if (path === '/api/convidar') return invite(body, publicUrl)
    if (path === '/api/revogar') return revoke(body)
    if (path === '/api/revisar') return review(body)
    verify(false, 'Operação indisponível.', 404)
  }
  let tail = Promise.resolve()
  return {
    connect,
    auth,
    get revision() {
      return state.revision
    },
    dispatch(...args) {
      // Serialize decisions and idempotency checks. ADL checks revisions across processes too.
      const result = tail.then(() => dispatch(...args))
      tail = result.catch(() => {})
      return result
    },
  }
}
