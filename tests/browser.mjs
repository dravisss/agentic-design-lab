import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync, spawn } from 'node:child_process'
import Zip from 'jszip'
import { pathToFileURL } from 'node:url'
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'adl UI ')),
  root = path.join(tmp, 'Projeto com espaços'),
  dir = path.join(root, '.design-lab')
const run = (...args) =>
  execFileSync(process.execPath, args, { encoding: 'utf8' })
const cli = (...a) => run(path.join(dir, 'adl.mjs'), ...a)
run('bin/adl.mjs', 'init', root, '--portable', '--demo')
const port = Number(process.env.TEST_PORT || 4987),
  url = 'http://127.0.0.1:' + port
const server = spawn(
  process.execPath,
  [path.join(dir, 'adl.mjs'), 'serve', '--port', String(port)],
  { cwd: os.tmpdir() },
)
server.stderr.pipe(process.stderr)
let browser
fs.mkdirSync('work', { recursive: true })
try {
  await new Promise((r, j) => {
    server.stdout.once('data', r)
    server.once('exit', () => j(Error('Porta indisponível')))
  })
  const state = await (await fetch(url + '/state')).json()
  assert.equal(state.rounds.length, 2)
  assert.equal(
    (await fetch(url + '/feedback', { method: 'POST', body: '{}' })).status,
    403,
  )
  assert.equal(
    (
      await fetch(url + '/feedback', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: url },
        body: JSON.stringify({ revision: 0 }),
      })
    ).status,
    409,
  )
  browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
  })
  const p = await browser.newPage({ viewport: { width: 1400, height: 960 } }),
    errors = []
  p.setDefaultTimeout(7500)
  p.on('pageerror', (e) => {
    errors.push(String(e))
    console.log(e.message.slice(0, 200))
  })
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 170))
  })
  const c = (t) =>
    p.getByRole('button', { name: t, exact: true }).first().click()
  const text = (t) => p.getByText(t, { exact: true }).first()
  const frame = p.frameLocator('iframe').first(),
    node = (k) => frame.locator('[data-node="' + k + '"]')
  await p.goto(url)
  await node('work-01').waitFor()
  await p.evaluate(() => document.fonts.ready)
  await p.screenshot({ path: 'work/home.png' })
  await c('Comparar')
  await p.frameLocator('iframe').nth(1).locator('h1').waitFor()
  await node('work-02').waitFor()
  await p.screenshot({ path: 'work/compare.png' })
  await c('Sair da comparação')
  await node('work-02').click()
  await node('save-02').click()
  await c('Comentar')
  await node('save-02').click()
  await p
    .getByLabel('Comentário', { exact: true })
    .fill('Preservar minha seleção')
  await p.getByRole('checkbox').check()
  await c('Guardar comentário')
  await text('Comentário guardado').waitFor()
  const n = JSON.parse(cli('review'))[0]
  assert.equal(n.anchor.node, 'save-02')
  assert(n.keep)
  assert.equal(n.context.state.selected, '02')
  assert.deepEqual(n.context.state.favorites, ['02'])
  console.log('Alvo e estado OK. Captura:', n.shot)
  assert(n.shot)
  fs.copyFileSync(path.join(dir, n.capture), 'work/shot.jpg')
  await c('Dados')
  await p.reload()
  await c('Revisão · 1')
  await p.locator('.drawer').getByText('Preservar minha seleção').click()
  await c('Ver elemento')
  await node('save-02').waitFor()
  assert.equal(await node('save-02').textContent(), 'Remover da seleção')
  await frame.getByTitle('Comentário 1').click()
  await c('Fechar')
  const src = path.join(tmp, 'copy')
  cli('checkout', 'galeria', src)
  const f = path.join(src, 'main.tsx')
  fs.writeFileSync(
    f,
    fs.readFileSync(f, 'utf8').replace('Remover da seleção', 'Gravura salva'),
  )
  cli(
    'round',
    'acervo',
    'resposta',
    'Teste de resposta',
    '--src',
    src,
    '--from',
    'galeria',
    '--answers',
    n.id,
  )
  cli('reply', n.id, 'Conservei a seleção')
  await text('Nova rodada · Teste de resposta').waitFor()
  await node('save-02').waitFor()
  await c('Revisão · 1')
  await p.locator('.drawer').getByText('Preservar minha seleção').click()
  await p
    .locator('.drawer p')
    .filter({ hasText: 'Conservei a seleção' })
    .waitFor()
  await text('Comparar · Teste de resposta').click()
  await node('save-02').waitFor()
  await c('Sair da comparação')
  await c('Escolher')
  await c('Entrega')
  const [downloaded] = await Promise.all([
    p.waitForEvent('download', { timeout: 60000 }),
    p.getByText('Baixar ZIP').click({ timeout: 60000 }),
  ])
  const file = await downloaded.path()
  const z = await Zip.loadAsync(fs.readFileSync(file))
  assert(z.file('index.html'))
  assert(!z.file('review.json'))
  const out = path.join(tmp, 'export')
  for (const [name, entry] of Object.entries(z.files)) {
    if (entry.dir) continue
    let dst = path.join(out, name)
    fs.mkdirSync(path.dirname(dst), { recursive: true })
    fs.writeFileSync(dst, await entry.async('nodebuffer'))
  }
  run(path.join(out, 'build.mjs'))
  const standalone = await browser.newPage({
    viewport: { width: 390, height: 840 },
  })
  await standalone.goto(pathToFileURL(path.join(out, 'index.html')).href)
  await standalone.click('[data-node=work-03]')
  await standalone.click('[data-node=save-03]')
  await standalone.click('[data-node=back]')
  assert(
    await standalone.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  )
  await p.setViewportSize({ width: 390, height: 844 })
  await c('Produto')
  await node('work-01').waitFor()
  await p.screenshot({ path: 'work/mobile.png', fullPage: true })
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  )
  await c('Revisão · 1')
  await p.locator('.drawer').getByText('Preservar minha seleção').click()
  await c('Resolver')
  await c('Reabrir')
  await c('Fechar')
  await p.goto(url + '/?kind=token&item=lab-accent')
  await c('Comentar')
  await p.locator('.drawer textarea').fill('Rever a cor de destaque')
  await c('Salvar comentário')
  await p.locator('.drawer').waitFor({ state: 'hidden' })
  assert.equal(
    JSON.parse(cli('review')).find((n) => n.target)?.target.id,
    'lab-accent',
  )
  await p.goto(url + '/?review=1')
  await p
    .locator('.drawer')
    .getByText('Rever a cor de destaque', { exact: false })
    .click()
  await c('Ver elemento')
  await p.getByRole('heading', { name: 'accent', exact: true }).waitFor()
  const noteFile = path.join(tmp, 'nota.json')
  const note = {
    id: 'ensaio',
    section: 'fluxo',
    title: 'Teste',
    question: 'Quem foi selecionado?',
    finding: 'Um registro.',
    open: 'Qual deles?',
    next: 'Abrir',
    limits: 'Local',
    options: [{ title: 'Caso', url: url + '/?product', observe: 'Consultar' }],
    sources: [{ path: url, note: 'Teste' }],
  }
  fs.writeFileSync(noteFile, JSON.stringify(note))
  cli('remember', noteFile)
  await p.goto(url)
  await c('Investigações')
  await p.locator('.inq button').first().click()
  await p.locator('.drawer textarea').fill('Conferir só o primeiro')
  await c('Salvar comentário')
  await p.locator('.drawer').waitFor({ state: 'hidden' })
  const saved = JSON.parse(cli('resume', '--id', 'ensaio'))
  assert.equal(saved.comments[0].target.version, 1)
  assert.equal(saved.comments[0].text, 'Conferir só o primeiro')
  fs.writeFileSync(noteFile, JSON.stringify({ ...saved, question: 'E agora?' }))
  cli('remember', noteFile)
  await p.goto(url + '/?investigation=ensaio')
  await p.getByRole('heading', { name: 'E agora?' }).waitFor()
  await p.goto(url + '/?review=1')
  await p
    .locator('.drawer')
    .getByText('Conferir só o primeiro', { exact: false })
    .click()
  await c('Ver elemento')
  await p.getByRole('heading', { name: note.question }).waitFor()
  await p.getByText('Voltar à versão atual').click()
  await p.getByRole('heading', { name: 'E agora?' }).waitFor()
  assert.deepEqual(errors, [])
  console.log('OK · revisão, outro agente, entrega recompilada e mobile')
} finally {
  await browser?.close()
  server.kill()
  fs.rmSync(tmp, { recursive: true, force: true })
}
