import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { check, join, json, plain, slug, state, write } from './project.mjs'

export const home = path.resolve(
  process.env.ADL_HOME || join(os.homedir(), '.agentic-design-lab'),
)
const index = join(home, 'projects.json')

function directory(name) {
  const dir = fs.realpathSync(name)
  check(fs.statSync(dir).isDirectory(), 'Pasta esperada: ' + name)
  return dir
}

function inside(base, target) {
  const rel = path.relative(base, target)
  return (
    rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel)
  )
}

export function list() {
  if (!fs.existsSync(index)) return []
  const entries = json(index)
  check(Array.isArray(entries), 'Índice de projetos inválido.')
  const ids = new Set()
  for (const item of entries) {
    check(
      plain(item) &&
        !ids.has(slug(item.id)) &&
        path.isAbsolute(item.root) &&
        path.isAbsolute(item.dir),
      'Registro de projeto inválido.',
    )
    ids.add(item.id)
  }
  return entries
}

function change(fn) {
  fs.mkdirSync(home, { recursive: true, mode: 0o700 })
  const lock = index + '.lock'
  try {
    fs.mkdirSync(lock)
  } catch (e) {
    if (e.code === 'EEXIST') throw Error('Índice ocupado. Tente novamente.')
    throw e
  }
  try {
    const entries = list()
    const result = fn(entries)
    write(index, entries)
    return result
  } finally {
    fs.rmdirSync(lock)
  }
}

function suggestId(root, entries) {
  let base = path
    .basename(root)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 54)
    .replace(/^-|-$/g, '')
  if (!base || ['prototype', 'constructor'].includes(base)) base = 'projeto'
  let id = base
  for (let i = 2; entries.some((p) => p.id === id); i++) id = base + '-' + i
  return slug(id)
}

export function register(root, dir, id) {
  root = directory(root)
  dir = directory(dir)
  if (id !== undefined) slug(id)
  const d = state(dir)
  check(
    plain(d.product) && Array.isArray(d.rounds),
    'Lab sem produto ou rodadas válidas.',
  )
  return change((entries) => {
    const match = entries.find(
      (p) => p.root === root || p.dir === dir || p.id === id,
    )
    if (match) {
      check(
        match.root === root &&
          match.dir === dir &&
          (id === undefined || match.id === id),
        'ID ou pasta já cadastrada em ' +
          match.id +
          '. Confira adl project list.',
      )
      return match
    }
    const entry = { id: id ?? suggestId(root, entries), root, dir }
    entries.push(entry)
    return entry
  })
}

export function unregister(id) {
  slug(id)
  return change((entries) => {
    const i = entries.findIndex((p) => p.id === id)
    check(i >= 0, 'Projeto não cadastrado: ' + id)
    return entries.splice(i, 1)[0]
  })
}

export function resolveProject(id, cwd = process.cwd()) {
  const entries = list()
  if (id !== undefined && id !== null) {
    slug(id)
    const p = entries.find((p) => p.id === id)
    check(p, 'Projeto não cadastrado: ' + id)
    return p
  }
  const dir = directory(cwd)
  let match,
    length = -1
  for (const p of entries) {
    for (const base of [p.root, p.dir]) {
      if (inside(base, dir) && base.length > length) {
        length = base.length
        match = p
      }
    }
  }
  check(
    match,
    'Pasta sem projeto cadastrado. Informe o ID ou use adl project add.',
  )
  return match
}

// Resolve ancestrais existentes antes de criar pastas, inclusive aliases como /tmp no macOS.
function prospective(name) {
  const abs = path.resolve(name)
  if (fs.lstatSync(abs, { throwIfNoEntry: false })) return fs.realpathSync(abs)
  return join(prospective(path.dirname(abs)), path.basename(abs))
}

function validate(dir) {
  const d = state(dir)
  check(
    plain(d.product) &&
      Array.isArray(d.product.sections) &&
      Array.isArray(d.comments) &&
      Array.isArray(d.rounds) &&
      Array.isArray(d.history) &&
      plain(d.choices),
    'Estado de origem incompleto.',
  )
  const sections = new Set(d.product.sections.map((s) => slug(s.id)))
  const rounds = new Map(d.rounds.map((r) => [slug(r.id), r.section]))
  check(rounds.size === d.rounds.length, 'IDs de rodada repetidos.')
  for (const r of d.rounds) {
    const base = join(dir, 'rounds', r.id)
    const record = json(join(base, 'round.json'))
    check(
      sections.has(r.section) &&
        record.id === r.id &&
        record.section === r.section &&
        (!r.from || rounds.get(r.from) === r.section),
      'Rodada inconsistente: ' + r.id,
    )
    check(
      plain(json(join(base, 'product.json'))) &&
        fs.statSync(join(base, 'index.html')).isFile() &&
        fs
          .statSync(
            join(base, 'src', r.kind === 'html' ? 'index.html' : 'main.tsx'),
          )
          .isFile(),
      'Rodada incompleta: ' + r.id,
    )
  }
  for (const [section, round] of Object.entries(d.choices))
    check(rounds.get(round) === section, 'Escolha sem rodada correspondente.')
  for (const c of d.comments) {
    check(
      (c.target && typeof c.target.id === 'string' && c.section === 'design') ||
        (rounds.has(c.round) && rounds.get(c.round) === c.section),
      'Comentário sem rodada correspondente.',
    )
    if (c.shot)
      check(
        fs.statSync(join(dir, 'captures', slug(c.id) + '.jpg')).isFile(),
        'Captura ausente.',
      )
  }
}

export function migrate(source, dest) {
  const src = directory(source)
  check(
    !fs.lstatSync(dest, { throwIfNoEntry: false }),
    'O destino da migração já existe.',
  )
  const dst = prospective(dest)
  check(!inside(src, dst), 'Escolha um destino fora da origem.')
  const stable = () => !fs.existsSync(join(src, '.writing'))
  check(stable(), 'Gravação em andamento na origem.')
  fs.mkdirSync(path.dirname(dst), { recursive: true })
  fs.mkdirSync(dst, { mode: 0o700 })
  try {
    fs.writeFileSync(join(dst, '.gitignore'), '*\n', { flag: 'wx' })
    for (const name of [
      'state.json',
      'product',
      'src',
      'rounds',
      'captures',
      'library-history',
      'specimens',
      'evidence',
      'skills-local',
    ]) {
      const origin = join(src, name)
      const attr = fs.lstatSync(origin, { throwIfNoEntry: false })
      if (
        !attr &&
        [
          'rounds',
          'captures',
          'library-history',
          'specimens',
          'evidence',
          'skills-local',
        ].includes(name)
      )
        continue
      check(
        name === 'state.json' ? attr?.isFile() : attr?.isDirectory(),
        'Origem ausente ou inválida: ' + name,
      )
      fs.cpSync(origin, join(dst, name), {
        recursive: true,
        force: false,
        errorOnExist: true,
        filter: (f) => {
          const st = fs.lstatSync(f)
          check(
            st.isFile() || st.isDirectory(),
            'Arquivo não portátil: ' + path.relative(src, f),
          )
          return true
        },
      })
    }
    validate(dst)
    check(
      stable() &&
        fs
          .readFileSync(join(src, 'state.json'))
          .equals(fs.readFileSync(join(dst, 'state.json'))),
      'Origem alterada durante a cópia. Repita a migração.',
    )
    return dst
  } catch (err) {
    fs.rmSync(dst, { recursive: true, force: true })
    throw err
  }
}
