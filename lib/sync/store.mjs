// Each signed-in participant keeps a separate copy. The queue and its base
// revision are committed together before any attempt to send a suggestion.
import { validateProposal } from '../equipe/review-source.mjs'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, chmodSync, lstatSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'

const digest = (value) => createHash('sha256').update(value).digest('hex')
const now = () => new Date().toISOString()
const validName = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/
const completed = new Set(['aceita', 'recusada'])

function target(ctx, id) {
  return !id || ctx.story.id === id ? ctx.story : ctx.sources?.find((s) => s.id === id)
}
function baseValue(ctx, subject, field) {
  if (field === 'document') return subject.markdown || ''
  if (field === 'html')
    return JSON.stringify(
      ctx.attachments?.filter((a) => a.source === subject.id).map((a) => a.name) || [],
    )
  if (field === 'link') return JSON.stringify(ctx.links?.filter((l) => l.from === subject.id) || [])
  return subject[field] || ''
}
function validateDraft(ctx, obj, field, text) {
  const main = obj && obj.id === ctx.story.id
  if (!obj || (!main && !ctx.editableIds?.includes(obj.id)))
    throw Error('Fonte fora do recorte editável.')
  if (field === 'analysis' && !main) throw Error('Vincule a análise à Story principal.')
  validateProposal({ field, text, targetId: obj.id }, obj, [ctx.story, ...(ctx.sources || [])])
}
function database(home, fn) {
  const dir = resolve(
    home || process.env.ADL_HOME || join(homedir(), '.agentic-design-lab'),
    'sync',
  )
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  if (!lstatSync(dir).isDirectory()) throw Error('Pasta de cópias inválida.')
  chmodSync(dir, 0o700)
  const file = join(dir, 'copies.sqlite')
  if (lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink())
    throw Error('Arquivo de cópias inválido.')
  const db = new DatabaseSync(file)
  try {
    chmodSync(file, 0o600)
    db.exec(
      'PRAGMA busy_timeout=5000; PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS copies (name TEXT PRIMARY KEY, body TEXT NOT NULL)',
    )
    db.exec('BEGIN IMMEDIATE')
    const result = fn(db)
    db.exec('COMMIT')
    return result
  } finally {
    db.close()
  }
}

function projection(s) {
  const { credential, ...publicState } = s
  return {
    ...publicState,
    pending: s.queue.filter((x) => x.state === 'local' || x.state === 'envio incerto').length,
    conflicts: s.queue.filter((x) => x.state === 'conflito').length,
  }
}

