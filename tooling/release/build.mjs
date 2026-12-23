import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import Zip from 'jszip'
import { distributable } from '../../scripts/distribution.mjs'
import { metanoiaRuntime } from '../../lib/metanoia-runtime.mjs'

import { inputs } from './inputs.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const out = path.resolve(process.argv[2] || path.join(root, 'work/releases'))
process.chdir(root)
const read = file => fs.readFileSync(file)
const json = file => JSON.parse(read(file))
const hash = data => createHash('sha256').update(data).digest('hex')
const run = (command, args, cwd = root) => execFileSync(command, args, { cwd, stdio: 'inherit' })
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
const pkg = json('package.json')
const name = pkg.name + '-' + pkg.version
const sourceRecipe = 'tooling/release/private.json'
const dev = fs.existsSync('apps/lab')
const draft = process.argv.includes('--draft')
const policy = dev ? json(sourceRecipe) : {}
const fork = metanoiaRuntime()
const web = path.join(fork, 'web-react')
const prefix = 'runtime/metanoiadocs-lab/'
const portable = 'tooling/release/portable'
const pilot = 'server/src/lab-pilot-edition.js'
const editionFiles = ['edition.json', 'edition-assets.cjs', 'edition-data.js']
const provenance = {
  version: pkg.version,
  runtimeTree: null,
  source: null,
  previousZipSha256: policy.previousZipSha256 || null,
  baselineZipSha256: policy.baselineZipSha256 || null,
  files: {},
}
if (dev) {
  provenance.source = git(root, 'rev-parse', 'HEAD')
  provenance.sourceModified = Boolean(git(root, 'status', '--porcelain'))
  if (provenance.sourceModified && !draft) throw Error('Commit necessário para a distribuição final. Use --draft para ensaio.')
  provenance.runtimeTree = git(root, 'rev-parse', 'HEAD:runtime/metanoiadocs-lab')
}
if (fs.realpathSync(fork) !== fs.realpathSync(path.join(root, prefix))) {
  throw Error('A distribuição usa o runtime do próprio kit. Remova METANOIA_DIR para empacotar.')
}

function editorNotices() {
  const supplied = path.join(web, 'third-party-notices.txt')
  if (fs.existsSync(supplied)) return read(supplied)
  const notices = ['Editor · avisos encontrados nas dependências de produção e suas dependências transitivas.']
  for (const [folder, item] of Object.entries(json(path.join(web, 'package-lock.json')).packages)) {
    const directory = path.join(web, folder)
    if (!folder || item.dev || !fs.existsSync(directory)) continue
    const files = fs.readdirSync(directory).sort().filter(file =>
      /^(licen[cs]e|copying|notice)(\.(md|txt|html))?$/i.test(file))
    if (files.length) notices.push('\n' + folder + ' ' + item.version)
    for (const file of files) {
      const source = path.join(directory, file)
      if (fs.lstatSync(source).isFile()) notices.push(read(source).toString('utf8'))
    }
  }
  return Buffer.from(notices.join('\n'))
}

function inputFor(destination) {
  if (dev && destination === 'README.md') return 'USAR.md'
  if (dev && destination === prefix + pilot) return path.join(portable, 'lab-pilot-edition.js')
  if (dev && editionFiles.some(file => destination === 'app/metanoia/' + file))
    return path.join(portable, path.basename(destination))
  if (dev && destination.startsWith('app/metanoia/')) return destination.replace('app/metanoia/', 'apps/lab/')
  if (dev && destination.startsWith('app/')) return destination.replace('app/', 'apps/lab-classico/')
  if (dev && destination.startsWith('site/')) return 'apps/' + destination
  if (destination.startsWith('dist/')) return path.join(generated, destination.slice(5))
  if (destination.startsWith(prefix)) return path.join(fork, destination.slice(prefix.length))
  return destination
}

const zip = new Zip()
function add(destination, bytes, mode) {
  if (Object.hasOwn(provenance.files, destination)) throw Error('Entrada duplicada: ' + destination)
  distributable(destination, bytes, policy.blockedTokens)
  const permissions = mode & 0o777
  zip.file(name + '/' + destination, bytes, {
    createFolders: false,
    date: new Date('2000-01-01T00:00:00Z'),
    unixPermissions: 0o100000 | permissions,
  })
  provenance.files[destination] = { sha256: hash(bytes), mode: permissions & 0o777 }
}

