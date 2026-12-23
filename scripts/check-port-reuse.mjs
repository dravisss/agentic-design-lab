// Two independent registries, same browser profile, slug and local port.
import edition from '../app/metanoia/edition.json' with { type: 'json' }
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright-core'
const kit = resolve(process.argv[2] || '.')
const root = mkdtempSync('/tmp/adl-port-')
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
let previous
try {
  for (const name of ['Alfa', 'Beta']) {
    const folder = join(root, name)
    mkdirSync(folder)
    const env = { ...process.env, ADL_HOME: join(root, 'home-' + name) }
    const cli = (...args) =>
      JSON.parse(
        execFileSync(process.execPath, [join(kit, 'adl.mjs'), ...args], { env, encoding: 'utf8' }),
      )
    const plan = cli('projeto', 'modelo')
    plan.visao = 'Visão exclusiva ' + name
    writeFileSync(join(folder, 'plan.json'), JSON.stringify(plan))
    const id = 'ensaio-porta'
    const receipt = cli('projeto', 'novo', id, name, folder, join(folder, 'plan.json'))
    try {
      const url = new URL(receipt.projeto).origin
      if (previous) assert.equal(url, previous)
      previous = url
      await page.goto(url + '/#p/visao')
      await page.locator('#kbBlocks iframe').first().waitFor({ timeout: 12000 })
      const prior = await page.evaluate(() => labStorage.getItem(labEdition.legacyId + '-library-4'))
      assert.equal(prior, null)
      if (name === 'Alfa') {
        await page.evaluate(() => labStorage.setItem(labEdition.legacyId + '-library-4', '["Dado somente de Alfa"]'))
        await page.reload()
        assert.match(
          await page.evaluate(() => labStorage.getItem(labEdition.legacyId + '-library-4')),
          /somente de Alfa/,
        )
      }
      const body = cli('objetos', 'ler', url + '/#p/visao').object.markdown
      assert.match(body, new RegExp('exclusiva ' + name))
      for (const hash of [
        'p/produto',
        'p/arquitetura',
        'p/investigacoes',
        'stories',
        'camadas',
        'mesa',
      ]) {
        await page.goto(url + '/?mode=' + encodeURIComponent(hash) + '#' + hash)
        await page.waitForFunction(()=>document.querySelector('header nav') && document.querySelector('main')?.innerText.trim().length>5, null, {timeout:10000})
        const text = await page.locator('body').innerText()
        assert.doesNotMatch(
          text,
          new RegExp(edition.isolationLabel + '|Funciona no Lab|Com skill|Da fala ao relatório|Dado somente de Alfa'),
        )
      }
      console.log(name, url, 'visão e armazenamento separados, seis rotas conferidas')
      await page.goto('about:blank')
    } finally {
      cli('projeto', 'parar', id)
    }
  }
  rmSync(root, { recursive: true, force: true })
} finally {
  await browser.close()
}
