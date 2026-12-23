import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { check, now, plain, slug, str, update } from './project.mjs'

function link(value) {
  const raw = str(value, 'URL', 2048)
  const u = new URL(raw)
  check(
    /^https?:$/.test(u.protocol) && !u.username && !u.password,
    'Use HTTP(S) sem credenciais',
  )
  return u.href
}
function file(root, name) {
  check(
    !path.isAbsolute(name) &&
      !name.split(/[\\/]/).some((x) => x.startsWith('.')),
    'Use arquivo relativo sem pastas ocultas',
  )
  const base = fs.realpathSync(root)
  const f = fs.realpathSync(path.resolve(base, name))
  check(
    f.startsWith(base + path.sep) && fs.statSync(f).isFile(),
    'Fonte fora da raiz',
  )
  return f
}
function items(a, max, fn) {
  check(
    Array.isArray(a) && a.length > 0 && a.length <= max,
    'Lista vazia ou extensa demais',
  )
  return a.map((x) => {
    check(plain(x), 'Item inválido')
    return fn(x)
  })
}
export function remember(entry, input, base) {
  check(plain(input), 'Memória inválida')
  const { dir, root } = entry,
    id = slug(input.id),
    section = slug(input.section)
  const note = { id, section, title: str(input.title, 'título', 120) }
  for (const k of ['question', 'finding', 'open', 'next', 'limits'])
    note[k] = str(input[k], k, 900)
  note.sources = items(input.sources, 16, (s) => {
    const p = str(s.path, 'fonte', 1024)
    if (/^https?:/i.test(p))
      return { path: link(p), note: str(s.note, 'nota', 480) }
    check(root, 'Informe projeto com raiz para validar arquivos')
    file(root, p)
    return { path: p, note: str(s.note, 'nota', 480) }
  })
  const images = new Map()
  note.options = items(input.options, 12, (x) => {
    const option = {
      title: str(x.title, 'alternativa', 100),
      url: link(x.url),
      observe: str(x.observe, 'gesto', 450),
    }
    if (
      x.image &&
      /^[a-f0-9]{64}\.(jpg|png)$/.test(x.image) &&
      fs.existsSync(path.join(dir, 'evidence', x.image))
    ) {
      option.image = x.image
    } else if (x.image) {
      const f = file(base, str(x.image, 'imagem', 256))
      check(fs.statSync(f).size <= 4000000, 'Captura acima de 4 MB')
      const bytes = fs.readFileSync(f)
      const ext =
        bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
          ? 'png'
          : bytes.subarray(0, 3).toString('hex') === 'ffd8ff'
            ? 'jpg'
            : null
      check(ext, 'Use PNG ou JPEG')
      option.image =
        createHash('sha256').update(bytes).digest('hex') + '.' + ext
      images.set(option.image, bytes)
    }
    return option
  })
  const data = update(dir, 'investigation', note.title, (s) => {
    const notes = (s.investigations ??= [])
    const prior = notes.find((x) => x.id === id)
    check(
      (prior?.version ?? 0) === (input.version ?? 0),
      'Versão divergente. Leia adl resume --id ' + id,
    )
    check(!prior || prior.section === section, 'A seção da investigação mudou')
    for (const x of note.options)
      if (x.image && !images.has(x.image))
        check(
          prior?.options.some((y) => y.image === x.image),
          'Captura ausente na versão anterior',
        )
    for (const [name, bytes] of images) {
      const dest = path.join(dir, 'evidence', name)
      if (!fs.existsSync(dest)) {
        fs.mkdirSync(path.dirname(dest), { recursive: true })
        fs.writeFileSync(dest, bytes, { flag: 'wx' })
      }
    }
    const version = (prior?.version ?? 0) + 1
    notes.unshift({ ...note, version, date: now() })
    return { investigation: id, version, section }
  })
  return data.investigations[0]
}
export function investigations(d, o = {}) {
  const seen = new Set()
  const rows = (d.investigations || []).filter((x) => {
    if (
      (o.section && x.section !== o.section) ||
      (o.id && x.id !== o.id) ||
      (!o.all && seen.has(x.id))
    )
      return false
    seen.add(x.id)
    return true
  })
  if (o.id) {
    check(rows.length, 'Investigação desconhecida')
    const comments = d.comments.filter(
      (c) =>
        c.target?.kind === 'investigation' &&
        c.target.id === o.id &&
        (o.all || !c.closed),
    )
    return {
      ...rows[0],
      rounds: (d.rounds || [])
        .filter(
          (r) =>
            r.section === rows[0].section &&
            !d.library?.baseline?.retired?.includes(r.id),
        )
        .map(({ id, title, study, from, alsoFrom }) => ({
          id,
          title,
          study,
          from,
          alsoFrom,
        })),
      comments,
      ...(o.all ? { previous: rows.slice(1) } : {}),
    }
  }
  return rows.map(({ id, section, title, question, version, date }) => ({
    id,
    section,
    title,
    question,
    version,
    date,
  }))
}
