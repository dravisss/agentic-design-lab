import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  home,
  readManager,
  originFor,
  registeredProjects,
} from '../manager/manager-registry.mjs'
import { managerFetch } from '../manager/manager-fetch.mjs'
import { wikiClient } from '../wiki/wiki-client.mjs'

const dir = path.join(home, 'delegations')
const kit = fileURLToPath(new URL('../../adl.mjs', import.meta.url))
const denied = () =>
  Object.assign(
    Error('Sessão ou destino inválido. Confira o painel Delegar tarefa.'),
    { status: 403 },
  )
function filename(id) {
  if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) throw denied()
  return path.join(dir, id + '.json')
}
async function service(p, action, body) {
  const { key } = JSON.parse(
    fs.readFileSync(
      path.join(home, p.storage, 'shell-generation.json'),
      'utf8',
    ),
  )
  const r = await managerFetch(
    { port: p.api, token: key },
    '/api/lab/delegation',
    {
      method: 'POST',
      headers: { 'X-ADL-Generation': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, project: p.id, action }),
      signal: AbortSignal.timeout(30000),
    },
  )
  const data = await r.json()
  if (!r.ok)
    throw Object.assign(
      Error(data.error || 'Operação recusada pelo serviço.'),
      { status: r.status },
    )
  return data
}
const quote = (s) => "'" + s.replaceAll("'", "'\\''") + "'"
function view(s) {
  const { token, ...v } = s
  return {
    ...v,
    session: s.id,
    label: s.client,
    permissions: s.actions,
    receipt: s.receipt?.id ?? null,
    command: fs.existsSync(filename(s.id))
      ? 'ADL_HOME=' +
        quote(home) +
        ' ADL_DELEGATION=' +
        s.id +
        ' ' +
        quote(process.execPath) +
        ' ' +
        quote(kit) +
        ' wiki mcp --delegado'
      : null,
  }
}
export async function taskRequest({ p, origin }, b) {
  const { story, action, session: id } = b
  if (typeof story !== 'string' || !/^story-[a-zA-Z0-9_.-]+$/.test(story))
    throw denied()
  if (action === 'options') {
    const { sessions } = await service(p, 'list', { story })
    const c = await wikiClient('http://127.0.0.1:' + p.port).context(story)
    return {
      sessions: sessions.map(view),
      revision: c.revision,
      sources: c.sources,
      topics: c.topics.filter((t) => !/decis[aã]o/i.test(t.kind)),
    }
  }
  if (action === 'create') {
    fs.mkdirSync(dir, { mode: 0o700, recursive: true })
    const s = await service(p, 'create', {
      story,
      client: b.label,
      sources: b.sources,
      topicId: b.topicId,
    })
    fs.writeFileSync(
      filename(s.id),
      JSON.stringify({ project: p.id, story, origin, token: s.token }),
      { flag: 'wx', mode: 0o600 },
    )
    return view(s)
  }
  if (['inspect', 'grant', 'revoke'].includes(action)) {
    const s = await service(p, 'inspect', { id })
    if (s.story !== story) throw denied()
    if (action === 'inspect') return view(s)
    if (action === 'revoke') return view(await service(p, action, { id }))
    if (!Number.isInteger(b.minutes) || b.minutes < 1 || b.minutes > 1440)
      throw denied()
    return view(
      await service(p, action, {
        id,
        revision: b.revision,
        ttlSeconds: b.minutes * 60,
        accept: b.accept,
      }),
    )
  }
  throw denied()
}

export async function delegatedClient() {
  const file = filename(process.env.ADL_DELEGATION)
  const st = fs.lstatSync(file)
  if (!st.isFile() || st.mode & 0o077 || st.uid !== process.getuid())
    throw denied()
  const { project, origin, story, token } = JSON.parse(
    fs.readFileSync(file, 'utf8'),
  )
  const p = registeredProjects().find((x) => x.id === project)
  const cfg = readManager()
  if (!p || !cfg || origin !== originFor(cfg, p.id)) throw denied()
  const open = await managerFetch(cfg, '/__adl/open', {
    method: 'POST',
    headers: { Host: new URL(origin).host, Origin: origin, 'X-ADL-Open': '1' },
    signal: AbortSignal.timeout(130000),
  })
  if (!open.ok) throw denied()
  const call = (id, action, data = {}) => {
    if (id !== story) throw denied()
    return service(p, action, { ...data, token, story })
  }
  async function context(id) {
    const c = await call(id, 'context')
    const d = c.delegation
    if (d.id !== process.env.ADL_DELEGATION) throw denied()
    d.permissions = d.actions.filter((a) =>
      ['accept', 'checkpoint'].includes(a),
    )
    d.receipt = d.receipt?.id ?? null
    d.task = d.permissions.includes('accept')
      ? 'Corrigir o aceite e registrar a passagem.'
      : d.permissions.includes('checkpoint')
        ? 'Registrar apenas a passagem.'
        : 'Retomar em leitura.'
    return c
  }
  const { delegation: d } = await context(story)
  const catalog = wikiClient(origin)
  return {
    origin,
    story,
    permissions: d.permissions.includes('accept')
      ? ['accept', 'checkpoint']
      : d.permissions,
    context,
    skills: catalog.skills,
    skill: catalog.skill,
    source: (id, source, checkpoint) =>
      call(id, 'source', { source, checkpoint }),
    updateAcceptance: (id, revision, accept, requestId) =>
      call(id, 'accept', { revision, requestId, accept }),
    save: (id, body) => call(id, 'checkpoint', body),
  }
}
