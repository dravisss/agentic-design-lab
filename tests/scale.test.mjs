import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import test from 'node:test'
import { state } from '../lib/project.mjs'
const script = fileURLToPath(new URL('./scale-fixture.mjs', import.meta.url))
test('Escala de projetos, seções, versões e revisões em registro temporário', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lab escala '))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const data = path.join(root, 'projetos'),
    home = path.join(root, 'indice')
  const run = (ADL_HOME) =>
    execFileSync(process.execPath, [script, data], {
      encoding: 'utf8',
      env: { ...process.env, ADL_HOME },
      stdio: 'pipe',
    })
  assert.throws(() => run(''), /ADL_HOME/)
  assert(!fs.existsSync(data))
  const metrics = JSON.parse(run(home))
  t.diagnostic(JSON.stringify(metrics))
  assert.equal(metrics.projects, 48)
  assert.equal(metrics.sections, 80)
  assert(metrics.hubBytes > 0 && metrics.atlasBytes > 0)
  const entries = JSON.parse(
    fs.readFileSync(path.join(home, 'projects.json'), 'utf8'),
  )
  assert.equal(new Set(entries.map((e) => e.id)).size, 48)
  assert.equal(state(entries.at(-1).dir).product.name, 'Café do Sertão')
  const { dir } = entries.find((e) => e.id === 'atlas-urbano')
  const d = state(dir),
    maps = d.rounds.filter((r) => r.section === 'mapa')
  assert.equal(maps.length, 48)
  assert.equal(maps[0].id, 'mapa-48')
  assert.equal(
    new Set(
      maps.map((r) =>
        fs.readFileSync(path.join(dir, 'rounds', r.id, 'index.html'), 'utf8'),
      ),
    ).size,
    48,
  )
  assert.equal(d.choices.mapa, 'mapa-12')
  assert.equal(d.product.sections.at(-1).id, 'memoria')
  assert.deepEqual(
    d.comments.filter((c) => !c.closed).map((c) => c.round),
    ['mapa-47', 'mapa-03', 'memoria-01'],
  )
  assert.throws(() => run(home), /exclusivo/)
})
