import http from 'node:http'
import https from 'node:https'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { equipeOrigin } from './client.mjs'
import { acquire, openRoom, verify } from './room.mjs'

async function json(req) {
  verify(
    req.headers['content-type']?.split(';')[0] === 'application/json',
    'Envie JSON.',
    415,
  )
  let size = 0,
    chunks = []
  for await (const part of req) {
    size += part.length
    verify(size <= 1100000, 'Pedido muito grande.', 413)
    chunks.push(part)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString())
  } catch {
    verify(false, 'JSON inválido.')
  }
}

export async function serveTeam({
  host = '127.0.0.1',
  port = 0,
  publicOrigin,
  cert,
  key,
  ...opts
}) {
  const tls = !!(cert && key)
  verify(
    Number.isInteger(port) && port >= 0 && port <= 65535,
    'Porta inválida.',
  )
  verify(
    tls
      ? publicOrigin && equipeOrigin(publicOrigin).startsWith('https://')
      : !key && !cert && !publicOrigin && host === '127.0.0.1',
    'Fora de 127.0.0.1, configure --origem HTTPS, --cert e --chave.',
  )
  const release = acquire(opts.dir)
  const watchers = new Set()
  let origin, server, room
  const files = new Map()
  function finish(res, status, data) {
    if (!res.destroyed && !res.writableEnded) {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
      })
      res.end(JSON.stringify(data))
    }
  }
  async function handle(req, res) {
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    )
    try {
      verify(
        origin &&
          req.headers.host === new URL(origin).host &&
          (!req.headers.origin || req.headers.origin === origin),
        'Origem inválida.',
        403,
      )
      const url = new URL(req.url, origin)
      const path = url.pathname
      const asset = files.get(path)
      if (asset && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': asset.type })
        return res.end(asset.data)
      }
      verify(path.startsWith('/api/'), 'Página inexistente.', 404)
      const bearer = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(
        req.headers.authorization,
      )?.[1]
      const grant = room.auth(bearer)
      if (req.method === 'GET' && path === '/api/alteracoes') {
        const send = () => {
          try {
            room.auth(bearer)
            finish(res, 200, { revision: room.revision })
          } catch (e) {
            finish(res, e.status || 403, { error: 'Acesso encerrado.' })
          }
        }
        if (Number(url.searchParams.get('desde')) !== room.revision)
          return send()
        verify(watchers.size < 300, 'Muitas sessões simultâneas.', 429)
        const timer = setTimeout(
          send,
          Math.min(
            12000,
            grant.expiresAt
              ? Math.max(1, Date.parse(grant.expiresAt) - Date.now())
              : 12000,
          ),
        )
        watchers.add(send)
        res.on('close', () => {
          clearTimeout(timer)
          watchers.delete(send)
        })
        return
      }
      verify(
        req.method === 'GET' || req.method === 'POST',
        'Método indisponível.',
        405,
      )
      const data = req.method === 'POST' ? await json(req) : undefined
      verify(
        req.method === 'GET' || (data && typeof data === 'object'),
        'Informe o corpo da operação.',
      )
      const reply = await room.dispatch(bearer, path, data, origin)
      room.auth(bearer)
      finish(res, 200, reply)
    } catch (e) {
      const status =
        Number.isInteger(e.status) && e.status >= 400 && e.status < 500
          ? e.status
          : 503
      finish(res, status, {
        error:
          status === 503
            ? 'O Lab não confirmou a operação. Confira o servidor da equipe.'
            : e.message,
      })
    }
  }
  try {
    for (const [route, file, type] of [
      ['/', 'index.html', 'text/html; charset=utf-8'],
      ['/sala.js', 'sala.js', 'text/javascript'],
      ['/sala.css', 'sala.css', 'text/css'],
      ['/marca.svg', '../../app/metanoia/trajeto.svg', 'image/svg+xml'],
      ['/favicon.svg', '../../app/metanoia/favicon.svg', 'image/svg+xml'],
    ]) {
      files.set(route, {
        data: readFileSync(new URL(file, import.meta.url)),
        type,
      })
    }
    room = await openRoom({
      ...opts,
      onChange: () => {
        for (const send of watchers) send()
      },
    })
    server = tls
      ? https.createServer(
          { cert: readFileSync(cert), key: readFileSync(key) },
          handle,
        )
      : http.createServer(handle)
    server.listen(port, host)
    await once(server, 'listening')
    origin = tls
      ? equipeOrigin(publicOrigin)
      : 'http://127.0.0.1:' + server.address().port
    room.connect(origin)
    server.once('close', release)
    return {
      origin,
      server,
      close() {
        server.close()
        server.closeAllConnections()
      },
    }
  } catch (err) {
    server?.close()
    release()
    throw err
  }
}
