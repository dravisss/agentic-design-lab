import { slotOf } from './lens.mjs'
import { saveFocus, readFocus } from './focus.mjs'
import { createHash } from 'node:crypto'
import { list } from './registry.mjs'
import { kit, summary } from './shared.mjs'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import {
  check,
  join,
  read,
  update,
  state,
  slug,
  str,
  uid,
  now,
} from './project.mjs'
import { pack } from './round.mjs'
export function feedback(dir, v) {
  let event = v.action
  return update(
    dir,
    event,
    {
      annotate:
        v.kind === 'investigation'
          ? 'Comentário na investigação'
          : 'Comentário na biblioteca',
      comment: 'Comentário',
      choose: 'Escolha',
      release: 'Decisão reaberta',
      reply: 'Resposta',
      resolve: 'Resolvido',
      reopen: 'Reaberto',
      preserve: 'Fragmento atualizado',
    }[event],
    (d) => {
      check(
        v.revision === undefined || d.revision === v.revision,
        'A revisão mudou. Recarregue.',
      )
      const r = d.rounds.find((x) => x.id === v.round)
      if (event === 'annotate') {
        const kind = str(v.kind, 'categoria', 32),
          key = str(v.key, 'alvo', 256),
          id = uid()
        check(
          [
            'investigation',
            'component',
            'token',
            'direction',
            'pattern',
            'guideline',
            'screen',
            'brand',
            'audit',
            'surface',
            'study',
            'experiment',
            'reference',
          ].includes(kind),
          'Categoria desconhecida',
        )
        const investigation =
          kind === 'investigation'
            ? d.investigations?.find((x) => x.id === key)
            : null
        check(
          kind !== 'investigation' || investigation,
          'Investigação desconhecida',
        )
        if (investigation && v.version !== undefined)
          check(
            investigation.version === v.version,
            'A investigação mudou. Reabra o comentário na versão atual.',
          )
        const title = str(v.title, 'título', 1000)
        let point = {}
        if (v.point) {
          const ref = (
            kind === 'surface'
              ? d.library?.surfaces
              : kind === 'study'
                ? d.library?.studies
                : null
          )?.find((x) => x.id === key)
          const { index, x, y, w = 0, h = 0 } = v.point
          check(
            Number.isInteger(index) &&
              ref?.images?.[index] &&
              [x, y, w, h].every(
                (n) => Number.isFinite(n) && n >= 0 && n <= 1,
              ) &&
              x + w <= 1.00001 &&
              y + h <= 1.00001,
            'Marcação inválida',
          )
          point = {
            index,
            image: ref.images[index],
            x,
            y,
            w,
            h,
            screen: ref.screen,
          }
        }
        d.comments.unshift({
          id,
          number: d.comments.length + 1,
          section: investigation?.section || 'design',
          round: '',
          date: now(),
          text: str(v.text),
          target: {
            kind,
            id: key,
            title,
            ...(investigation ? { version: investigation.version } : {}),
          },
          anchor: {
            quote: title,
            selector: kind + '/' + key,
            tag: kind,
            ...point,
          },
          keep: !!v.keep,
          closed: false,
          replies: [],
        })
        return { comment: id }
      }
      if (event === 'comment') {
        check(r && v.anchor, 'Rodada ou alvo ausente.')
        const { node, selector, quote, tag, x, y } = v.anchor
        const id = uid(),
          c = {
            id,
            section: r.section,
            round: r.id,
            number: d.comments.length + 1,
            date: now(),
            text: str(v.text),
            anchor: {
              selector: str(selector),
              node: String(node || ''),
              quote: String(quote || '').slice(0, 280),
              tag: String(tag || ''),
              x: Number(x) || 0,
              y: Number(y) || 0,
            },
            context: v.context,
            keep: !!v.keep,
            closed: false,
            replies: [],
          }
        check(
          JSON.stringify(v.context || {}).length < 60000,
          'Estado muito longo.',
        )
        if (
          typeof v.shot === 'string' &&
          /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(v.shot)
        ) {
          writeShot(dir, id, Buffer.from(v.shot.split(',')[1], 'base64'))
          c.shot = true
        }
        d.comments.unshift(c)
        return { comment: id, round: r.id }
      }
      if (event === 'choose' || event === 'release') {
        check(r, 'Rodada ausente.')
        const slot = slotOf(d, r)
        const previous = Object.entries(d.choices).find(([, id]) => {
          const x = d.rounds.find((r) => r.id === id)
          return x && slotOf(d, x) === slot
        })
        if (event === 'choose') {
          check(
            !d.library?.baseline?.retired?.includes(r.id),
            'Rodada arquivada.',
          )
          if (previous) delete d.choices[previous[0]]
          d.choices[slot] = r.id
        } else {
          check(previous?.[1] === r.id, 'A escolha mudou.')
          delete d.choices[previous[0]]
        }
        return {
          round: r.id,
          section: r.section,
          slot,
          previous: previous?.[1],
        }
      }
      const c = d.comments.find((q) => q.id === v.id)
      check(c, 'Comentário ausente.')
      if (event === 'preserve') {
        check(
          ['keep', 'avoid', 'try', ''].includes(v.intent),
          'Intenção inválida',
        )
        c.intent = v.intent
        c.keep = v.intent === 'keep'
        return {
          comment: c.id,
          keep: c.keep,
          intent: c.intent,
          section: c.section,
        }
      }
      if (event === 'reply')
        c.replies.push({ text: str(v.text), date: now(), author: 'reviewer' })
      else if (['resolve', 'reopen'].includes(event))
        c.closed = event === 'resolve'
      else throw Error('Ação desconhecida.')
      return { comment: c.id, round: c.round }
    },
  )
}
function writeShot(dir, id, data) {
  fs.mkdirSync(join(dir, 'captures'), { recursive: true })
  fs.writeFileSync(join(dir, 'captures', id + '.jpg'), data, { flag: 'wx' })
}
export function serve(single, port) {
  const local = '127.0.0.1:' + port
  // Keep only metadata for the library. Round HTML and reviewer screenshots load on demand.
  const cards = new Map(),
    active = new Map()
  function stamp(dir) {
    try {
      const x = fs.statSync(join(dir, 'state.json'), { bigint: true })
      return [x.ino, x.mtimeNs, x.size].join('-')
    } catch {
      return 'missing'
    }
  }
  function projectState(dir) {
    const stampNow = stamp(dir)
    if (active.get(dir)?.stamp !== stampNow) {
      active.set(dir, { stamp: stampNow, data: state(dir) })
      if (active.size > 5) active.delete(active.keys().next().value)
    }
    return active.get(dir).data
  }
  function collection() {
    const entries = list(),
      live = new Set(entries.map((e) => e.dir))
    for (const key of cards.keys()) if (!live.has(key)) cards.delete(key)
    const items = entries.map((e) => {
      const sig = stamp(e.dir) + e.id
      if (cards.get(e.dir)?.sig !== sig)
        cards.set(e.dir, { sig, data: summary(e) })
      return cards.get(e.dir).data
    })
    const tag =
      '"' +
      createHash('sha256')
        .update(
          JSON.stringify(entries.map((e) => [e.dir, cards.get(e.dir).sig])),
        )
        .digest('hex') +
      '"'
    return { items, tag }
  }
  const server = http.createServer(async (req, res) => {
    function end(status, body = '', type = 'application/json') {
      res.writeHead(status, {
        'Content-Type': type,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'X-Frame-Options': 'DENY',
        'Content-Security-Policy':
          "default-src 'self'; frame-src 'self' blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      })
      res.end(body)
    }
    try {
      if (req.headers.host !== local) return end(403)
      const url = new URL(req.url, 'http://' + local)
      let p = url.pathname,
        dir = single
      if (single && p === '/projects' && req.method === 'GET') return end(204)
      if (!single) {
        if (p === '/projects' && req.method === 'GET') {
          const { items, tag } = collection()
          res.setHeader('ETag', tag)
          if (req.headers['if-none-match'] === tag) return end(304)
          items.sort((a, b) => b.updated.localeCompare(a.updated))
          return end(200, JSON.stringify(items))
        }
        const prefix = p.match(/^\/p\/([a-z0-9-]+)(\/.*)?$/)
        if (prefix) {
          const entry = list().find((x) => x.id === prefix[1])
          if (!entry) return end(404)
          dir = entry.dir
          p = prefix[2] || '/'
        }
      }
      if (
        dir &&
        p === '/' &&
        req.method === 'GET' &&
        url.search === '?resume=1'
      ) {
        const last = readFocus(dir)
        if (last?.query?.startsWith('?')) {
          res.setHeader('Location', url.pathname + last.query)
          return end(302)
        }
      }
      if (req.method === 'POST') {
        if (
          !dir ||
          !['/feedback', '/focus'].includes(p) ||
          req.headers.origin !== 'http://' + local ||
          req.headers['content-type'] !== 'application/json'
        )
          return end(403)
        let body = ''
        req.setEncoding('utf8')
        for await (const chunk of req) {
          body += chunk
          if (body.length > 4000000) return end(413)
        }
        const v = JSON.parse(body)
        if (p === '/focus')
          return end(
            200,
            JSON.stringify(saveFocus(dir, projectState(dir), v.query)),
          )
        if (v.revision !== state(dir).revision)
          return end(
            409,
            JSON.stringify({
              error:
                'O projeto mudou. Confira a atualização e envie novamente.',
            }),
          )
        return end(200, JSON.stringify(feedback(dir, v)))
      }
      if (req.method !== 'GET') return end(405)
      const web = {
        '/': ['index.html', 'text/html; charset=utf-8'],
        '/app.js': ['app.js', 'text/javascript'],
        '/app.css': ['app.css', 'text/css'],
        '/dm-sans.woff2': ['dm-sans.woff2', 'font/woff2'],
        '/newsreader.woff2': ['newsreader.woff2', 'font/woff2'],
      }
      if (web[p])
        return end(
          200,
          fs.readFileSync(join(kit, 'dist/web', web[p][0])),
          web[p][1],
        )
      if (!dir) return end(404)
      if (p === '/focus') return end(200, JSON.stringify(readFocus(dir)))
      const specimen = p.match(/^\/specimen\/([a-f0-9]{64})$/)
      if (
        specimen &&
        Object.values(projectState(dir).library?.specimens || {}).includes(
          specimen[1],
        )
      )
        return end(
          200,
          read(join(dir, 'specimens', specimen[1] + '.html')),
          'text/plain; charset=utf-8',
        )
      const study = p.match(/^\/study\/([a-f0-9]{64}\.(?:jpg|png))$/)
      if (
        study &&
        (projectState(dir).investigations?.some((n) =>
          n.options.some((x) => x.image === study[1]),
        ) ||
          projectState(dir).library?.studies?.some((s) =>
            s.images.includes(study[1]),
          ))
      )
        return end(
          200,
          fs.readFileSync(join(dir, 'evidence', study[1])),
          study[1].endsWith('jpg') ? 'image/jpeg' : 'image/png',
        )
      const image = p.match(/^\/evidence\/([a-f0-9]{64})$/)
      if (
        image &&
        projectState(dir).library?.surfaces?.some((s) =>
          s.images.includes(image[1]),
        )
      ) {
        return end(
          200,
          fs.readFileSync(join(dir, 'evidence', image[1] + '.png')),
          'image/png',
        )
      }
      if (p === '/state') {
        const d = projectState(dir)
        return String(d.revision) === url.searchParams.get('since')
          ? end(204)
          : end(200, JSON.stringify(d))
      }
      const match = p.match(/^\/(view|shot|export|snapshot)\/([a-z0-9-]+)$/)
      if (!match) return end(404)
      const [, op, id] = match,
        d = projectState(dir)
      if (op === 'shot' && d.comments.some((c) => c.id === id && c.shot))
        return end(
          200,
          fs.readFileSync(join(dir, 'captures', id + '.jpg')),
          'image/jpeg',
        )
      if (!d.rounds.some((r) => r.id === id)) return end(404)
      const root = join(dir, 'rounds', slug(id))
      if (op === 'snapshot') return end(200, read(join(root, 'product.json')))
      if (op === 'view') {
        const html = read(join(root, 'index.html')),
          bridge = read(join(kit, 'dist/bridge.js')).replace(
            /<\/script/gi,
            '<\\/script',
          )
        const policy =
          "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; media-src data: blob:; form-action 'none'; base-uri 'none'; connect-src 'none'"
        return end(
          200,
          JSON.stringify({
            html:
              `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><script>${bridge}</script>` +
              html.replace(/<!doctype[^>]*>/i, ''),
          }),
        )
      }
      if (op === 'export') {
        const tmp = join(dir, '.export-' + uid())
        try {
          await pack(dir, id, tmp)
          res.setHeader(
            'Content-Disposition',
            'attachment; filename="design-' + id + '.zip"',
          )
          return end(200, fs.readFileSync(tmp), 'application/zip')
        } finally {
          fs.rmSync(tmp, { force: true })
        }
      }
      end(404)
    } catch (err) {
      end(400, JSON.stringify({ error: err.message }))
    }
  })
  server.listen(port, '127.0.0.1', () =>
    console.log('Agentic Design Lab · http://' + local),
  )
  return server
}
