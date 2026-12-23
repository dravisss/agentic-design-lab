import { distributable } from './distribution.mjs'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import Zip from 'jszip'
import { metanoiaRuntime } from '../lib/metanoia-runtime.mjs'
const out = path.resolve(process.argv[2] || 'work/releases'),
  pkg = JSON.parse(fs.readFileSync('package.json')),
  name = pkg.name + '-' + pkg.version
const fork = metanoiaRuntime()
const web = path.join(fork, 'web-react')
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
fs.mkdirSync(out, { recursive: true })
execFileSync(process.execPath, ['scripts/build.mjs'], { stdio: 'inherit' })
const zip = new Zip()
const files = [
  'README.md',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'app',
  'scripts',
  'tests',
  'Instalar.command',
  'Desinstalar.command',
  'site',
  ...pkg.files,
]
function add(p, destination = p) {
  if (destination.startsWith('runtime/') && destination.endsWith('.test.js'))
    return
  if (
    [
      'docs/planejamento',
      'app/metanoia/generate.cjs',
      'scripts/install.mjs',
    ].includes(destination)
  )
    return
  const s = fs.lstatSync(p)
  if (s.isDirectory()) {
    for (let n of fs.readdirSync(p))
      if (!n.startsWith('.')) add(path.join(p, n), path.join(destination, n))
    return
  }
  if (!s.isFile() || s.isSymbolicLink()) throw Error('Confira ' + p)
  const data = distributable(destination, fs.readFileSync(p))
  zip.file(name + '/' + destination.split(path.sep).join('/'), data, {
    unixPermissions: s.mode,
  })
}
const editor = fs.mkdtempSync(path.join(os.tmpdir(), 'adl-release-editor-'))
try {
  if (process.env.ADL_RELEASE_EDITOR)
    fs.cpSync(process.env.ADL_RELEASE_EDITOR, editor, { recursive: true })
  else if (
    fs.existsSync(path.join(web, 'dist/lab-editor.html')) &&
    !fs.existsSync(path.join(web, 'package.json'))
  )
    fs.cpSync(path.join(web, 'dist'), editor, { recursive: true })
  else
    execFileSync(
      npm,
      ['run', 'lab:build', '--', '--outDir', editor, '--logLevel', 'warn'],
      { cwd: web, stdio: 'inherit' },
    )
  if (!fs.existsSync(path.join(editor, 'lab-editor.html')))
    throw Error('Compilação do editor incompleta.')
  for (const file of new Set(files)) add(file)
  const runtime = 'runtime/metanoiadocs-lab'
  for (const file of [
    'LICENSE',
    'NOTICE',
    'web-react/vendor/blocksuite/SOURCE',
    'server/package.json',
    'server/package-lock.json',
    'server/src',
  ])
    add(path.join(fork, file), path.join(runtime, file))
  add(editor, path.join(runtime, 'web-react/dist'))
  const credits = path.join(web, 'third-party-notices.txt')
  if (fs.existsSync(credits))
    add(credits, runtime + '/web-react/third-party-notices.txt')
  else {
    const notices = [
      'Editor · avisos encontrados nas dependências de produção e suas dependências transitivas.',
    ]
    const lock = JSON.parse(
      fs.readFileSync(path.join(web, 'package-lock.json')),
    )
    for (const [folder, item] of Object.entries(lock.packages)) {
      if (!folder || item.dev || !fs.existsSync(path.join(web, folder)))
        continue
      const files = fs
        .readdirSync(path.join(web, folder))
        .filter((f) =>
          /^(licen[cs]e|copying|notice)(\.(md|txt|html))?$/i.test(f),
        )
      if (!files.length) continue
      notices.push('\n' + folder + ' ' + item.version)
      for (const f of files) {
        const file = path.join(web, folder, f)
        if (fs.lstatSync(file).isFile())
          notices.push(fs.readFileSync(file, 'utf8'))
      }
    }
    const nameInKit = runtime + '/web-react/third-party-notices.txt'
    zip.file(
      name + '/' + nameInKit,
      distributable(nameInKit, Buffer.from(notices.join('\n'))),
    )
  }
  for (const f of [
    'Instalar.command',
    'Desinstalar.command',
    'lib/delegation-client.mjs',
    'lib/manager-server.mjs',
    'instalar.sh',
    'docs/instalar.md',
    'docs/instalar-mac.md',
    'site/index.html',
    'runtime/metanoiadocs-lab/server/src/lab-delegation.js',
    'runtime/metanoiadocs-lab/web-react/dist/lab-editor.html',
  ]) {
    if (!zip.file(name + '/' + f))
      throw Error('Arquivo ausente no candidato: ' + f)
  }
  const content = await zip.generateAsync({
    type: 'nodebuffer',
    platform: 'UNIX',
    compression: 'DEFLATE',
    compressionOptions: { level: 4 },
  })
  fs.writeFileSync(path.join(out, name + '.zip'), content)
} finally {
  fs.rmSync(editor, { recursive: true, force: true })
}
console.log(out)
