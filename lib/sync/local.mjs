import http from 'node:http'
import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { equipeRequest } from '../equipe/client.mjs'
import { credential } from './cli.mjs'

const page = readFileSync(new URL('./local.html', import.meta.url))
const script = readFileSync(new URL('./local.js', import.meta.url))
const mark = readFileSync(new URL('../../app/metanoia/trajeto.svg', import.meta.url))

// An unguessable session fragment never reaches HTTP logs or referrers.
// The local listener cannot choose another copy, origin or Team operation.
export async function openLocal(store, name, token) {
  const { origin: team, copyId } = store.read(name)
  const key = randomBytes(32).toString('base64url')
  const server = http.createServer(async (req, res) => {
    const send = (body, status = 200, mime = 'application/json') => {
      res.writeHead(status, {
        'Content-Type': mime + '; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy':
          "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      })
      res.end(Buffer.isBuffer(body) ? body : JSON.stringify(body))
    }
    try {
      if (
        req.headers.host !== '127.0.0.1:' + server.address().port ||
        (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)
      )
        return send({}, 403)
      if (req.method === 'GET') {
        if (req.url === '/') return send(page, 200, 'text/html')
        if (req.url === '/local.js') return send(script, 200, 'text/javascript')
        if (req.url === '/trajeto.svg') return send(mark, 200, 'image/svg+xml')
      }
      if (req.headers.authorization !== 'Bearer ' + key) return send({}, 403)
      if (store.read(name).copyId !== copyId)
        return send({ error: 'Esta cópia mudou. Reabra o Lab.' }, 410)
      if (req.method === 'GET' && req.url === '/copy')
        return send({ ...store.read(name), connected: !!token })
      if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json')
        return send({}, 405)
      let raw = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 1100000) return send({}, 413)
      }
      const body = JSON.parse(raw)
      if (req.url === '/cancel') return send(store.cancel(name, { ...body, copyId }))
      if (req.url === '/draft') return send(store.draft(name, { ...body, copyId }))
      if (['/send', '/pull'].includes(req.url)) {
        const current = credential(body.invite || token, team)
        const result = await store.refresh(name, current, equipeRequest, req.url === '/send')
        return send(result)
      }
      send({}, 404)
    } catch (e) {
      send({ error: e.message || 'Não foi possível concluir.' }, 400)
    }
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  return { server, url: 'http://127.0.0.1:' + server.address().port + '/#' + key }
}
