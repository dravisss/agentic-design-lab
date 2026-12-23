import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'

export const home = path.resolve(
  process.env.ADL_HOME || path.join(os.homedir(), '.agentic-design-lab'),
)
const file = path.join(home, 'manager.json')
const hex = (size) => randomBytes(size).toString('hex')
const idPattern = /^[a-z][a-z0-9-]{0,38}$/

function readJSON(filename, fallback) {
  try {
    const stat = fs.lstatSync(filename)
    if (
      !stat.isFile() ||
      (filename === file &&
        process.platform !== 'win32' &&
        (stat.uid !== process.getuid() || stat.mode & 0o077))
    )
      throw Error(
        'Registro local inseguro. Confira proprietário e permissões de ' +
          filename,
      )
    return JSON.parse(fs.readFileSync(filename, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return fallback
    throw error
  }
}

export function registeredProjects() {
  const list = readJSON(path.join(home, 'metanoia.json'), [])
  if (
    !Array.isArray(list) ||
    list.some(
      (item) =>
        !idPattern.test(item?.id) || !path.isAbsolute(item.folder || ''),
    ) ||
    new Set(list.map((item) => item.id)).size !== list.length
  )
    throw Error('Confira os IDs e as pastas em metanoia.json.')
  return list
}

function validPort(n) {
  return Number.isInteger(n) && n >= 1024 && n <= 65535
}

export function readManager() {
  const cfg = readJSON(file, undefined)
  if (cfg === undefined) return null
  const keys = new Set()
  if (
    !validPort(cfg?.port) ||
    !/^[a-f0-9]{64}$/.test(cfg?.token) ||
    !cfg.projects ||
    typeof cfg.projects !== 'object' ||
    Array.isArray(cfg.projects)
  )
    throw Error(
      'Registro do Manager inválido. Recupere manager.json antes de iniciar.',
    )
  for (const [id, entry] of Object.entries(cfg.projects)) {
    if (
      !idPattern.test(id) ||
      !/^[a-f0-9]{16}$/.test(entry?.key) ||
      keys.has(entry.key) ||
      !Array.isArray(entry.folders) ||
      entry.folders.some((x) => typeof x !== 'string' || !path.isAbsolute(x))
    )
      throw Error('Vínculo inválido ou duplicado em manager.json.')
    keys.add(entry.key)
  }
  return cfg
}

function choosePort(projects) {
  // Do not take a stopped project's reserved shell, review or API port.
  const taken = new Set(projects.flatMap((p) => [p.port, p.port + 1, p.api]))
  if (process.env.ADL_MANAGER_PORT) {
    const n = Number(process.env.ADL_MANAGER_PORT)
    if (!validPort(n) || taken.has(n))
      throw Error('ADL_MANAGER_PORT inválida ou reservada por um projeto.')
    return n
  }
  const n = Number(
    execFileSync(
      'python3',
      [
        '-c',
        `
import socket, random, sys
reserved = set(map(int,sys.argv[1:]))
for port in random.sample(range(21000,41000),128):
    if port in reserved: continue
    try:
        with socket.socket() as s, socket.socket(socket.AF_INET6) as v:
            s.bind(('127.0.0.1',port))
            v.bind(('::1',port))
            print(port)
            break
    except OSError: pass
`,
        ...[...taken].filter(validPort).map(String),
      ],
      { encoding: 'utf8' },
    ),
  )
  if (!validPort(n))
    throw Error('Sem porta livre para o Manager em 127.0.0.1 e ::1.')
  return n
}

// Each update is brief and synchronous. Readers see either complete snapshot.
function update(change) {
  fs.mkdirSync(home, { recursive: true, mode: 0o700 })
  const lock = file + '.lock',
    tmp = file + '.' + hex(8)
  fs.writeFileSync(tmp, String(process.pid), { flag: 'wx', mode: 0o600 })
  let held = false
  try {
    const until = Date.now() + 5000
    for (;;) {
      try {
        fs.linkSync(tmp, lock)
        held = true
        break
      } catch (e) {
        if (e.code !== 'EEXIST') throw e
        if (Date.now() >= until)
          throw Error(
            'Registro ocupado. Verifique o processo indicado em ' +
              lock +
              ' antes de liberar a trava.',
          )
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20)
      }
    }
    fs.unlinkSync(tmp)
    const list = registeredProjects()
    const previous = readManager()
    if (
      previous &&
      Object.keys(previous.projects).length &&
      !fs.existsSync(path.join(home, 'metanoia.json'))
    )
      throw Error(
        'Cadastro metanoia.json ausente. Recupere o registro antes de iniciar o Manager.',
      )
    const cfg = previous ?? {
      port: choosePort(list),
      token: hex(32),
      projects: {},
    }
    const before = JSON.stringify(previous)
    for (const { id } of list) {
      if (!Object.hasOwn(cfg.projects, id))
        cfg.projects[id] = { key: hex(8), folders: [] }
    }
    for (const id of Object.keys(cfg.projects))
      if (!list.some((item) => item.id === id)) delete cfg.projects[id]
    change?.(cfg, list)
    if (JSON.stringify(cfg) !== before) {
      fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2) + '\n', {
        mode: 0o600,
        flag: 'wx',
        flush: true,
      })
      fs.renameSync(tmp, file)
    }
    return cfg
  } finally {
    if (held) fs.unlinkSync(lock)
    fs.rmSync(tmp, { force: true })
  }
}

