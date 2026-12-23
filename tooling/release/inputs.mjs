import fs from 'node:fs'
import path from 'node:path'
import {buildSync} from 'esbuild'
import {execFileSync} from 'node:child_process'

const words = value => value.trim().split(/\s+/)
function tracked(root, directory) {
  return execFileSync('git', ['ls-files', '-z', '--', directory], {cwd: root, encoding: 'utf8'})
    .split('\0').filter(Boolean)
}

export function inputs(root, fork, generated, dev) {
  const manifest = 'tooling/release/inventory.txt'
  if (!dev) return fs.readFileSync(manifest, 'utf8').trim().split('\n')
  const files = new Set(words(`
    AGENTS.md CLAUDE.md DESIGN.md Desinstalar.command GEMINI.md Instalar.command LICENSE NOTICE.md
    README.md adl.mjs instalar.sh package-lock.json package.json tsconfig.json
    runtime/metanoia.py runtime/metanoia-seed.mjs tooling/build.mjs
    tooling/release/audit.py tooling/release/build.mjs tooling/release/inputs.mjs tooling/release/example.py
    tooling/release/main.gitignore tooling/release/publish.py tooling/release/inventory.txt
  `))
  // Only committed files from the public capabilities enter the kit.
  const trees = {
    agentes: 'agentes', bin: 'bin', lib: 'lib', skills: 'skills', templates: 'templates',
    tests: 'tests', 'exemplos/studio-flora': 'exemplos/studio-flora',
    'apps/lab-classico': 'app', 'apps/site': 'site',
  }
  for (const [source, destination] of Object.entries(trees))
    for (const file of tracked(root, source)) files.add(destination + '/' + file.slice(source.length + 1))

  // Only the assets loaded by the shared shell and its named runtime modules are public.
  const html = fs.readFileSync('apps/lab/index.html', 'utf8')
  const shell = new Set(words('index.html favicon.svg trajeto.svg edition-assets.cjs edition.json server.cjs bridge.cjs wiki-help.cjs story-status.cjs'))
  for (const match of html.matchAll(/(?:src|href)="\/?([\w.-]+)"/g))
    if (!['workspace-storage.js','story-status.js'].includes(match[1])) shell.add(match[1])
  const modules = [...html.matchAll(/<script\b[^>]*>/gi)]
    .map(([tag]) => /\btype="module"/.test(tag) && tag.match(/\bsrc="\/?([\w./-]+)"/)?.[1])
    .filter(Boolean)
  if (modules.length) {
    const graph = buildSync({
      entryPoints: modules.map(file => 'apps/lab/' + file),
      bundle: true, write: false, metafile: true, outdir: 'dist',
    }).metafile
    for (const input of Object.keys(graph.inputs)) {
      if (!input.startsWith('apps/lab/')) throw Error('Import fora da interface: ' + input)
      shell.add(input.slice('apps/lab/'.length))
    }
  }
  const shellFiles = new Set(tracked(root, 'apps/lab'))
  for (const file of shell) {
    if (!shellFiles.has('apps/lab/' + file)) throw Error('Ativo da interface fora das fontes versionadas: ' + file)
    files.add('app/metanoia/' + file)
  }

  // These two directories also contain private project material and maintenance tools.
  const docs = words('comecar-adl.md comparacao.png delegacao.md equipe.md sync.md harnesses.md instalacao.md instalar-mac.md instalar.md library.md loop.md manager.md mcp-bootstrap.md metanoia-compartilhado.md objetos.md portfolio.png protocol.md protocolo-agentes.md recuperacao.md release-adl.md wiki.md workflow.md')
  for (const file of docs) files.add('docs/' + file)
  const scripts = words('build.mjs check-collaboration.mjs check-embedded-map.mjs check-mcp-bootstrap.mjs check-objects.mjs check-port-reuse.mjs check-recovery.mjs check-release.mjs delegation-check.mjs demo.mjs distribution.mjs manager-check.mjs metanoia-check.mjs metanoia-seed.mjs metanoia-wiki-check.mjs metanoia.py rc-portabilidade.mjs release.mjs zip.cjs')
  for (const file of scripts) files.add('scripts/' + file)

  const prefix = 'runtime/metanoiadocs-lab/'
  for (const file of words('LICENSE NOTICE server/package.json server/package-lock.json web-react/vendor/blocksuite/SOURCE web-react/third-party-notices.txt'))
    files.add(prefix + file)
  for (const file of tracked(fork, 'server/src')) {
    if (file.endsWith('.test.js')) continue
    if (!/\.(?:m?js|json)$/.test(file)) throw Error('Classifique o arquivo do runtime: ' + file)
    files.add(prefix + file)
  }
  for (const file of fs.readdirSync(generated, {recursive: true})) {
    if (fs.lstatSync(path.join(generated, file)).isFile()) files.add('dist/' + file)
  }
  return [...files].sort()
}