export function openCopies(home) {
  function change(name, fn) {
    if (!validName.test(name || ''))
      throw Error('Use um nome com letras, números, hífen ou sublinhado.')
    return database(home, (db) => {
      const row = db.prepare('SELECT body FROM copies WHERE name=?').get(name)
      if (!row) throw Error('Cópia inexistente. Use sync preparar primeiro.')
      const copy = JSON.parse(row.body)
      if (fn) {
        fn(copy)
        copy.localRevision++
        db.prepare('UPDATE copies SET body=? WHERE name=?').run(JSON.stringify(copy), name)
      }
      return projection(copy)
    })
  }
  function prepare(name, origin, token, ctx) {
    if (!validName.test(name || '')) throw Error('Escolha um nome curto e sem espaços.')
    if (!token || !ctx?.actor?.id || !ctx.project || !ctx.story?.id || !ctx.story.version)
      throw Error('A equipe não confirmou o recorte.')
    const s = {
      name,
      copyId: randomUUID(),
      origin,
      credential: digest(token),
      context: ctx,
      lastSync: now(),
      localRevision: 1,
      queue: [],
      revoked: false,
    }
    return database(home, (db) => {
      if (db.prepare('SELECT name FROM copies WHERE name=?').get(name))
        throw Error('Nome em uso. Use sync atualizar ou escolha outro nome.')
      db.prepare('INSERT INTO copies VALUES (?,?)').run(name, JSON.stringify(s))
      return projection(s)
    })
  }
  function list() {
    return database(home, (db) =>
      db
        .prepare('SELECT body FROM copies ORDER BY name')
        .all()
        .map(({ body }) => {
          const {
            name,
            context: { project, story, actor },
            lastSync,
            revoked,
            pending,
            conflicts,
          } = projection(JSON.parse(body))
          return {
            name,
            project,
            story: story.id,
            actor: actor.name,
            lastSync,
            revoked,
            pending,
            conflicts,
          }
        }),
    )
  }
  function discard(name) {
    return database(home, (db) => {
      if (!db.prepare('DELETE FROM copies WHERE name=?').run(name).changes)
        throw Error('Cópia inexistente.')
      return { name, removed: true }
    })
  }
  function draft(
    name,
    { field, text, id = randomUUID(), version, previous, agent, copyId, targetId },
  ) {
    if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))
      throw Error('ID de contribuição inválido.')
    if (
      agent &&
      (field !== 'analysis' || typeof agent !== 'string' || agent.length > 80 || !agent.trim())
    )
      throw Error('Um agente local pode acrescentar uma análise identificada.')
    return change(name, (s) => {
      if (s.revoked || (copyId && s.copyId !== copyId))
        throw Error('O acesso a esta cópia foi revogado.')
      const { actor } = s.context
      const obj = target(s.context, targetId)
      validateDraft(s.context, obj, field, text)
      if (!['designer', 'owner', 'agent'].includes(actor.role))
        throw Error('Este convite só permite leitura.')
      if (actor.role === 'agent' && field !== 'analysis')
        throw Error('Agentes só podem sugerir análises.')
      if (agent && ('[Análise local de ' + agent + '] ' + text).length > 4000)
        throw Error('O nome do agente e a análise ultrapassam 4000 caracteres.')
      const prior = s.queue.find((x) => x.id === id)
      if (prior) {
        if (
          prior.state !== 'local' ||
          prior.field !== field ||
          prior.targetId !== obj.id ||
          prior.agent !== agent ||
          prior.text !== previous
        )
          throw Error('O rascunho mudou. Reabra a cópia para conferir antes de editar.')
        prior.text = text
        prior.editedAt = now()
      } else {
        if (version && version !== obj.version)
          throw Error('A cópia foi atualizada. Confira a versão antes de continuar.')
        s.queue.push({
          id,
          actor,
          field,
          text,
          ...(agent ? { agent } : {}),
          targetId: obj.id,
          targetTitle: obj.title || obj.id,
          baseText: baseValue(s.context, obj, field),
          baseVersion: obj.version,
          createdAt: now(),
          state: 'local',
        })
      }
    })
  }
  function cancel(name, { copyId, id, previous }) {
    return change(name, (s) => {
      const index = s.queue.findIndex(
        (op) => op.id === id && op.text === previous && op.state === 'local',
      )
      if (index < 0 || s.copyId !== copyId || s.revoked)
        throw Error('O rascunho mudou. Reabra a cópia antes de descartá-lo.')
      s.queue.splice(index, 1)
    })
  }
  async function refresh(name, token, request, send = false) {
    if (!token) throw Error('Informe o convite para reconectar.')
    const start = change(name)
    if (start.revoked) throw Error('Acesso encerrado. A cópia foi mantida para recuperação local.')
    const identity = (s) => {
      if (
        s.copyId !== start.copyId ||
        digest(token) !== s.credential ||
        s.origin !== start.origin ||
        s.context.actor.id !== start.context.actor.id ||
        s.context.story.id !== start.context.story.id ||
        s.context.project !== start.context.project
      )
        throw Error('O convite não corresponde à cópia local.')
    }
    function update(fn) {
      return change(name, (s) => {
        identity(s)
        if (s.revoked) throw Error('Convite revogado.')
        fn(s)
      })
    }
    let checkingAccess = false
    const get = async () => {
      checkingAccess = true
      const ctx = await request(start.origin, token, '/api/contexto')
      checkingAccess = false
      return update((s) => {
        if (
          !ctx.story?.version ||
          ctx.story.id !== s.context.story.id ||
          ctx.actor?.id !== s.context.actor.id ||
          ctx.actor.role !== s.context.actor.role ||
          ctx.project !== s.context.project
        )
          throw Error('Projeto, Story ou participante diferente da cópia.')
        for (const op of s.queue) {
          const receipt = ctx.suggestions?.find(
            (x) => x.id === op.id && x.actor?.id === op.actor.id,
          )
          if (receipt && !completed.has(op.state)) op.state = receipt.state
          const obj = target(ctx, op.targetId)
          op.changed =
            op.field !== 'analysis' && op.baseVersion !== obj?.version && !completed.has(op.state)
          if (op.changed)
            op.remoteText = obj
              ? baseValue(ctx, obj, op.field)
              : 'Indisponível para o convite atual.'
          else delete op.remoteText
        }
        s.lastSync = now()
        s.context = ctx
      })
    }
    update(() => {})
    try {
      const fresh = await get()
      if (!send) return fresh
      // Only send items visible at the start. A concurrent edit must be reviewed again.
      for (const planned of start.queue) {
        if (!['local', 'envio incerto'].includes(planned.state)) continue
        let body
        update((s) => {
          const op = s.queue.find((x) => x.id === planned.id)
          if (!op || op.text !== planned.text || !['local', 'envio incerto'].includes(op.state))
            return
          const { id, baseVersion, field, targetId } = op
          const text = op.agent ? '[Análise local de ' + op.agent + '] ' + op.text : op.text
          validateDraft(s.context, target(s.context, targetId), field, text)
          body = { id, baseVersion, field, text, targetId }
          op.state = 'envio incerto'
        })
        if (!body) continue
        const receipt = await request(start.origin, token, '/api/sugestoes', body)
        if (receipt.id !== body.id || !receipt.state)
          throw Error('Servidor sem recibo válido. Use sync atualizar.')
        update((s) => {
          const op = s.queue.find((x) => x.id === body.id)
          if (op && !completed.has(op.state)) op.state = receipt.state
        })
      }
      return await get()
    } catch (e) {
      if (e.status === 403 && !checkingAccess) {
        try {
          await get()
        } catch (checkError) {
          e = checkError
        }
      }
      if ([401, 410].includes(e.status) || (e.status === 403 && checkingAccess)) {
        update((s) => {
          s.revoked = true
          s.reason =
            'Acesso recusado. A cópia e os rascunhos permanecem apenas neste dispositivo. Solicite outro convite ou exclua a cópia.'
        })
        throw Error(
          'Acesso recusado. A cópia local foi preservada. O servidor não confirmou a sincronização.',
        )
      }
      throw e
    }
  }
  return { list, read: change, prepare, draft, cancel, discard, refresh }
}
