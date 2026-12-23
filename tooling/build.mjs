import { build } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
// O kit da série 0.1 instala as fontes clássicas em app/.
const classic = fs.existsSync('apps/lab-classico/main.tsx') ? 'apps/lab-classico' : 'app'
const out = process.env.ADL_BUILD_OUT || 'dist',
  copy = (a, b) => fs.cpSync(a, b, { recursive: true })
fs.mkdirSync(out + '/web', { recursive: true })
for (const [entry, target, platform] of [
  [classic + '/main.tsx', 'web/app.js', 'browser'],
  [classic + '/bridge.js', 'bridge.js', 'browser'],
  ['scripts/zip.cjs', 'zip.cjs', 'node'],
]) {
  await build({
    absWorkingDir: process.cwd(),
    entryPoints: [entry],
    bundle: true,
    minify: true,
    outfile: out + '/' + target,
    legalComments: 'inline',
    platform,
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
  })
}
for (const f of ['index.html', 'app.css']) copy(classic + '/' + f, out + '/web/' + f)
fs.writeFileSync(
  out + '/web/app.css',
  [
    'app',
    'portfolio',
    'sections',
    'rounds',
    'archive',
    'library',
    'continuity',
    'investigations',
    'desk',
  ]
    .map((n) => fs.readFileSync(classic + '/' + n + '.css', 'utf8'))
    .join('\n'),
)
for (const n of ['dm-sans', 'newsreader'])
  copy(
    'node_modules/@fontsource-variable/' +
      n +
      '/files/' +
      n +
      '-latin-wght-normal.woff2',
    out + '/web/' + n + '.woff2',
  )
copy('node_modules/@fontsource-variable/newsreader/files/newsreader-latin-wght-italic.woff2',
  out + '/web/italic.woff2')
for (const f of [
  'bin/esbuild',
  'lib/main.js',
  'esbuild.wasm',
  'wasm_exec.js',
  'wasm_exec_node.js',
  'package.json',
  'LICENSE.md',
])
  copy('node_modules/esbuild-wasm/' + f, out + '/compiler/' + f)
for (const n of ['react', 'react-dom', 'scheduler']) {
  let source = 'node_modules/' + n
  for (const f of [
    'package.json',
    'index.js',
    'LICENSE',
    ...(n === 'react'
      ? ['jsx-runtime.js']
      : n === 'react-dom'
        ? ['client.js']
        : []),
    ...fs
      .readdirSync(source + '/cjs')
      .filter((f) =>
        [
          n + '.production.js',
          'react-jsx-runtime.production.js',
          'react-dom-client.production.js',
        ].includes(f),
      )
      .map((f) => 'cjs/' + f),
  ])
    copy(source + '/' + f, out + '/vendor/' + n + '/' + f)
}
const packages = Object.keys(
  JSON.parse(fs.readFileSync('package-lock.json')).packages,
)
for (const pkg of packages.filter(
  (s) =>
    s &&
    !/node_modules\/(@esbuild|@types|@typescript|typescript|prettier|playwright|esbuild$)/.test(
      s,
    ) &&
    fs.existsSync(s),
)) {
  const file = fs
    .readdirSync(pkg)
    .find((f) => /^(license|licence|copying)(\..*)?$/i.test(f))
  if (file)
    copy(
      pkg + '/' + file,
      out + '/licenses/' + pkg.slice(13).replaceAll('/', '-') + '.txt',
    )
}
