import { taskRequest } from '../mcp/delegation-client.mjs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHmac } from 'node:crypto'
import { createRequire } from 'node:module'
import { metanoiaRuntime } from '../projetos/metanoia-runtime.mjs'
import {
  ensureManager,
  readManager,
  originFor,
  registeredProjects,
} from './manager-registry.mjs'
import {
  state,
  activate,
  stop,
  allowQuit,
  attachTab,
  conflict,
} from './manager-runtime.mjs'

const { WebSocketServer } = createRequire(
  path.join(metanoiaRuntime(), 'server/package.json'),
)('ws')
const tabs = new WebSocketServer({ noServer: true, maxPayload: 4096 })
const { port, token } = ensureManager()
const control = '127.0.0.1:' + port
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const deny = () =>
  Object.assign(Error('Origem ou destino não autorizado.'), { status: 403 })
function json(r, status, body) {
  r.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Cross-Origin-Resource-Policy': 'same-origin',
  })
  r.end(JSON.stringify(body))
}
function page(r, title, body, status = 200) {
  r.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy':
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  })
  r.end(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · Design Lab</title>
 <style>body{margin:clamp(30px,10vh,110px) auto;padding:0 24px;max-width:680px;background:#faf9f3;color:#163d32;font:17px/1.55 system-ui}small{font-weight:650;letter-spacing:.08em}h1{font:normal clamp(34px,6vw,54px)/1.12 Georgia;letter-spacing:-.04em}a,button{color:inherit;font:inherit;font-weight:550}a{display:flex;justify-content:space-between;align-items:center;padding:18px 0;border-top:1px solid #ced7cb;text-decoration:none;overflow-wrap:anywhere}a:hover{text-decoration:underline}a:after{content:"↗";padding-left:15px}button{background:#164735;color:white;padding:10px 22px;border:0;border-radius:8px;cursor:pointer}</style>
 <small>DESIGN LAB</small><h1>${esc(title)}</h1>${body}</html>`)
}
function route(q) {
  const host = q.headers.host,
    origin = 'http://' + host,
    cfg = readManager()
  if (!cfg || cfg.port !== port || cfg.token !== token)
    throw Error('Configuração alterada. Reinicie o Manager.')
  const review = host?.endsWith('-rev.localhost:' + port)
  const p = registeredProjects().find(
    (p) => originFor(cfg, p.id, review) === origin,
  )
  if (
    !p ||
    !q.url.startsWith('/') ||
    q.url.startsWith('//') ||
    q.url.includes('\\')
  )
    throw deny()
  if (q.headers.origin && q.headers.origin !== origin) throw deny()
  const agent = q.headers['x-adl-manager'] === token
  if (!agent && q.headers['x-adl-manager'] !== undefined) throw deny()
  if (!['GET', 'HEAD'].includes(q.method) && q.headers.origin !== origin)
    throw deny()
  if (
    q.headers['sec-fetch-site'] &&
    !['none', 'same-origin'].includes(q.headers['sec-fetch-site']) &&
    q.headers['sec-fetch-mode'] !== 'navigate'
  )
    throw deny()
  return { p, agent, review, port: p.port + Number(review), origin }
}
function firstProject() {
  const folder = fileURLToPath(new URL('../../agentes', import.meta.url))
  const request =
    'Use o kit do Agentic Design Lab em “' +
    folder +
    '”. Crie um projeto novo para uma biblioteca de ferramentas do bairro. Uma moradora quer reservar uma furadeira e saber até quando pode buscar. Quero revisar a visão, os papéis, os Jobs e o primeiro percurso no Story Map. Devolva os links.'
  return `<style>textarea{box-sizing:border-box;display:block;width:100%;margin:14px 0;padding:18px;border:1px solid #b5c4b8;border-radius:8px;font:inherit;color:inherit;background:#fff;resize:vertical}label{font-weight:600}button{font-size:16px}button:focus-visible,textarea:focus-visible{outline:3px solid #cf5a28;outline-offset:3px}small{letter-spacing:.05em}</style>
  <p>Ainda não há projetos neste registro. Adapte o exemplo e envie o pedido a um agente de confiança com acesso ao terminal deste Mac.</p>
  <label for="brief">Seu primeiro pedido</label><textarea id="brief" rows="8">${esc(request)}</textarea>
  <button id="copy" type="button">Copiar pedido</button> <span role="status" id="notice"></span>
  <p>Quando o agente criar o projeto, abra o link recebido ou <a style="display:inline;border:0;padding:0;text-decoration:underline" href="/">atualize a lista</a>.</p>
  <script>document.getElementById('copy').onclick=async()=>{const b=document.getElementById('brief'),n=document.getElementById('notice');try{await navigator.clipboard.writeText(b.value);n.textContent='Pedido copiado.'}catch{b.select();n.textContent='Use ⌘ C para copiar.'}}</script>`
}
async function admin(q, r) {
  if (q.headers.origin && q.headers.origin !== 'http://' + control) throw deny()
  if (q.method === 'GET' && q.url === '/') {
    const cfg = ensureManager()
    const links = registeredProjects()
      .map(
        (p) =>
          '<a href="' +
          originFor(cfg, p.id) +
          '/#p/produto">' +
          esc(p.name) +
          '</a>',
      )
      .join('')
    return page(r, 'Projetos', links || firstProject())
  }
  if (q.method === 'GET' && q.url === '/__adl/challenge') {
    const challenge = q.headers['x-adl-challenge']
    if (!/^[a-f0-9]{32}$/.test(challenge || '')) throw deny()
    return json(r, 200, {
      proof: createHmac('sha256', token).update(challenge).digest('hex'),
    })
  }
  if (q.headers.authorization !== 'Bearer ' + token) throw deny()
  if (q.method === 'GET' && q.url === '/__adl/health')
    return json(r, 200, {
      ready: true,
      pid: process.pid,
      projects: registeredProjects().map((p) => {
        const s = state(p.id)
        return {
          id: p.id,
          starts: s.starts,
          tabs: s.tabs.size,
          pending: s.lost.size + [...s.tabs].filter((t) => t.dirty).length,
          writes: s.writes,
        }
      }),
    })
  if (q.method !== 'POST') throw deny()
  if (q.url === '/__adl/quit') {
    await allowQuit()
    r.once('finish', () => setTimeout(() => process.exit(0), 40))
    return json(r, 200, { ok: true })
  }
  const [, op, id] =
    /^\/__adl\/(start|stop)\/([a-z][a-z0-9-]*)$/.exec(q.url) || []
  const p = registeredProjects().find((p) => p.id === id)
  if (!p) throw deny()
  return json(r, 200, op === 'stop' ? await stop(p) : await activate(p))
}
function upstream(q, d) {
  const host = '127.0.0.1:' + d.port
  const h = { host }
  for (const name of [
    'accept',
    'content-length',
    'content-type',
    'if-modified-since',
    'if-none-match',
    'range',
    'x-adl-edit',
    'sec-websocket-key',
    'sec-websocket-version',
    'sec-websocket-protocol',
    'sec-websocket-extensions',
  ]) {
    if (q.headers[name] != null) h[name] = q.headers[name]
  }
  if (q.headers.origin) h.origin = 'http://' + host
  const cookie = (q.headers.cookie || '')
    .split(';')
    .map((t) => t.trim())
    .find((t) => t.startsWith('lab_' + d.port + '='))
  if (cookie) h.cookie = cookie
  return {
    hostname: '127.0.0.1',
    port: d.port,
    path: q.url,
    method: q.method,
    headers: h,
  }
}
function relay(q, r, d) {
  const s = state(d.p.id)
  if (s.stopping)
    throw conflict('Projeto em parada. Aguarde antes de tentar de novo.')
  const write = !['GET', 'HEAD'].includes(q.method)
  if (write) s.writes++
  const out = http.request(upstream(q, d), (up) => {
    const h = up.headers
    if (h['set-cookie'])
      h['set-cookie'] = h['set-cookie']
        .filter((x) => x.startsWith('lab_' + d.port + '='))
        .map((x) => x.replace(/;\s*domain=[^;]*/gi, ''))
    if (q.url.split('?')[0] === '/data' && up.statusCode === 200) {
      let raw = ''
      up.setEncoding('utf8')
      up.on('data', (chunk) => (raw += chunk))
      up.once('end', () => {
        try {
          const data = JSON.parse(raw),
            cfg = readManager()
          for (const p of data.runtime.projects)
            p.origin = originFor(cfg, p.id, d.review)
          delete h['content-length']
          r.writeHead(200, h)
          r.end(JSON.stringify(data))
        } catch {
          json(r, 502, { error: 'Lista de projetos indisponível.' })
        }
      })
    } else {
      r.writeHead(up.statusCode, h)
      up.pipe(r)
    }
    up.on('error', () => r.destroy())
  })
  out.on('close', () => {
    if (write) s.writes--
  })
  out.on('error', () => {
    if (!r.headersSent) json(r, 502, { error: 'Serviço local indisponível.' })
    else r.destroy()
  })
  q.on('aborted', () => out.destroy())
  q.pipe(out)
}
async function handle(q, r) {
  if (q.headers.host === control) return admin(q, r)
  const d = route(q)
  if (q.url === '/__adl/delegation') {
    if (d.review || q.method !== 'POST' || q.headers['x-adl-task'] !== '1')
      throw deny()
    const cookie = upstream(q, d).headers.cookie
    if (!d.agent && !cookie) throw deny()
    const s = state(d.p.id)
    if (s.stopping) throw conflict('Projeto em parada.')
    s.writes++
    try {
      await activate(d.p, d.port)
      if (!d.agent) {
        const me = await fetch('http://127.0.0.1:' + d.port + '/api/me', {
          headers: { cookie },
          redirect: 'error',
        })
        if (!me.ok || !(await me.json())?.id) throw deny()
      }
      let raw = ''
      q.setEncoding('utf8')
      for await (const chunk of q) {
        raw += chunk
        if (raw.length > 32768) throw deny()
      }
      return json(r, 200, await taskRequest(d, JSON.parse(raw)))
    } finally {
      s.writes--
    }
  }
  const nav =
    q.headers['sec-fetch-mode'] === 'navigate' &&
    q.headers['sec-fetch-dest'] === 'document' &&
    q.method === 'GET'
  if (
    q.url === '/__adl/open' &&
    q.method === 'POST' &&
    q.headers['x-adl-open'] === '1'
  ) {
    await activate(d.p, d.port)
    return json(r, 200, { ok: true })
  }
  if (q.url.startsWith('/__adl/')) throw deny()
  if (nav) {
    const trusted =
      ['none', 'same-origin'].includes(q.headers['sec-fetch-site']) ||
      q.headers.referer === 'http://' + control + '/' ||
      registeredProjects().some((p) =>
        [false, true].some(
          (rev) =>
            q.headers.referer === originFor(readManager(), p.id, rev) + '/',
        ),
      )
    try {
      await activate(d.p, d.port, false)
    } catch (e) {
      if (e.status !== 409 || state(d.p.id).stopping) throw e
      return page(
        r,
        escName(d.p),
        `<p id="status">${trusted ? 'Abrindo o projeto…' : 'Confirme a abertura deste projeto local.'}</p><button id="open" ${trusted ? 'hidden' : ''}>Abrir projeto</button>
 <script>const btn=document.getElementById('open');async function openProject(){btn.hidden=true;try{const r=await fetch('/__adl/open',{method:'POST',headers:{'X-ADL-Open':'1'}});if(!r.ok)throw Error((await r.json()).error);location.reload()}catch(e){document.getElementById('status').textContent=e.message;btn.hidden=false}}btn.onclick=openProject;if(btn.hidden)openProject()</script>`,
      )
    }
  } else await activate(d.p, d.port, d.agent)
  relay(q, r, d)
}
function escName(p) {
  return 'Abrir ' + p.name
}
async function upgrade(q, socket, head) {
  const d = route(q)
  if (
    q.headers.origin !== d.origin ||
    q.headers.upgrade?.toLowerCase() !== 'websocket'
  )
    throw deny()
  const s = state(d.p.id)
  if (s.stopping) throw conflict('Projeto em parada.')
  if (q.url === '/__adl/tab')
    return tabs.handleUpgrade(q, socket, head, (ws) =>
      attachTab({ id: d.p.id, port: d.port }, ws),
    )
  if (q.url.split('?')[0] !== '/sync') throw deny()
  await activate(d.p, d.port, false)
  const opts = upstream(q, d)
  opts.headers.connection = 'Upgrade'
  opts.headers.upgrade = 'websocket'
  const req = http.request(opts)
  req.on('upgrade', (res, remote, buf) => {
    if (socket.destroyed || s.stopping) return remote.destroy()
    s.sync.add(socket)
    socket.once('close', () => {
      s.sync.delete(socket)
      remote.destroy()
    })
    remote.once('close', () => socket.destroy())
    remote.on('error', () => socket.destroy())
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
        Object.entries(res.headers)
          .map(([k, v]) => k + ': ' + v)
          .join('\r\n') +
        '\r\n\r\n',
    )
    remote.write(head)
    socket.write(buf)
    socket.pipe(remote).pipe(socket)
  })
  req.on('response', (res) => {
    res.resume()
    socket.destroy()
  })
  req.on('error', () => socket.destroy())
  req.end()
}
for (const host of ['127.0.0.1', '::1']) {
  const server = http.createServer((q, r) =>
    handle(q, r).catch((e) => {
      if (r.headersSent) return r.destroy()
      const message = e.status
        ? e.message
        : 'Não foi possível abrir o projeto. ' + e.message
      if (q.headers['sec-fetch-mode'] === 'navigate')
        page(
          r,
          'Projeto indisponível',
          '<p>' + esc(message) + '</p>',
          e.status || 503,
        )
      else json(r, e.status || 503, { error: message })
    }),
  )
  server.on('upgrade', (q, socket, head) => {
    socket.on('error', () => socket.destroy())
    upgrade(q, socket, head).catch(() =>
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'),
    )
  })
  server.on('error', (error) => {
    console.error(
      'Falha ao reservar ' +
        host +
        ' na porta ' +
        port +
        ' (' +
        error.code +
        '). Confira adl manager status.',
    )
    process.exit(1)
  })
  server.listen({ port, host, ipv6Only: true })
}
