import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const kit = resolve(process.argv[2] ?? fileURLToPath(new URL('../', import.meta.url)))
const root = mkdtempSync(join(tmpdir(), 'adl-embedded-'))
const project = join(root, 'projeto')
const env = { ...process.env, ADL_HOME: join(root, 'registro') }
const cli = (...args) => JSON.parse(execFileSync(process.execPath, [join(kit, 'adl.mjs'), 'projeto', ...args], {
  env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'],
}))
let browser
try {
  mkdirSync(project)
  const plan = cli('modelo')
  const journey = structuredClone(plan.jornadas[0])
  Object.assign(journey, { id: 'devolver', titulo: 'Entregar a ferramenta' })
  Object.assign(journey.passos[0], { id: 'entregar', titulo: 'Entregar a ferramenta no balcão' })
  Object.assign(journey.passos[0].stories[0], { id: 'devolucao', titulo: 'Ver a devolução confirmada' })
  const stories = journey.passos[0].stories
  for (let index = 1; index <= 14; index++) {
    stories.push({ ...stories[0], id: 'conferir-' + index, titulo: 'Verificação ' + String(index).padStart(2, '0') })
  }
  plan.jornadas.push(journey)
  const file = join(project, 'plano.json')
  writeFileSync(file, JSON.stringify(plan))
  const created = cli('novo', 'ensaio-mapa', 'Ensaio do mapa', project, file)
  assert.equal(created.id, 'ensaio-mapa')
  assert.equal(created.jornadas.length, 2)
  const [first, second] = created.jornadas
  const target = new URL(second.camadas)
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  page.setDefaultTimeout(8000)
  await page.goto(created.visao)
  const editor = page.frameLocator('iframe.kbEditor').first()
  const editable = editor.locator('[contenteditable=true]:visible').first()
  await editable.click()
  await page.keyboard.press('ControlOrMeta+End')
  await page.keyboard.press('Enter')
  await page.keyboard.type('/story', { delay: 65 })
  await editor.getByText('Story Map', { exact: true }).last().click()
  const block = editor.locator('metanoia-storymap').last()
  const embedded = block.frameLocator('iframe[title="Story Map e Camadas"]')
  const jump = embedded.locator('.vJump')
  await jump.waitFor()
  assert.equal((await embedded.locator('#vHead .vOn').innerText()).trim(), 'Mapa')
  assert.equal((await jump.textContent()).trim(), first.titulo)
  await embedded.locator('[data-a="v:layers"]').click()
  await jump.click()
  await embedded.getByText(second.titulo, { exact: true }).last().click()
  const fullscreen = block.locator('a[href="/' + target.hash + '"]').filter({ hasText: 'Abrir em tela cheia' })
  const [full] = await Promise.all([page.waitForEvent('popup'), fullscreen.click()])
  full.setDefaultTimeout(8000)
  assert.equal(new URL(full.url()).origin, target.origin)
  assert.equal((await full.locator('.vJump').innerText()).trim(), second.titulo)
  assert.equal((await full.locator('#vHead .vOn').innerText()).trim(), 'Camadas')
  const selectedStory = new URL(second.primeiraStoryDoRecorte).hash.split('/').pop()
  await full.locator('.vMark[data-a="v:story:' + selectedStory + '"]:visible').first().click()
  await full.getByRole('complementary', { name: 'Editar registro' }).waitFor()
  for (const width of [1280, 390]) {
    await full.setViewportSize({width, height: 800})
    for (const mode of ['stories', 'camadas']) {
      await full.goto(target.origin + '/#' + mode + '?jornada=journey-devolver&passo=step-entregar&story=story-conferir-14&leitura=1')
      const drawer = full.getByRole('complementary', {name: 'Editar registro'})
      await drawer.waitFor()
      const card = full.locator((mode === 'stories' ? '.vRead' : '.vMark') + '[data-a="v:story:story-conferir-14"]')
      if (width === 1280) {
        const box = await card.boundingBox()
        const pane = await drawer.boundingBox()
        const plane = await full.locator('#vPlane').boundingBox()
        const foot = await full.locator('#vFoot').boundingBox()
        assert.ok(box.x + box.width <= pane.x && box.y >= plane.y && box.y + box.height <= foot.y)
      } else {
        await drawer.getByRole('navigation', {name: 'Passos da jornada'}).locator('[aria-current="step"]').waitFor()
      }
      await full.keyboard.press('Escape')
      await drawer.waitFor({state: 'detached'})
      assert.ok(await card.evaluate(el => el === document.activeElement))
      if (width === 1280) {
        await card.click()
        await drawer.waitFor()
        await full.keyboard.press('Escape')
        assert.ok(await card.evaluate(el => el === document.activeElement))
      }
    }
  }
  await full.close()
  await page.reload()
  await embedded.locator('#vHead .vOn').waitFor()
  assert.equal((await embedded.locator('#vHead .vOn').innerText()).trim(), 'Camadas')
  assert.equal((await jump.innerText()).trim(), second.titulo)
  assert.equal(new URL(await fullscreen.getAttribute('href'), page.url()).href, target.href)
  const peer = await browser.newPage()
  peer.setDefaultTimeout(8000)
  await peer.goto(created.visao)
  const peerEditor = peer.frameLocator('iframe.kbEditor').first()
  const peerMap = peerEditor.frameLocator('iframe[title="Story Map e Camadas"]').first()
  assert.equal((await peerMap.locator('#vHead .vOn').innerText()).trim(), 'Camadas')
  assert.equal((await peerMap.locator('.vJump').innerText()).trim(), second.titulo)
  console.log('OK · jornada densa em 1280 e 390, link, clique, foco com Escape, /story, mapa incorporado, segunda jornada, Camadas, Story em tela cheia, recarga e outra sessão.')
} finally {
  await browser?.close()
  if (cli('status').some((entry) => entry.id === 'ensaio-mapa')) cli('parar', 'ensaio-mapa')
  rmSync(root, { recursive: true, force: true })
}
