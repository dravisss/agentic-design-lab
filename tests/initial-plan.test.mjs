import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { model, planningPages, validatePlan } from '../lib/initial-plan.mjs'

test('initial plan creates native relations, acceptance and the first test slice', () => {
  const page = (id, title, fields) => ({ id, title, ...fields })
  const relation = (id, name, target) => ({ id, name, target })
  const bySource = Object.groupBy(planningPages(validatePlan(model), page, relation), (page) => page.source)
  const [role] = bySource.roles
  const [job] = bySource.jobs
  const [journey] = bySource.journeys
  const [step] = bySource.steps
  const [story] = bySource.stories
  assert.ok(job.properties9.some((field) => field.target === role.id))
  assert.equal(job.properties9.find((field) => field.id === 'need').value, model.jobs[0].necessidade)
  assert.ok(journey.properties9.some((field) => field.id === 'job' && field.target === job.id))
  assert.ok(journey.properties9.some((field) => field.id.startsWith('first-test-') && field.target === story.id))
  assert.equal(step.parent, journey.id)
  assert.equal(story.parent, step.id)
  assert.equal(story.accept, model.jornadas[0].passos[0].stories[0].aceite)
  assert.ok(story.properties9.some((field) => field.target === 'visao'))
})

test('a bad initial plan fails before provisioning or registering anything', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'adl-invalid-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'plano.json')
  const home = join(dir, 'registry')
  const invalid = structuredClone(model)
  invalid.jornadas[0].passos[0].stories[0].recorteMinimo = false
  writeFileSync(file, JSON.stringify(invalid))
  const result = spawnSync(process.execPath, ['adl.mjs', 'projeto', 'novo', 'invalido', 'Inválido', dir, file], {
    cwd: new URL('../', import.meta.url), env: { ...process.env, ADL_HOME: home }, encoding: 'utf8',
  })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /jornadas\[0\].*recorte mínimo/)
  assert.equal(existsSync(home), false)
  assert.equal(existsSync(join(dir, 'metanoia-local')), false)
})
