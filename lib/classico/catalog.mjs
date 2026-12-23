import fs from 'node:fs'
import { createHash } from 'node:crypto'
import {
  check,
  join,
  plain,
  slug,
  str,
  update,
  write,
  now,
} from './project.mjs'
const digest = (x) => createHash('sha256').update(x).digest('hex')
export function counts(d) {
  const a = d.library || {}
  return Object.fromEntries(
    [
      'screens',
      'surfaces',
      'studies',
      'components',
      'tokens',
      'directions',
      'audit',
      'stale',
      'experiments',
    ].map((k) => [k, a[k]?.length || 0]),
  )
}
export function sync(dir, d, next) {
  const old = d.library || {}
  const changes = next.changes
  const touched = ['added', 'changed', 'removed'].flatMap(
    (k) => changes[k] || [],
  )
  if (
    old.schemaVersion &&
    JSON.stringify(old.experiments) === JSON.stringify(next.experiments) &&
    JSON.stringify(old.files) === JSON.stringify(next.files) &&
    old.schemaVersion === next.schemaVersion &&
    !touched.length
  )
    return { ...counts(d), changes }
  const result = update(
    dir,
    'sync',
    'Leitura do código · ' + touched.length + ' arquivos com mudanças',
    (s) => {
      check(s.revision === d.revision, 'Releia o projeto antes de sincronizar.')
      if (Object.keys(old).length)
        write(join(dir, 'library-history', String(s.revision) + '.json'), old)
      const stale = new Set(old.stale || [])
      for (const direction of old.directions || []) {
        const affected = (old.screens || []).filter((x) =>
          Object.hasOwn(direction.rounds, x.id),
        )
        const deps = new Set(affected.flatMap((x) => x.components))
        const paths = new Set(
          [
            ...affected,
            ...(old.components || []).filter((c) => deps.has(c.id)),
            ...(old.tokens || []),
          ].map((x) => x.path),
        )
        if (touched.some((f) => paths.has(f) || /\.css$|tailwind/.test(f)))
          stale.add(direction.id)
      }
      s.library = {
        ...old,
        ...next,
        screens: [
          ...next.screens,
          ...(old.screens || []).filter(
            (x) => x.manual && !next.screens.some((y) => y.id === x.id),
          ),
        ],
        stale: [...stale],
        scanned: now(),
      }
      return { changes }
    },
  )
  return { ...counts(result), changes }
}
export function catalog(dir, d, patch) {
  check(plain(patch), 'Envie um objeto.')
  const result = update(
    dir,
    'catalog',
    'Biblioteca · ' + Object.keys(patch).join(', '),
    (s) => {
      check(s.revision === d.revision, 'Biblioteca alterada. Releia o projeto.')
      const a = (s.library ??= {})
      if (Object.keys(a).length)
        write(join(dir, 'library-history', String(s.revision) + '.json'), a)
      for (const [k, v] of Object.entries(patch)) {
        if (['patterns', 'guidelines', 'references'].includes(k)) {
          check(Array.isArray(v), 'Lista esperada')
          a[k] = v.map((x) => str(x))
          continue
        }
        if (k === 'brandbook') {
          check(Array.isArray(v), 'Use capítulos com id, título e texto')
          a.brandbook = v.map((x) => ({
            id: slug(x.id),
            title: str(x.title),
            text: str(x.text),
            ...(x.html ? { html: str(x.html, 'aplicação', 150000) } : {}),
          }))
          continue
        }
        if (k === 'brand') {
          a.brand = str(v)
          continue
        }
        if (k === 'labels') {
          check(plain(v), 'Use um mapa de títulos')
          for (const [id, value] of Object.entries(v)) {
            check(
              a.screens?.some((x) => x.id === id),
              'Tela ausente',
            )
            ;(a.labels ??= {})[id] = str(value)
          }
          continue
        }
        if (k === 'screens') {
          const map = new Map((a.screens || []).map((x) => [x.id, x]))
          for (const x of v) {
            const id = slug(x.id)
            check(
              !map.has(id) || map.get(id).manual,
              'Preserve as telas descobertas',
            )
            check(
              Array.isArray(x.components) &&
                x.components.every((key) =>
                  a.components?.some((c) => c.id === key),
                ),
              'Confira os componentes da tela',
            )
            map.set(id, {
              id,
              title: str(x.title),
              section: str(x.section),
              route: str(x.route),
              path: str(x.path),
              components: x.components,
              states: (x.states || []).map((k) => str(k)),
              links: (x.links || []).map((k) => str(k)),
              manual: true,
              evidence: 'curated',
            })
          }
          a.screens = [...map.values()]
          continue
        }
        const local = (href) => {
          const u = new URL(str(href))
          check(
            u.protocol === 'http:' &&
              ['127.0.0.1', 'localhost'].includes(u.hostname) &&
              !u.username &&
              !u.password,
            'Use o endereço local do estúdio.',
          )
          return u.href
        }
        if (k === 'baseline') {
          const { source, revision, cover, retired, title } = v
          check(
            Array.isArray(retired) &&
              retired.every((id) => s.rounds.some((r) => r.id === id)),
            'Rodada desconhecida',
          )
          check(
            a.surfaces?.some((t) => t.id === cover),
            'Capa ausente',
          )
          a.baseline = {
            source: str(source),
            revision: str(revision),
            cover,
            retired,
            title: str(title),
          }
          for (const key of ['origin', 'brand', 'maps', 'original', 'feedback'])
            if (v[key]) a.baseline[key] = local(v[key])
          const archived = (a.directions || []).filter((x) =>
            Object.values(x.rounds).some((id) => retired.includes(id)),
          )
          a.archivedDirections = [...(a.archivedDirections || []), ...archived]
          a.directions = (a.directions || []).filter(
            (x) => !archived.includes(x),
          )
          continue
        }
        if (k === 'studies') {
          const media = (src) => {
            const file = fs.realpathSync(str(src))
            check(fs.statSync(file).size < 15000000, 'Imagem muito grande')
            const bytes = fs.readFileSync(file)
            const ext =
              bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
                ? 'png'
                : bytes.subarray(0, 3).toString('hex') === 'ffd8ff'
                  ? 'jpg'
                  : ''
            check(ext, 'Use PNG ou JPG')
            const name = digest(bytes) + '.' + ext,
              dest = join(dir, 'evidence', name)
            if (!fs.existsSync(dest)) write(dest, bytes)
            return name
          }
          check(Array.isArray(v), 'Lista de estudos esperada')
          const map = new Map((a.studies || []).map((t) => [t.id, t]))
          for (const t of v) {
            const id = slug(t.id)
            map.set(id, {
              id,
              title: str(t.title),
              group: str(t.group),
              detail: str(t.detail),
              url: local(t.url),
              images: (t.matrix || t.images || []).map(media),
              theme: t.theme,
              palette: t.palette?.filter((c) => /^#[a-f0-9]{6}$/i.test(c)),
              num: t.num,
            })
          }
          a.studies = [...map.values()]
          continue
        }
        if (k === 'specimens') {
          check(plain(v), 'Amostras inválidas')
          for (const [id, html] of Object.entries(v)) {
            check(
              a.components?.some((c) => c.id === id),
              'Componente ausente ' + id,
            )
            const content = str(html, 'exemplo', 500000),
              key = digest(content)
            write(join(dir, 'specimens', key + '.html'), content)
            ;(a.specimens ??= {})[id] = key
          }
          continue
        }
        check(
          ['directions', 'surfaces'].includes(k) && Array.isArray(v),
          'Campo desconhecido ' + k,
        )
        const map = new Map((a[k] || []).map((x) => [x.id, x]))
        for (const x of v) {
          const id = slug(x.id),
            title = str(x.title)
          if (k === 'directions') {
            check(plain(x.tokens) && plain(x.rounds), 'Informe tokens e rounds')
            for (const value of Object.values(x.tokens)) str(value)
            for (const [screen, round] of Object.entries(x.rounds)) {
              check(
                a.screens?.some((t) => t.id === screen) ||
                  s.product.sections.some((t) => t.id === screen),
                'Tela desconhecida ' + screen,
              )
              const r = s.rounds.find((t) => t.id === round)
              check(r, 'Rodada desconhecida ' + round)
              for (const other of map.values())
                if (other.id !== id && other.rounds[screen])
                  check(
                    s.rounds.find((t) => t.id === other.rounds[screen])
                      ?.section === r.section,
                    'Comparação exige a mesma seção',
                  )
            }
            map.set(id, {
              id,
              title,
              description: str(x.description),
              tokens: x.tokens,
              rounds: x.rounds,
            })
            a.stale = (a.stale || []).filter((t) => t !== id)
          } else {
            const images = (x.images || []).map((src) => {
              if (
                /^[a-f0-9]{64}$/.test(src) &&
                fs.existsSync(join(dir, 'evidence', src + '.png'))
              )
                return src
              const file = fs.realpathSync(str(src))
              check(
                /\.png$/i.test(file) && fs.statSync(file).size < 15000000,
                'Use PNG local até 15 MB',
              )
              const bytes = fs.readFileSync(file)
              check(
                bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a',
                'PNG inválido',
              )
              const key = digest(bytes),
                out = join(dir, 'evidence', key + '.png')
              if (!fs.existsSync(out)) write(out, bytes)
              return key
            })
            map.set(id, {
              id,
              title,
              group: str(x.group),
              source: str(x.source),
              detail: str(x.detail),
              evidence: str(x.evidence),
              screen: x.screen || '',
              images,
            })
          }
        }
        a[k] = [...map.values()]
      }
      return { fields: Object.keys(patch) }
    },
  )
  return counts(result)
}
