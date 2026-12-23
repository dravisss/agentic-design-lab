import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { wikiClient } from '../lib/wiki/wiki-client.mjs'

const origin = process.argv[2]
const client = wikiClient(origin)
const id = 'story-confirmar'
const link = origin + '/#p/' + id
const before = await client.context(id)
assert.equal(before.project, 'ensaio-release')
assert.equal(before.story.title, 'Confirmar o horário escolhido')
const peer = new URL(origin)
peer.port = String(Number(peer.port) + 1)
const browser = await chromium.launch({ channel: 'chrome' })
const remote = 'A reserva fica visível após a confirmação.'
const local = 'A reserva informa o horário confirmado.'
try {
  const a = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const b = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const field = (p) => p.locator('textarea[name=accept]:visible').first()
  for (const [p, url] of [
    [a, link],
    [b, peer.origin + '/#p/' + id],
  ]) {
    p.setDefaultTimeout(10000)
    await p.goto(url)
    await field(p).waitFor()
    assert.equal(await field(p).inputValue(), before.story.accept)
  }
  await a.context().setOffline(true)
  await field(a).fill(local)
  await a.locator('.rDraft summary').click()
  assert.ok((await a.locator('.rDraft').textContent()).includes(local))
  const saved = await client.updateAcceptance(id, before.revision, remote)
  assert.equal(saved.story.accept, remote)
  await b.waitForFunction(
    (value) => document.querySelector('textarea[name=accept]')?.value === value,
    remote,
  )
  await a.context().setOffline(false)
  assert.equal((await client.context(id)).story.accept, remote)
  await a.waitForFunction(
    (value) => document.querySelector('textarea[name=accept]')?.value === value,
    remote,
  )
  assert.ok((await a.locator('.rDraft').textContent()).includes(local))
  console.log('Rascunho recuperado na aba após desconexão. A outra sessão recebeu o aceite vigente.')
  await a.getByText('Reaplicar rascunho', { exact: true }).click()
  await b.waitForFunction(
    (value) => document.querySelector('textarea[name=accept]')?.value === value,
    local,
  )
  assert.equal((await client.context(id)).story.accept, local)
  console.log('Reaplicação explícita confirmada em outro perfil e pela leitura pública.')
} finally {
  await browser.close()
  const final = await client.context(id)
  if ([remote, local].includes(final.story.accept))
    await client.updateAcceptance(id, final.revision, before.story.accept)
}