export function ensureManager() {
  return update()
}

export function originFor(cfg, id, review = false) {
  if (!cfg || !Object.hasOwn(cfg.projects, id)) return null
  return (
    'http://adl-' +
    cfg.projects[id].key +
    (review ? '-rev' : '') +
    '.localhost:' +
    cfg.port
  )
}

export function stableOrigin(id, review = false) {
  let cfg = readManager()
  if (!cfg) return null
  if (!Object.hasOwn(cfg.projects, id)) cfg = ensureManager()
  return originFor(cfg, id, review)
}

function directory(input) {
  if (!input) throw Error('Informe uma pasta existente.')
  if (!fs.existsSync(input))
    throw Error('Projeto ou pasta ausente. Confira adl manager status.')
  const folder = fs.realpathSync(input)
  if (!fs.statSync(folder).isDirectory())
    throw Error('Informe uma pasta do projeto.')
  return folder
}

export function bindFolder(id, input, remove = false) {
  const folder =
    remove && !fs.existsSync(input) ? path.resolve(input) : directory(input)
  const cfg = update((cfg, list) => {
    const project = list.find((p) => p.id === id)
    if (!project)
      throw Error('Projeto desconhecido. Consulte adl projeto status.')
    const entry = cfg.projects[id]
    if (remove) {
      if (folder === project.folder)
        throw Error('A pasta original do projeto não pode ser desvinculada.')
      if (!entry.folders.includes(folder))
        throw Error('Pasta sem vínculo com esse projeto.')
      entry.folders = entry.folders.filter((x) => x !== folder)
    } else if (folder !== project.folder && !entry.folders.includes(folder))
      entry.folders.push(folder)
  })
  return { id, pasta: folder, vinculada: !remove, origem: originFor(cfg, id) }
}

// Discovery is read-only even when two projects share a checkout.
export function candidates(input) {
  const list = registeredProjects(),
    cfg = readManager()
  const exact = list.find((p) => p.id === input)
  if (exact) return [exact]
  const dir = directory(input)
  return list.filter((p) =>
    [p.folder, ...(cfg?.projects[p.id]?.folders ?? [])].some((folder) => {
      const rel = path.relative(folder, dir)
      return (
        !path.isAbsolute(rel) &&
        rel !== '..' &&
        !rel.startsWith('..' + path.sep)
      )
    }),
  )
}
