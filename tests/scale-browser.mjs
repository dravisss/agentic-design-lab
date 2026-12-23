import { chromium } from 'playwright-core'
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adl-scale-')),
  env = { ...process.env, ADL_HOME: path.join(dir, 'index') },
  port = process.env.SCALE_PORT || '4993',
  url = 'http://127.0.0.1:' + port
let b, server, p
try {
  fs.mkdirSync('work', { recursive: true })
  const run = (...args) =>
    execFileSync(process.execPath, args, { env, encoding: 'utf8' })
  console.log(run('tests/scale-fixture.mjs', path.join(dir, 'data')))
  const context = JSON.parse(
    run('bin/adl.mjs', 'context', 'atlas-urbano', '--section', 'mapa'),
  )
  assert.equal(context.rounds.length, 48)
  assert.equal(context.comments.length, 2)
  assert.equal(
    JSON.parse(
      run('bin/adl.mjs', 'review', 'atlas-urbano', '--section', 'memoria'),
    ).length,
    1,
  )
  server = spawn(process.execPath, ['bin/adl.mjs', 'serve', '--port', port], {
    env,
  })
  server.stderr.pipe(process.stderr)
  await new Promise((res, rej) => {
    server.stdout.once('data', res)
    server.once('exit', () => rej(Error('serve')))
  })
  const r = await fetch(url + '/projects')
  assert.equal(r.status, 200)
  console.log('HTTP bytes', (await r.text()).length)
  assert.equal(
    (
      await fetch(url + '/projects', {
        headers: { 'If-None-Match': r.headers.get('etag') },
      })
    ).status,
    304,
  )
  b = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
  for (const width of [1440, 390]) {
    p = await b.newPage({ viewport: { width, height: 900 } })
    p.setDefaultTimeout(4000)
    const fit = async (name) => {
      await p.evaluate(() => document.fonts.ready)
      await p.screenshot({ path: 'work/' + name + width + '.png' })
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        name + ' overflow',
      )
    }
    const btn = (name) => p.getByRole('button', { name }),
      input = (s) => p.getByPlaceholder(s)
    await p.goto(url)
    await btn(/Todos · 48/).waitFor()
    assert.equal(await p.locator('iframe').count(), 0)
    await fit('portfolio')
    await input('Buscar projeto ou seção').fill('cafe do sertao')
    await btn('Favoritar Café do Sertão').click()
    await p.reload()
    await btn(/Favoritos · 1/).click()
    await btn('Desfavoritar Café do Sertão').click()
    await btn(/Todos · 48/).click()
    await input('Buscar projeto ou seção').fill('memoria comunitaria')
    await p.locator('a[href*="section=memoria"]').first().click()
    await btn(/Arquivo oral/)
      .first()
      .waitFor()
    await btn(/Trocar seção/).click()
    await fit('sections')
    await input('Buscar seção ou rodada').fill('mapa de bairros')
    await input('Buscar seção ou rodada').press('Enter')
    await input('Buscar rodada').fill('mapa-03')
    await p.evaluate(() => window.scrollTo(0, 60))
    const previewTop = () =>
      p
        .locator('.workspace .frame')
        .first()
        .evaluate((el) => el.getBoundingClientRect().top)
    const before = await previewTop()
    assert(await p.evaluate(() => window.scrollY > 0))
    await btn(/Mapa de bairros · 03/)
      .first()
      .click()
    await p.frameLocator('iframe').locator('body').waitFor()
    assert(
      Math.abs((await previewTop()) - before) < 2,
      'Trocar rodada deslocou a prévia',
    )
    await btn(/^Contexto$/).click()
    await p.locator('.reference-panel[open]').waitFor()
    await p.keyboard.press('Escape')
    await p.locator('.reference-panel[open]').waitFor({ state: 'hidden' })
    assert(
      Math.abs((await previewTop()) - before) < 2,
      'Contexto deslocou a prévia',
    )
    await p.evaluate(() => window.scrollTo(0, 0))
    await fit('rounds')
    await btn(/^Comparar$/).click()
    await p.locator('.version-picker summary').last().click()
    await input('Buscar versão B').fill('mapa-12')
    await p
      .locator('.version-picker button.card')
      .filter({ hasText: '12' })
      .click()
    await p.locator('iframe').nth(1).waitFor({ state: 'attached' })
    assert.equal(await p.locator('iframe').count(), 2)
    await fit('compare')
    await p.goto(url)
    await p.locator('a[href*="atlas-urbano"][href*="resume"]').first().click()
    await p.locator('.version-picker summary').last().waitFor()
    assert.match(
      await p.locator('.version-picker summary').first().innerText(),
      /03/,
    )
    assert.match(
      await p.locator('.version-picker summary').last().innerText(),
      /12/,
    )
    await btn(/^Entrega$/).click()
    await input('Buscar seção ou rodada').fill('mapa')
    await p.locator('.sb-choice').first().waitFor()
    await fit('delivery')
    console.log('OK', width)
    await p.close()
  }
} catch (e) {
  if (p && !p.isClosed()) {
    console.log((await p.locator('body').innerText()).slice(0, 700))
    await p.screenshot({ path: 'work/error.png' })
  }
  throw e
} finally {
  await b?.close()
  server?.kill()
  fs.rmSync(dir, { recursive: true, force: true })
}
