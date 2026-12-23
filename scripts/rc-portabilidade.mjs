// Run from the QA checkout with playwright-core and Chrome installed.
// node scripts/rc-portabilidade.mjs KIT [NEW_EVIDENCE_DIR] [PREVIOUS_INSTALLED_KIT]
// CLI processes only see the disposable registry. No runtime override is inherited.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const kit = path.resolve(
  process.argv[2] || fileURLToPath(new URL('../', import.meta.url)),
)
const previous = process.argv[4] && path.resolve(process.argv[4])
const output = process.argv[3]
  ? path.resolve(process.argv[3])
  : fs.mkdtempSync('/tmp/adl-rc-prova-')
if (process.argv[3]) fs.mkdirSync(output, { mode: 0o700 })
const root = fs.mkdtempSync('/tmp/adl-rc-')
const dir = (name) => path.join(root, name)
const env = {
  HOME: dir('usuario'),
  ADL_HOME: dir('registro'),
  PATH: process.env.PATH,
  LANG: 'en_US.UTF-8',
}
fs.mkdirSync(env.HOME)
const report = { checks: [], screenshots: [] }
const ok = (message) => {
  report.checks.push(message)
  console.log(message)
}
const run = (base, args, input) =>
  JSON.parse(
    execFileSync(process.execPath, [path.join(base, 'adl.mjs'), ...args], {
      cwd: base,
      input,
      env,
      timeout: 360000,
      encoding: 'utf8',
      stdio: 'pipe',
      maxBuffer: 16 * 1024 * 1024,
    }),
  )
const project = (...args) => run(kit, ['projeto', ...args])
const manager = (command) => run(kit, ['manager', command])
const wiki = (...args) => run(kit, ['wiki', ...args])
const target = (base, url) => new URL(new URL(url).hash, base).href
const sha = (buffer) => createHash('sha256').update(buffer).digest('hex')
const checkpointStory = 'story-exibir-horario'
const sourceId = 'journey-confirmar-retirada'
const accept =
  'Dada uma reserva às 14h, quando abro a ficha, vejo o balcão e o prazo de retirada até as 16h.'
let browser
let managed = false

function snapshot(link) {
  const { story, checkpoint, revision, sources } = wiki('context', link)
  assert.equal(story.id, checkpointStory)
  assert.equal(story.accept, accept)
  assert.equal(checkpoint.storyFields.accept, accept)
  const evidence = wiki('source', link, 'visao', '--checkpoint', checkpoint.id)
  const journey = wiki('source', link, sourceId, '--checkpoint', checkpoint.id)
  assert.ok(journey.fields.minimum.includes(story.id))
  assert.equal(
    evidence.snapshot,
    checkpoint.sources.find((s) => s.id === 'visao').snapshot,
  )
  assert.match(evidence.text, /biblioteca de ferramentas/i)
  const current = wiki('source', link, 'visao')
  return {
    revision,
    accept: story.accept,
    checkpoint: checkpoint.id,
    next: checkpoint.next,
    relations: sources.map((s) => s.id).sort(),
    snapshot: evidence.snapshot,
    textHash: sha(evidence.text),
    version: current.version,
    minimum: journey.fields.minimum,
  }
}

