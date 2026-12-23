import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import Zip from '../dist/zip.cjs'
import { feedback } from '../lib/server.mjs'
const exec = (command, args, input) =>
  execFileSync(process.execPath, [command, ...args], {
    encoding: 'utf8',
    input,
    stdio: ['pipe', 'pipe', 'pipe'],
  })
test('Adoção, edição incremental, memória e pacote HTML portátil', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'adl-project '))
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }))
  const root = path.join(tmp, 'site'),
    dir = path.join(tmp, 'lab externo'),
    file = (name, text) => {
      const f = path.join(root, name)
      fs.mkdirSync(path.dirname(f), { recursive: true })
      fs.writeFileSync(f, text)
    }
  file('AGENTS.md', 'Instruções locais.')
  file('index.html', '<button data-node="open">Abrir</button>')
  file('ficha.html', 'Ficha')
  file('docs/pesquisa.md', 'Documentação')
  file('node_modules/demo/index.html', 'ignorar')
  file('.env', 'NUNCA COPIAR')
  file('private/secrets.md', 'NUNCA COPIAR')
  file('theme.css', 'main {}')
  const before = fs.readdirSync(root, { recursive: true })
  const kit = 'bin/adl.mjs'
  const init = ['init', root, '--portable', '--store', dir]
  exec(kit, init)
  assert.throws(() => exec(kit, init))
  const cli = (args, input) =>
    JSON.parse(exec(path.join(dir, 'adl.mjs'), args, input))
  const context = () => cli(['context']),
    document = (p) => cli(['document', '-', 'Resumo'], JSON.stringify(p))
  const inv = context().inventory
  assert.deepEqual(inv.screens.sort(), ['ficha.html', 'index.html'])
  assert.deepEqual(inv.docs, ['docs/pesquisa.md'])
  assert.deepEqual(inv.design, ['theme.css'])
  assert.deepEqual(fs.readdirSync(root, { recursive: true }), before)
  assert.equal(
    fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8'),
    'Instruções locais.',
  )
  const installed = cli(['skills']).sort()
  assert.ok(installed.includes('adl-novo-projeto'))
  assert.deepEqual(installed, JSON.parse(exec(kit, ['skills'])).sort())
  document({
    vision: 'Encontrar fichas',
    sections: [{ id: 'busca', title: 'Busca', task: 'Voltar para a ficha.' }],
    tokens: { ink: 'black' },
  })
  document({ tokens: { paper: 'white' } })
  assert.equal(context().product.tokens.ink, 'black')
  const rev = context().revision
  for (let bad of [
    { choices: {} },
    {
      sections: [
        { id: 'busca', title: 'Busca', task: 'Procurar', studies: ['ausente'] },
      ],
    },
    {
      sections: [
        { id: 'busca', title: 'Busca', task: 'Procurar', screens: ['ausente'] },
      ],
    },
    { sections: [{ id: '../folder' }] },
    { rules: ['foo'] },
    { tokens: { invalid: {} } },
  ])
    assert.throws(() => document(bad))
  assert.equal(context().revision, rev)
  const round = [
    'round',
    'busca',
    'v1',
    'Busca',
    '--html',
    path.join(root, 'index.html'),
  ]
  cli(round)
  assert.throws(() => cli(round))
  assert.throws(() =>
    cli([
      'round',
      'busca',
      'v2',
      'Teste',
      '--from',
      'nada',
      '--html',
      path.join(root, 'index.html'),
    ]),
  )
  feedback(dir, {
    action: 'comment',
    round: 'v1',
    text: 'Manter botão',
    anchor: { node: 'open', selector: 'button', x: 0.5, y: 0.4 },
  })
  const id = cli(['review'])[0].id
  cli(['reply', id, 'Feito'])
  cli([
    'round',
    'busca',
    'v2',
    'Outra ficha',
    '--html',
    path.join(root, 'ficha.html'),
    '--from',
    'v1',
    '--answers',
    id,
  ])
  assert.deepEqual(cli(['review'])[0].responses, ['v2'])
  assert.equal(cli(['review'])[0].closed, false)
  const mix = [
    'round',
    'busca',
    'mix',
    'Combinação',
    '--html',
    path.join(root, 'index.html'),
    '--from',
    'v1',
  ]
  assert.throws(() => cli([...mix, '--study', 'inexistente']))
  assert.throws(() => cli([...mix, '--also-from', 'v1']))
  assert.throws(() => cli([...mix, '--also-from', 'inexistente']))
  assert.equal(cli([...mix, '--also-from', 'v2']).alsoFrom, 'v2')
  feedback(dir, { action: 'choose', round: 'v1' })
  document({ vision: 'Visão alterada' })
  let out = path.join(tmp, 'entrega.zip')
  cli(['export', 'v1', out])
  assert.throws(() => cli(['export', 'v1', out]))
  const zip = await Zip.loadAsync(fs.readFileSync(out))
  assert.deepEqual(
    JSON.parse(await zip.file('decision.json').async('string')),
    { selected: true, contextChanged: true },
  )
  assert.equal(
    JSON.parse(await zip.file('product.json').async('string')).vision,
    'Encontrar fichas',
  )
  assert(!zip.file('review.json'))
  assert.equal(
    await zip.file('index.html').async('string'),
    fs.readFileSync(path.join(root, 'index.html'), 'utf8'),
  )
  const archive = path.join(tmp, 'review.zip')
  cli(['export', 'v2', archive, '--review'])
  assert((await Zip.loadAsync(fs.readFileSync(archive))).file('review.json'))
  feedback(dir, { action: 'resolve', id })
  assert.equal(cli(['review']).length, 0)
  assert.equal(cli(['review', '--all']).length, 1)
  assert.deepEqual(fs.readdirSync(root, { recursive: true }), before)
  assert.throws(() => cli(['checkout', 'v1', root]))
  assert(!JSON.stringify(context()).includes('NUNCA COPIAR'))
})
test('Separação de projetos, instalação sem sobrescrita e compilação local', (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'adl-scope-'))
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }))
  const dir = path.join(tmp, '.design-lab')
  exec('bin/adl.mjs', ['init', tmp, '--portable'])
  const cli = (args, input) =>
    JSON.parse(exec(path.join(dir, 'adl.mjs'), args, input))
  const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url)))
  for (const entry of ['adl.mjs', 'agentes/adl.mjs', path.join(dir, 'adl.mjs')]) {
    assert.equal(exec(entry, ['--version']).trim(), version)
    assert.ok(exec(entry, ['--help']).startsWith('Agentic Design Lab ' + version + ' ·'))
  }
  assert.equal(cli(['context']).rounds.length, 0)
  cli(
    ['document', '-', 'Escopo'],
    JSON.stringify({ sections: [{ id: 's', title: 'S', task: 'Uma tarefa' }] }),
  )
  const source = path.join(tmp, 'tela')
  fs.mkdirSync(source)
  fs.writeFileSync(path.join(source, 'main.tsx'), 'import "../privado.js"')
  fs.writeFileSync(path.join(tmp, 'privado.js'), 'window.__private=1')
  assert.throws(() =>
    cli(['round', 's', 'erro', 'Fonte externa', '--src', source]),
  )
  assert.equal(cli(['context']).rounds.length, 0)
  assert.deepEqual(fs.readdirSync(tmp).sort(), [
    '.design-lab',
    'privado.js',
    'tela',
  ])
})
