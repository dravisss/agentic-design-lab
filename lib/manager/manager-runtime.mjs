// The Manager owns routing, never database credentials or project content.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { randomBytes, createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { home } from './manager-registry.mjs'

const provisioner = fileURLToPath(
  new URL('../../scripts/metanoia.py', import.meta.url),
)
const run = promisify(execFile)
const states = new Map()
export function state(id) {
  if (!states.has(id))
    states.set(id, {
      tabs: new Set(),
      lost: new Map(),
      writes: 0,
      sync: new Set(),
      starts: 0,
    })
  return states.get(id)
}
export function conflict(message) {
  return Object.assign(Error(message), { status: 409 })
}
async function provision(op, p) {
  try {
    const { stdout } = await run('python3', [provisioner, op, '--json', p.id], {
      env: { ...process.env, ADL_HOME: home, ADL_MANAGER_START: '1' },
      timeout: 300000,
    })
    return JSON.parse(stdout)
  } catch (e) {
    throw Error(
      e.stderr?.trim().split('\n').pop() ||
        'Falha ao executar o provisionador local.',
    )
  }
}
export async function identity(p, port) {
  const challenge = randomBytes(16).toString('hex')
  let res
  try {
    res = await fetch('http://127.0.0.1:' + port + '/version', {
      headers: { 'x-adl-challenge': challenge },
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    })
  } catch (e) {
    if (e.cause?.code === 'ECONNREFUSED') return false
    throw Error(
      'Sem confirmação da origem local. Confira a porta de ' + p.id + '.',
    )
  }
  const v = await res.json().catch(() => null)
  const invalid = () =>
    Error(
      'A porta não confirmou a identidade de ' +
        p.id +
        '. Confira projeto status e atualize a instância.',
    )
  if (
    !res.ok ||
    v?.project !== p.id ||
    !v.version ||
    !res.headers.has('adl-proof')
  )
    throw invalid()
  const { key } = JSON.parse(
    readFileSync(join(home, p.storage, 'shell-generation.json'), 'utf8'),
  )
  if (
    createHmac('sha256', key)
      .update([challenge, p.id, port, v.version].join(':'))
      .digest('hex') !== res.headers.get('adl-proof')
  )
    throw invalid()
  return v
}
export async function activate(p, port = p.port, allowed = true) {
  const s = state(p.id)
  if (s.stopping)
    throw conflict('O projeto está parando. Reabra após a conclusão.')
  if (!s.starting) {
    const v = await identity(p, port)
    if (v) return v
    if (!allowed) throw conflict('Projeto parado. Reabra o link da página.')
    if (s.stopping) throw conflict('O projeto está parando.')
    if (!s.starting) {
      s.starts++
      s.starting = provision('start', p).finally(() => {
        s.starting = null
      })
    }
  }
  await s.starting
  const v = await identity(p, port)
  if (!v)
    throw Error(
      'Projeto ainda indisponível. Confira o diagnóstico de ' + p.id + '.',
    )
  return v
}

export function attachTab(route, ws) {
  const s = state(route.id)
  const tab = {
    ws,
    dirty: true,
    reason: 'Aguardando a aba confirmar a sincronização.',
  }
  s.tabs.add(tab)
  ws.on('error', () => ws.terminate())
  ws.on('message', (raw) => {
    let msg
    try {
      msg = JSON.parse(raw.toString())
    } catch {
      return ws.close(1008)
    }
    if (typeof msg.tabId !== 'string' || msg.tabId.length > 128)
      return ws.close(1008)
    tab.id = route.port + ':' + msg.tabId
    s.lost.delete(tab.id)
    if (msg.closed === true && (!tab.dirty || msg.dirty === false)) {
      tab.closed = true
      return
    }
    tab.dirty = msg.dirty !== false
    tab.reason = typeof msg.reason === 'string' ? msg.reason.slice(0, 240) : ''
    if (msg.check && msg.check === tab.check) tab.ack?.()
  })
  ws.on('close', () => {
    s.tabs.delete(tab)
    if (tab.id && !tab.closed && tab.dirty) s.lost.set(tab.id, tab.reason)
    tab.ack?.()
  })
}
async function consult(s, hold = false) {
  const check = randomBytes(12).toString('hex')
  await Promise.all(
    Array.from(
      s.tabs,
      (tab) =>
        new Promise((resolve, reject) => {
          const timer = setTimeout(
            () =>
              reject(
                conflict('Uma aba não respondeu. Reconecte-a antes de parar.'),
              ),
            3000,
          )
          tab.check = check
          tab.ack = () => {
            clearTimeout(timer)
            resolve()
          }
          tab.ws.send(JSON.stringify({ check, hold }))
        }),
    ),
  )
  assertIdle(s)
}
function assertIdle(s) {
  if (s.writes || s.starting)
    throw conflict('Há uma operação em andamento. Aguarde e tente novamente.')
  if (s.lost.size)
    throw conflict(
      'Uma aba desconectou com alterações pendentes. Reconecte e salve antes de parar.',
    )
  const dirty = [...s.tabs].find((t) => t.dirty)
  if (dirty)
    throw conflict(
      dirty.reason || 'Há um rascunho pendente. Salve e tente outra vez.',
    )
  if (s.sync.size && !s.tabs.size)
    throw conflict(
      'Editor conectado sem confirmação da aba. Reabra a página antes de parar.',
    )
}
export async function stop(p) {
  const s = state(p.id)
  if (s.stopping || s.starting)
    throw conflict('Transição já em curso. Aguarde e tente novamente.')
  s.stopping = true
  let stopped = false
  try {
    await consult(s, true)
    const live = await identity(p, p.port)
    assertIdle(s)
    const result = await provision('stop', p)
    if ((await identity(p, p.port)) || result.estado !== 'parado')
      throw Error('A parada não foi confirmada.')
    stopped = true
    return { ...result, jaEstavaParado: !live }
  } finally {
    for (const tab of s.tabs) {
      if (stopped) tab.closed = true
      tab.ws.send(
        JSON.stringify(stopped ? { stopped: true } : { resume: true }),
      )
    }
    s.stopping = false
  }
}
export async function allowQuit() {
  for (const s of states.values()) {
    if (s.stopping) throw conflict('Aguarde a parada do projeto.')
    await consult(s)
  }
}