async function review(created, restored) {
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(15000)
  const plan = created.jornadas[0]
  async function capture(name) {
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({
      path: path.join(output, name + '.png'),
      animations: 'disabled',
    })
    report.screenshots.push(name + '.png')
  }
  try {
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 840 })
      await page.goto(target(restored.projeto, created.visao))
      const editor = page
        .frameLocator('iframe.kbEditor')
        .first()
        .locator('[contenteditable=true]:visible')
        .first()
      await editor.waitFor({ state: 'visible' })
      await page.waitForFunction(() =>
        document
          .querySelector('iframe.kbEditor')
          ?.contentDocument?.body.innerText.toLowerCase()
          .includes('biblioteca de ferramentas'),
      )
      await capture('visao-' + width)
      for (const mode of ['storyMap', 'camadas']) {
        const url = target(restored.projeto, plan[mode])
        await page.goto(
          url + '&passo=step-ver-disponibilidade&story=' + checkpointStory,
        )
        await page.locator('.planStory').first().waitFor({ state: 'visible' })
        assert.match(
          await page.locator('.planJourney').first().innerText(),
          /1 passo · 1 no recorte/,
        )
        await capture(mode + '-' + width)
        await page
          .getByRole('button', { name: 'Abrir ficha', exact: true })
          .click()
        const drawer = page.getByRole('complementary', {
          name: 'Editar registro',
        })
        const field = drawer.getByRole('textbox', {
          name: 'Exemplo de aceite',
          exact: true,
        })
        assert.equal(await field.inputValue(), accept)
        for (const name of ['Status', 'Release']) {
          const bounds = await drawer
            .getByRole('combobox', { name, exact: true })
            .boundingBox()
          assert.ok(bounds.width >= 130, 'Controle truncado: ' + name)
        }
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          true,
        )
        if (width === 390) {
          const step = drawer
            .getByRole('navigation', { name: 'Passos da jornada' })
            .locator('[aria-current=step]')
          assert.match(await step.innerText(), /horário de retirada/i)
        } else {
          const mark = await page
            .locator('.planStory[aria-current="true"]')
            .boundingBox()
          const pane = await drawer.boundingBox()
          assert.ok(mark && pane && mark.x + mark.width <= pane.x)
        }
        await capture(mode + '-ficha-' + width)
        await page.keyboard.press('Escape')
        await drawer.waitFor({ state: 'detached' })
        assert.equal(new URL(page.url()).origin, restored.origem)
        await page
          .getByRole('button', { name: 'Abrir ficha', exact: true })
          .waitFor()
      }
      ok(
        'Visão editável, Story Map e Camadas com o aceite restaurado e percurso visível em ' +
          width +
          ' px',
      )
    }
    assert.deepEqual(errors, [])
  } catch (e) {
    await capture('falha').catch(() => {})
    throw e
  } finally {
    await browser.close()
  }
}
try {
  console.log('Provas em', output)
  const preflight = project('verificar')
  assert.equal(preflight.pronto, true)
  assert.equal(preflight.kit, fs.realpathSync(kit))
  if (fs.existsSync(path.join(kit, 'runtime/metanoiadocs-lab')))
    assert.equal(
      preflight.runtime,
      fs.realpathSync(path.join(kit, 'runtime/metanoiadocs-lab')),
    )
  assert.deepEqual(project('status'), [])
  ok('Kit pronto e registro isolado vazio')
  const id = 'oficina-rc'
  const plan = dir('plano.json')
  const original = dir('Oficina de empréstimos')
  const copyFolder = dir('Oficina recuperada')
  fs.mkdirSync(original)
  fs.mkdirSync(copyFolder)
  const initial = previous || kit
  if (!previous) {
    manager('iniciar')
    managed = true
  }
  fs.writeFileSync(plan, JSON.stringify(run(initial, ['projeto', 'modelo'])))
  const created = run(initial, [
    'projeto',
    'novo',
    id,
    'Oficina de empréstimos',
    original,
    plan,
  ])
  const link = created.jornadas[0].primeiraStoryDoRecorte
  const before = wiki('context', link)
  assert.ok(
    run(
      kit,
      ['wiki', 'aceite', link, '-', '--revisao', String(before.revision)],
      accept,
    ).changed,
  )
  const body = {
    requestId: randomUUID(),
    revision: wiki('context', link).revision,
    topicId: 'visao',
    result: 'O aceite especifica local e prazo.',
    limits: 'Ensaio fictício de recuperação.',
    next: 'Validar com uma pessoa que retira a ferramenta.',
    sources: ['visao', sourceId].map((id) => ({
      id,
      version: wiki('source', link, id).version,
    })),
  }
  run(kit, ['wiki', 'checkpoint', link, '-'], JSON.stringify(body))
  const expected = snapshot(link)
  report.snapshot = expected
  assert.equal(expected.next, body.next)
  ok('Story com aceite editado, checkpoint e duas fontes versionadas')
  const file = dir('manual.zip')
  const backup = project('backup', id, file)
  assert.equal(backup.origem, id)
  const digest = sha(fs.readFileSync(file))
  assert.throws(() => project('backup', id, file), /arquivo novo/)
  assert.equal(sha(fs.readFileSync(file)), digest)
  ok('Backup manual preservado após tentativa de sobrescrita')
  if (previous) run(previous, ['projeto', 'parar', id])
  const updated = project('atualizar', id, dir('atualizacao.zip'))
  assert.equal(updated.lancadorAtualizado, true)
  assert.ok(fs.statSync(updated.backup.arquivo).size > 0)
  report.versions = { before: created.versao, after: updated.versao }
  if (previous) {
    manager('iniciar')
    managed = true
  }
  const stable = project('status').find((p) => p.id === id)
  const originalLink = target(stable.projeto, link)
  if (!previous) assert.equal(originalLink, link)
  assert.deepEqual(snapshot(originalLink), expected)
  ok(
    'Atualização preservou revisão, aceite, vínculos, recorte, checkpoint, texto e versões',
  )
  const copy = 'oficina-copia'
  const broken = dir('truncado.zip')
  fs.writeFileSync(broken, fs.readFileSync(file).subarray(0, 80))
  assert.throws(
    () => project('restaurar', broken, copy, 'Cópia', copyFolder),
    /Falha/,
  )
  assert.equal(project('status').length, 1)
  const restored = project('restaurar', file, copy, 'Cópia', copyFolder)
  assert.equal(restored.projetoDeOrigem, id)
  assert.notEqual(restored.origem, stable.origem)
  const restoredLink = target(restored.projeto, link)
  assert.deepEqual(snapshot(restoredLink), expected)
  ok('Backup truncado recusado e cópia íntegra restaurada em nova origem')
  await review(created, restored)
  assert.deepEqual(snapshot(restoredLink), expected)
  const changed = run(
    kit,
    [
      'wiki',
      'aceite',
      restoredLink,
      '-',
      '--revisao',
      String(expected.revision),
    ],
    'Na cópia o balcão fecha às 17h.',
  )
  assert.ok(changed.changed)
  assert.deepEqual(snapshot(originalLink), expected)
  project('parar', id)
  project('iniciar', id)
  assert.deepEqual(snapshot(originalLink), expected)
  ok('Cópia independente, reinício e endereço estável')
  report.success = true
} catch (e) {
  report.success = false
  report.error = e.message
  throw e
} finally {
  try {
    if (managed) manager('iniciar')
    const ids = managed ? manager('status').projetos : project('status')
    for (const item of ids) project('parar', item.id)
    if (managed) manager('encerrar')
    fs.rmSync(root, { recursive: true, force: true })
    report.cleaned = true
  } finally {
    fs.writeFileSync(
      path.join(output, 'verificacao.json'),
      JSON.stringify(report, null, 2) + '\n',
    )
  }
}
