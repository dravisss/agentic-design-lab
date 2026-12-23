import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync } from 'node:child_process'
import { feedback } from '../lib/server.mjs'
test('Inventário, catálogo, comentário, transformação, diff e preservação', (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lib-design-'))
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }))
  const root = path.join(tmp, 'demo'),
    dir = path.join(root, '.design-lab')
  const cli = (args, input) =>
    JSON.parse(
      execFileSync(process.execPath, ['bin/adl.mjs', ...args], {
        env: { ...process.env, ADL_HOME: path.join(tmp, 'index') },
        input: JSON.stringify(input),
        encoding: 'utf8',
        stdio: 'pipe',
      }),
    )
  cli(['project', 'add', root, '--demo'])
  fs.mkdirSync(path.join(root, 'app'))
  const page = path.join(root, 'app/page.tsx')
  fs.writeFileSync(
    page,
    'export default function Page(){return <button>Olá</button>}',
  )
  cli(['inventory', 'demo'])
  const [s] = cli(['library', 'demo', '--section', 'screens'])
  const dest = path.join(tmp, 'estudo')
  assert.equal(cli(['extract', s.id, dest, '--project', 'demo']).files, 1)
  assert.equal(
    fs.readFileSync(path.join(dest, 'source/app/page.tsx'), 'utf8'),
    fs.readFileSync(page, 'utf8'),
  )
  const direction = {
    id: 'teste',
    title: 'Teste',
    description: 'Acento azul',
    tokens: { accent: '#345678' },
    rounds: { [s.id]: 'galeria' },
  }
  const catalog = (patch) => cli(['catalog', '-', '--project', 'demo'], patch)
  catalog({ directions: [direction] })
  assert.throws(() =>
    catalog({
      directions: [{ ...direction, rounds: { [s.id]: 'desconhecida' } }],
    }),
  )
  const before = cli(['context', 'demo'])
  assert.equal(before.library.directions, 1)
  cli(['inventory', 'demo'])
  assert.equal(cli(['context', 'demo']).revision, before.revision)
  catalog({
    studies: [
      {
        id: 'acervo',
        group: 'Busca',
        title: 'Índice',
        detail: 'Estudo anterior',
        url: 'http://127.0.0.1:4321/indice',
      },
    ],
  })
  const section = before.product.sections[0]
  const link = { ...section, studies: ['acervo'], screens: [s.id] }
  cli(['document', '-', 'Relacionar', '--project', 'demo'], {
    sections: [link],
  })
  cli(['document', '-', 'Ajustar tarefa', '--project', 'demo'], {
    sections: [{ ...section, task: 'Consultar o índice' }],
  })
  const html = path.join(tmp, 'estudo.html')
  fs.writeFileSync(html, '<button>Índice</button>')
  const study = cli([
    'round',
    section.id,
    'estudo',
    'Índice',
    '--study',
    'acervo',
    '--html',
    html,
    '--project',
    'demo',
  ])
  assert.equal(study.origin, 'http://127.0.0.1:4321/indice')
  const view = cli(['context', 'demo', '--section', section.id])
  assert.deepEqual(view.product.sections[0].studies, ['acervo'])
  assert.equal(view.product.screens[0].id, s.id)
  const note = feedback(dir, {
    action: 'annotate',
    kind: 'screen',
    key: s.id,
    title: s.title,
    text: 'Ver em azul',
  }).comments[0]
  assert.equal(cli(['review', 'demo'])[0].target.id, s.id)
  assert.equal(
    cli(['review', 'demo', '--section', section.id])[0].target.id,
    s.id,
  )
  cli([
    'restyle',
    'galeria',
    'azul',
    'Azul',
    '--direction',
    'teste',
    '--answers',
    note.id,
    '--project',
    'demo',
  ])
  assert.equal(cli(['review', 'demo'])[0].responses[0], 'azul')
  const tokens = (id) =>
    JSON.parse(fs.readFileSync(path.join(dir, 'rounds', id, 'src/tokens.json')))
  assert.equal(tokens('azul').accent, '#345678')
  assert.notEqual(tokens('galeria').accent, '#345678')
  fs.appendFileSync(page, '\n// mudou')
  assert.deepEqual(cli(['inventory', 'demo']).changes.changed, ['app/page.tsx'])
  assert.deepEqual(cli(['library', 'demo']).stale, ['teste'])
  assert.equal(cli(['review', 'demo'])[0].text, 'Ver em azul')
})
