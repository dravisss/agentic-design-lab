import test from 'node:test'
import assert from 'node:assert/strict'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { feedback } from '../lib/server.mjs'
test('investigações portáteis, referências, revisões concorrentes e comentários', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'adl-memory-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const dir = path.join(root, 'lab')
  const run = (args, n) =>
    JSON.parse(
      execFileSync(process.execPath, args, {
        encoding: 'utf8',
        input: JSON.stringify(n),
        stdio: 'pipe',
      }),
    )
  run(['bin/adl.mjs', 'init', root, '--portable', '--store', dir])
  const cli = (...args) => run([path.join(dir, 'adl.mjs'), ...args])
  const save = (n) => run([path.join(dir, 'adl.mjs'), 'remember', '-'], n)
  fs.writeFileSync(path.join(root, 'design.md'), 'evidência')
  const n = {
    id: 'busca',
    section: 'recorte',
    title: 'Busca',
    question: 'Qual?',
    finding: 'Fato',
    open: 'Aberto',
    next: 'Abrir',
    limits: 'Simulação',
    options: [
      { title: 'Primeira', url: 'http://localhost:3000/#a', observe: 'Voltar' },
    ],
    sources: [{ path: 'design.md', note: 'Origem' }],
  }
  assert.deepEqual(cli('resume'), [])
  for (const path of ['../invalido', '.env', 'ausente', 'javascript:alert(1)'])
    assert.throws(() => save({ ...n, sources: [{ path, note: 'x' }] }))
  assert.throws(() =>
    save({ ...n, options: [{ ...n.options[0], url: 'javascript:alert(1)' }] }),
  )
  const first = save(n)
  assert.equal(first.version, 1)
  assert.throws(() => save(n))
  feedback(dir, {
    action: 'annotate',
    kind: 'investigation',
    key: n.id,
    title: n.title,
    text: 'Preservar a busca',
  })
  assert.equal(cli('review', '--section', 'recorte')[0].target.version, 1)
  assert.equal(save({ ...first, next: 'Abrir e voltar' }).version, 2)
  assert.throws(() => save(first))
  const latest = cli('resume', '--id', 'busca', '--all')
  assert.equal(latest.previous[0].next, 'Abrir')
  assert.equal(latest.comments[0].text, 'Preservar a busca')
  assert.equal(cli('context', '--section', 'recorte').investigations.length, 1)
  assert.equal(cli('resume', '--section', 'recorte')[0].version, 2)
  assert.equal(cli('resume', '--section', 'outra').length, 0)
  assert.throws(() => cli('resume', '--id', 'outra'))
})
