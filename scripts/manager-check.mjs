// Integration test: never use an operator's registry or projects.
import { chromium } from 'playwright-core'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { metanoiaRuntime } from '../lib/projetos/metanoia-runtime.mjs'

const run = promisify(execFile),
  kit = fileURLToPath(new URL('../', import.meta.url))
const root = fs.mkdtempSync('/tmp/adl-check-'),
  home = path.join(root, 'h'),
  dest = path.join(root, 'r')
process.env.ADL_HOME = home
const { managerRequest } = await import('../lib/manager/manager.mjs')
const { wikiClient } = await import('../lib/wiki/wiki-client.mjs')
const req = createRequire(path.join(metanoiaRuntime(), 'server/package.json'))
const { Client } = await import(
  req.resolve('@modelcontextprotocol/sdk/client/index.js')
)
const { StdioClientTransport } = await import(
  req.resolve('@modelcontextprotocol/sdk/client/stdio.js')
)
async function command(dir, ...args) {
  const { stdout } = await run(process.execPath, [kit + 'adl.mjs', ...args], {
    env: { ...process.env, ADL_HOME: dir },
    timeout: 360000,
  })
  return JSON.parse(stdout)
}
const cli = (...a) => command(home, ...a),
  mgr = (...a) => cli('manager', ...a)
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms))
async function until(fn, label) {
  const start = Date.now()
  while (Date.now() - start < 16000) {
    if (await fn()) return
    await sleep(180)
  }
  throw Error('Sem confirmação: ' + label)
}
async function mcp(origin, fn) {
  const c = new Client({ name: 'r8-check', version: '1.0' })
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [kit + 'adl.mjs', 'wiki', 'mcp', origin],
    env: { ADL_HOME: home, METANOIA_DIR: metanoiaRuntime() },
  })
  try {
    await c.connect(transport)
    await fn(async (name, args) => {
      const r = await c.callTool({ name, arguments: args })
      if (r.isError) throw Error(r.content[0].text)
      return JSON.parse(r.content[0].text)
    })
  } finally {
    await c.close()
  }
}
const log = (...x) => console.log(...x)
let browser
async function cleanup(dir) {
  if (!fs.existsSync(path.join(dir, 'manager.json'))) return
  await command(dir, 'manager', 'iniciar')
  for (const p of (await command(dir, 'manager', 'status')).projetos) {
    await command(dir, 'projeto', 'parar', p.id)
  }
  await command(dir, 'manager', 'encerrar')
}
try {
  log('Registro temporário', root)
  const verify = await cli('projeto', 'verificar')
  assert.ok(verify.pronto)
  const entry = await mgr('iniciar')
  assert.equal(entry.projetos.length, 0)
  const model = await cli('projeto', 'modelo')
  for (const id of ['a', 'b', 'outra', 'copia', 'ruim'])
    fs.mkdirSync(path.join(root, id))
  for (const id of ['a', 'b']) {
    const file = path.join(root, id + '.json')
    fs.writeFileSync(
      file,
      JSON.stringify({
        ...model,
        visao: 'Oficina ' + id + '\n\n' + model.visao,
      }),
    )
    await cli(
      'projeto',
      'novo',
      'oficina-' + id,
      'Oficina ' + id,
      path.join(root, id),
      file,
    )
  }
  const [a, b] = (await mgr('status')).projetos
  const story = 'story-exibir-horario',
    origin = new URL(a.projeto).origin,
    review = new URL(a.revisao).origin,
    other = new URL(b.projeto).origin,
    link = origin + '/#p/' + story,
    foreign = other + '/#p/' + story
  const health = async () =>
    (await managerRequest('/__adl/health')).projects.find((p) => p.id === a.id)
  const alias = path.join(root, 'outra')
  await mgr('vincular', a.id, alias)
  assert.equal((await mgr('abrir', alias, '--story', story)).url, link)
  await mgr('vincular', b.id, alias)
  const before = fs.readFileSync(path.join(home, 'manager.json'), 'utf8')
  await assert.rejects(
    mgr('abrir', alias),
    (e) => e.stdout.includes(a.id) && e.stdout.includes(b.id),
  )
  assert.equal(before, fs.readFileSync(path.join(home, 'manager.json'), 'utf8'))
  assert.equal(
    (await mgr('abrir', alias, '--projeto', a.id, '--story', story)).url,
    link,
  )
  log('OK vínculos e escolha ambígua')
  await cli('projeto', 'parar', a.id)
  await cli('projeto', 'parar', b.id)
  await mgr('encerrar')
  assert.equal((await mgr('iniciar')).origem, entry.origem)
  browser = await chromium.launch({ channel: 'chrome' })
  const ctx = await browser.newContext(),
    p = await ctx.newPage()
  p.setDefaultTimeout(16000)
  const errors = []
  ctx.on('page', (q) => q.on('pageerror', (e) => errors.push(e.stack || e.message)))
  p.on('pageerror', (e) => errors.push(e.stack || e.message))
  const [x] = await Promise.all([cli('wiki', 'context', link), p.goto(link)])
  assert.equal(x.project, a.id)
  await p
    .locator('#rDrawer textarea[name=accept]')
    .waitFor({ state: 'attached' })
  assert.equal(p.url(), link)
  assert.equal((await health()).starts, 1)
  assert.equal(
    (await cli('projeto', 'status')).find((r) => r.id === b.id).estado,
    'parado',
  )
  log('OK partida única por navegador e CLI com B parada')
  const input = p.locator('#rDrawer textarea[name=accept]')
  const accept = 'Ao abrir a oficina A, vejo a confirmação de retirada até 18h.'
  await p.route('**/api/lab/pages', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 503, json: { error: 'Ensaio offline' } })
      : route.continue(),
  )
  await input.fill(accept)
  await p.locator('.rDraft summary').waitFor()
  await assert.rejects(
    cli('projeto', 'parar', a.id),
    /rascunho|salv|pendente|sincron/i,
  )
  assert.equal(await input.inputValue(), accept)
  await p.unroute('**/api/lab/pages')
  if (!(await p.locator('.rDraft button').first().isVisible()))
    await p.locator('.rDraft summary').click()
  await p.locator('.rDraft button').first().click()
  const wiki = wikiClient(origin)
  await until(
    async () => (await wiki.context(story)).story.accept === accept,
    'aceite salvo após falha',
  )
  await until(async () => {
    const h = await health()
    return h.tabs === 1 && !h.pending && !h.writes
  }, 'aba pronta')
  await cli('projeto', 'parar', a.id)
  await p
    .getByRole('button', { name: /Reabrir/ })
    .first()
    .waitFor()
  await p
    .getByRole('button', { name: /Reabrir/ })
    .first()
    .click()
  await input.waitFor({ state: 'attached' })
  assert.equal(await input.inputValue(), accept)
  assert.equal(p.url(), link)
  log('OK rascunho preservado, parada protegida e recarga')
  const peer = await ctx.newPage(),
    q = await ctx.newPage(),
    editor = (t) =>
      t
        .frameLocator('iframe.kbEditor')
        .first()
        .locator('[contenteditable=true]:visible')
        .first()
  const frames = []
  const open = async (t, u) => {
    t.on('websocket', (ws) => {
      if (ws.url().includes('/sync'))
        ws.on('framereceived', () => frames.push(u))
    })
    await t.goto(u + '/#p/visao')
    await editor(t).waitFor()
  }
  await Promise.all([open(p, origin), open(peer, review), open(q, other)])
  const marker = 'marcador-' + Date.now()
  await editor(p).click()
  await p.keyboard.press('ControlOrMeta+End')
  await p.keyboard.insertText(marker)
  await until(
    async () => (await editor(peer).innerText()).includes(marker),
    'WebSocket no segundo perfil',
  )
  assert.ok(!(await editor(q).innerText()).includes(marker))
  assert.equal(new Set(frames).size, 3)
  assert.equal(
    new Set(
      (await ctx.cookies())
        .filter((c) => c.name.startsWith('lab_'))
        .map((c) => c.domain),
    ).size,
    3,
  )
  await p.evaluate(() => localStorage.setItem('r8-check', 'a'))
  assert.equal(await q.evaluate(() => localStorage.getItem('r8-check')), null)
  const content = 'Anexo de teste ' + marker
  const blob = '/api/blob/' + createHash('sha256').update(content).digest('hex')
  const upload = await ctx.request.put(origin + blob, {
    headers: { Origin: origin, 'Content-Type': 'text/plain' },
    data: content,
  })
  assert.ok(upload.ok(), 'Anexo: ' + upload.status())
  assert.equal(await (await ctx.request.get(origin + blob)).text(), content)
  assert.equal((await ctx.request.get(other + blob)).ok(), false)
  const cookie = (await ctx.cookies(origin)).find((c) =>
    c.name.startsWith('lab_'),
  )
  const otherName = (await ctx.cookies(other)).find((c) =>
    c.name.startsWith('lab_'),
  ).name
  const replay = await fetch(other + '/api/lab/pages', {
    headers: { Origin: other, Cookie: otherName + '=' + cookie.value },
  })
  assert.equal(replay.status, 401)
  const cross = await ctx.request.post(other + '/api/lab/session', {
    headers: { Origin: origin },
  })
  assert.equal(cross.status(), 403)
  await until(async () => !(await health()).pending, 'confirmação do editor')
  log('OK WebSocket, edição colaborativa, origens e sessões')
  await ctx.close()
  await until(async () => !(await health()).tabs, 'fechamento das abas')
  const b0 = await cli('wiki', 'context', foreign)
  await mcp(review, async (call) => {
    const r = await call('adl_story_context', { story: link })
    assert.equal(r.story.accept, accept)
    await assert.rejects(
      call('adl_story_context', { story: foreign }),
      /origem|projeto/,
    )
    await assert.rejects(
      call('adl_update_acceptance', {
        story: foreign,
        revision: b0.revision,
        accept: 'incorreto',
      }),
      /origem|projeto/,
    )
    await call('adl_update_acceptance', {
      story: link,
      revision: r.revision,
      accept: accept + ' Confirmado.',
    })
  })
  const updated = await cli('wiki', 'context', link)
  assert.equal(updated.story.accept, accept + ' Confirmado.')
  assert.equal((await cli('wiki', 'context', foreign)).revision, b0.revision)
  const topicId = 'memoria-da-oficina'
  await wiki.objects({
    op: 'aplicar',
    project: a.id,
    revision: updated.revision,
    actions: [
      {
        op: 'criar',
        id: topicId,
        parent: 'investigacoes',
        kind: 'Investigação',
        data: { title: 'Memória' },
        markdown: 'Registro do ensaio.',
      },
      {
        op: 'ligar',
        id: story,
        target: topicId,
        name: 'Página de memória do trabalho',
      },
    ],
  })
  const v = await wiki.source(story, 'visao'),
    context = await wiki.context(story)
  const payload = {
    requestId: crypto.randomUUID(),
    revision: context.revision,
    topicId,
    result: 'Horário verificado.',
    limits: 'Uma oficina.',
    next: 'Revisar a data.',
    sources: [{ id: 'visao', version: v.version }],
  }
  fs.writeFileSync(path.join(root, 'checkpoint.json'), JSON.stringify(payload))
  const saved = await cli(
    'wiki',
    'checkpoint',
    link,
    path.join(root, 'checkpoint.json'),
  )
  await cli('projeto', 'parar', a.id)
  await cli('projeto', 'parar', b.id)
  await mgr('encerrar')
  await mgr('iniciar')
  await mcp(review, async (call) => {
    const r = await call('adl_story_context', { story: link })
    assert.equal(r.checkpoint.id, saved.id)
    assert.ok(
      (
        await call('adl_read_source', { story: link, source: saved.id })
      ).markdown.includes(payload.next),
    )
  })
  assert.equal(
    (
      await cli(
        'wiki',
        'context',
        (await mgr('abrir', alias, '--projeto', a.id, '--story', story)).url,
      )
    ).checkpoint.id,
    saved.id,
  )
  assert.equal((await cli('projeto', 'status')).length, 2)
  log('OK MCP e CLI, checkpoint depois do reinício e da troca de pasta')
  const zip = path.join(root, 'oficina.zip'),
    bad = path.join(root, 'ruim.zip')
  await cli('projeto', 'backup', a.id, zip)
  await command(dest, 'manager', 'iniciar')
  const restored = await command(
    dest,
    'projeto',
    'restaurar',
    zip,
    'copia',
    'Cópia',
    path.join(root, 'copia'),
  )
  const copied = restored.origem + '/#p/' + story
  assert.notEqual(copied, link)
  assert.equal(restored.projetoDeOrigem, a.id)
  const recovered = await command(dest, 'wiki', 'context', copied)
  const session = await fetch(restored.origem + '/api/lab/session', {
    method: 'POST',
    headers: { Origin: restored.origem },
  })
  const restoredBlob = await fetch(restored.origem + blob, {
    headers: { Cookie: session.headers.getSetCookie()[0].split(';')[0] },
  })
  assert.equal(await restoredBlob.text(), content)
  assert.equal(recovered.checkpoint.id, saved.id)
  const old = await command(
    dest,
    'wiki',
    'source',
    copied,
    'visao',
    '--checkpoint',
    saved.id,
  )
  assert.ok(old.text.includes(marker))
  fs.writeFileSync(bad, fs.readFileSync(zip).subarray(0, 120))
  await assert.rejects(
    command(
      dest,
      'projeto',
      'restaurar',
      bad,
      'ruim',
      'Truncada',
      path.join(root, 'ruim'),
    ),
  )
  assert.equal((await command(dest, 'projeto', 'status')).length, 1)
  assert.equal(
    (await command(dest, 'wiki', 'context', copied)).revision,
    recovered.revision,
  )
  assert.equal((await cli('wiki', 'context', link)).checkpoint.id, saved.id)
  assert.deepEqual(errors, [])
  log(
    'OK cópia em outra instalação, fonte histórica, arquivo truncado recusado',
  )
} catch (error) {
  console.error('Falha no percurso', error)
  throw error
} finally {
  await browser?.close()
  try {
    await cleanup(dest)
  } finally {
    await cleanup(home)
  }
  if (!process.env.ADL_KEEP_TEST)
    fs.rmSync(root, { recursive: true, force: true })
}