const editor = fs.mkdtempSync(path.join(os.tmpdir(), 'adl-release-editor-'))
const generated = fs.mkdtempSync(path.join(os.tmpdir(), 'adl-release-classic-'))
try {
  process.env.ADL_BUILD_OUT = generated
  run(process.execPath, ['scripts/build.mjs'])
  run('python3', ['tooling/release/example.py'])
  if (process.env.ADL_RELEASE_EDITOR) {
    if (dev && !draft) throw Error('Um editor fornecido externamente exige --draft.')
    fs.cpSync(process.env.ADL_RELEASE_EDITOR, editor, { recursive: true })
    provenance.editorInput = 'supplied'
  } else if (!fs.existsSync(path.join(web, 'package.json'))) {
    fs.cpSync(path.join(web, 'dist'), editor, { recursive: true })
    provenance.editorInput = 'installed'
  } else {
    process.env.SOURCE_DATE_EPOCH = String(policy.sourceDateEpoch || 946684800)
    run('npm', ['run', 'lab:build', '--', '--outDir', editor, '--logLevel', 'warn'], web)
    provenance.editorInput = 'compiled'
  }
  const inventory = inputs(root, fork, generated, dev)
  for (const destination of inventory) {
    if (destination === 'tooling/release/inventory.txt') {
      add(destination, Buffer.from(inventory.join('\n') + '\n'), 0o644)
      continue
    }
    if (dev && /^lib\/[^/]+\.(?:mjs|d\.mts)$/.test(destination) && fs.lstatSync(destination).isSymbolicLink()) {
      const target = fs.readlinkSync(destination).replace(/^\.\//, '')
      if (!/^(?:classico|manager|mcp|projetos|objetos|wiki)\/[\w.-]+$/.test(target) ||
          !inventory.includes('lib/' + target)) throw Error('Confira o alias: ' + destination)
      add(destination, Buffer.from("export * from './" + target.replace(/\.d\.mts$/, '.mjs') + "'\n"), 0o644)
      continue
    }
    if (destination === prefix + 'web-react/third-party-notices.txt') {
      add(destination, editorNotices(), 0o664)
      continue
    }
    const input = inputFor(destination)
    if (fs.lstatSync(input).isSymbolicLink() || destination.split('/').some(part => part.startsWith('.')))
      throw Error('Classifique o link ou arquivo oculto: ' + destination)
    const source = fs.realpathSync(input)
    if (![root, fork, generated].some(dir => source.startsWith(fs.realpathSync(dir) + path.sep)))
      throw Error('Entrada fora das fontes selecionadas: ' + destination)
    add(destination, read(source), fs.statSync(source).mode)
  }
  if (!fs.existsSync(path.join(editor, 'lab-editor.html'))) throw Error('Editor incompleto')
  for (const entry of fs.readdirSync(editor, {recursive: true}).sort()) {
    const file = path.join(editor, entry)
    const stat = fs.lstatSync(file)
    if (stat.isDirectory()) continue
    if (!stat.isFile() || !/^(lab-editor\.html|version\.json|editor-assets\/[\w.-]+\.(?:js|css|ttf|woff2?|wasm|svg|png|json))$/.test(entry))
      throw Error('Confira a saída do editor: ' + entry)
    add(prefix + 'web-react/dist/' + entry, read(file), stat.mode)
  }
  const bytes = await zip.generateAsync({
    type: 'nodebuffer', platform: 'UNIX', compression: 'DEFLATE', compressionOptions: { level: 4 },
  })
  const digest = hash(bytes)
  fs.mkdirSync(out, {recursive: true})
  const filename = name + '.zip'
  // Publish the compiled bytes and their receipt together under a filesystem lock.
  const tmp = fs.mkdtempSync(path.join(out, '.adl-candidate-'))
  try {
    for (const [file, value] of [
      [filename, bytes],
      [name + '.provenance.json', JSON.stringify({...provenance, zipSha256: digest}, null, 2) + '\n'],
      ['SHA256SUMS', digest + '  ' + filename + '\n'],
    ]) {
      fs.writeFileSync(path.join(tmp, file), value)
    }
    run('python3', ['tooling/release/publish.py', tmp, out])
  } finally {
    fs.rmSync(tmp, {recursive: true, force: true})
  }
  console.log(filename, digest, Object.keys(provenance.files).length + ' arquivos')
} finally {
  fs.rmSync(generated, {recursive: true, force: true})
  fs.rmSync(editor, {recursive: true, force: true})
}
