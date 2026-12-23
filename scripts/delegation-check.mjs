// End-to-end regression. All writes go to fresh disposable projects.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { metanoiaRuntime } from '../lib/projetos/metanoia-runtime.mjs'
import { managerFetch } from '../lib/manager/manager-fetch.mjs'
const D = fs.mkdtempSync('/tmp/adl-delegation-')
process.env.ADL_HOME = D + '/h'
delete process.env.ADL_DELEGATION
const kit = fileURLToPath(new URL('../', import.meta.url))
const { wikiClient } = await import('../lib/wiki/wiki-client.mjs')
const { taskRequest, delegatedClient } =
  await import('../lib/mcp/delegation-client.mjs')
const { registeredProjects, home } = await import('../lib/manager/manager-registry.mjs')
const cli = (...args) =>
  execFileSync(process.execPath, [kit + 'adl.mjs', ...args], {
    encoding: 'utf8',
    cwd: kit,
    timeout: 360000,
  })
console.log(D)
try {
  cli('manager', 'iniciar')
  fs.writeFileSync(D + '/p.json', cli('projeto', 'modelo'))
  for (const name of ['oficina', 'vizinha']) {
    fs.mkdirSync(D + '/' + name)
    fs.writeFileSync(
      D + '/' + name + '/AGENTS.md',
      'Preserve esta instrução.\n',
    )
    fs.writeFileSync(
      D + '/' + name + '.log',
      cli('projeto', 'novo', name, name, D + '/' + name, D + '/p.json'),
    )
  }
  const p = registeredProjects().find((i) => i.id === 'oficina'),
    origin = JSON.parse(fs.readFileSync(D + '/oficina.log')).origem,
    c = wikiClient(origin),
    story = 'story-exibir-horario',
    source = 'decisao-janela',
    topicId = 'memoria-retirada',
    link = origin + '/#p/' + story
  const task = (action, b = {}) =>
    taskRequest({ p, origin }, { story, action, ...b })
  const create = (label) =>
    task('create', { label, sources: [source], topicId })
  const actions = [
    {
      op: 'criar',
      id: source,
      parent: 'investigacoes',
      kind: 'Decisão',
      data: { title: 'Por quanto tempo segurar a furadeira?' },
      markdown:
        'A reserva dura duas horas. Descartamos reservar o dia inteiro porque uma retirada abandonada bloquearia os demais moradores.',
    },
    {
      op: 'criar',
      id: topicId,
      parent: 'investigacoes',
      kind: 'Investigação',
      data: { title: 'Memória da retirada' },
      markdown: 'Registro de trabalho da oficina.',
    },
    { op: 'ligar', id: story, target: source, name: 'Decisão' },
    {
      op: 'ligar',
      id: story,
      target: topicId,
      name: 'Página de memória do trabalho',
    },
  ]
  await c.objects({ op: 'aplicar', project: p.id, revision: 1, actions })
  const req = createRequire(metanoiaRuntime() + '/server/package.json')
  const { Client } = await import(
    req.resolve('@modelcontextprotocol/sdk/client/index.js')
  )
  const { StdioClientTransport } = await import(
    req.resolve('@modelcontextprotocol/sdk/client/stdio.js')
  )
  const neighbor = JSON.parse(fs.readFileSync(D + '/vizinha.log')).origem
  async function mcp(id, fn) {
    const cli = new Client({ name: 'Codex', version: '1' })
    try {
      await cli.connect(
        new StdioClientTransport({
          command: process.execPath,
          args: [
            kit + 'adl.mjs',
            'wiki',
            'mcp',
            id ? '--delegado' : '--pessoal',
          ],
          env: {
            ADL_HOME: home,
            ...(id ? { ADL_DELEGATION: id } : {}),
            METANOIA_DIR: metanoiaRuntime(),
          },
        }),
      )
      const names = (await cli.listTools()).tools.map((t) => t.name)
      console.log('MCP', names)
      if (id)
        assert(
          !names.includes('adl_objects') && !names.includes('adl_story_status'),
        )
      await fn(async (name, args) => {
        const r = await cli.callTool({ name, arguments: args })
        const text = r.content[0].text
        if (r.isError) throw Error(text)
        return JSON.parse(text)
      }, names)
    } finally {
      await cli.close()
    }
  }
  async function denied(fn, pattern = /./) {
    await assert.rejects(fn, (e) => {
      console.log('Recusa', e.message)
      return pattern.test(e.message)
    })
  }
  const accept =
    'Dada a reserva de uma furadeira às 14h, quando consulto onde e até quando retirar, vejo o balcão do bairro e o prazo das 16h do mesmo dia.'
  const revision = async () => (await c.context(story)).revision
  const grant = async (session) =>
    task('grant', { session, minutes: 15, revision: await revision() })
  const rev = await revision()
  const shared = D + '/compartilhada'
  fs.mkdirSync(shared)
  for (const project of ['oficina', 'vizinha'])
    cli('manager', 'vincular', project, shared)
  const registry = fs.readFileSync(home + '/manager.json', 'utf8')
  const raw = async (action, body) => {
    const { key } = JSON.parse(
      fs.readFileSync(home + '/' + p.storage + '/shell-generation.json'),
    )
    return managerFetch({ port: p.api, token: key }, '/api/lab/delegation', {
      method: 'POST',
      headers: { 'X-ADL-Generation': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ project: p.id, action, ...body }),
    })
  }
  await mcp(null, async (call) => {
    assert.equal(
      (await call('adl_discover', { folder: D + '/oficina' })).project,
      p.id,
    )
    await denied(() =>
      call('adl_discover', { folder: D + '/vizinha', story: link }),
    )
    await denied(() => call('adl_discover', { folder: shared }), /ambígua/)
    assert.equal(fs.readFileSync(home + '/manager.json', 'utf8'), registry)
    assert.equal(
      (await call('adl_discover', { story: link, intent: 'accept' })).method
        .skill,
      'adl-stories',
    )
    await call('adl_discover', { story: link })
    const r = await call('adl_story_context', { story: link })
    console.log(r.method)
    assert(JSON.stringify(r.method).includes('adl-retomar'))
  })
  await denied(() =>
    task('create', {
      label: 'Destino inválido',
      topicId: source,
      sources: [topicId],
    }),
  )
  const { id } = await create('Codex · teste integrado')
  process.env.ADL_DELEGATION = id
  const a = await delegatedClient()
  const { token } = JSON.parse(
    fs.readFileSync(home + '/delegations/' + id + '.json'),
  )
  const attempt = {
    token,
    story,
    accept,
    revision: rev,
    requestId: randomUUID(),
  }
  await denied(() => a.updateAcceptance(story, rev, accept, randomUUID()))
  await denied(() => a.source(story, 'visao'))
  await mcp(id, async (call, names) => {
    assert.equal(names.length, 4)
    await denied(() =>
      call('adl_story_context', { story: neighbor + '/#p/' + story }),
    )
  })
  assert.equal(
    (await raw('grant', { id, revision: rev, ttlSeconds: 1 })).status,
    200,
  )
  await new Promise((r) => setTimeout(r, 1100))
  assert.equal((await a.context(story)).delegation.state, 'expired')
  await denied(() => a.updateAcceptance(story, rev, accept, randomUUID()))
  await grant(id)
  for (const change of [
    { rule: 'x' },
    { status: 'x' },
    { story: 'story-outra' },
    { id: source },
    { project: 'vizinha' },
  ]) {
    const response = await raw('accept', { ...attempt, ...change })
    assert([403, 409].includes(response.status))
    console.log(Object.keys(change)[0], response.status)
  }
  const doc = (await c.objects({ op: 'ler', id: source })).object
  await c.objects({
    op: 'escrever',
    project: p.id,
    id: source,
    revision: rev,
    version: doc.version,
    mode: 'append',
    markdown: 'Verificar o limite exato no balcão.',
  })
  assert.equal(await revision(), rev)
  await denied(
    () => a.updateAcceptance(story, rev, accept, randomUUID()),
    /mudou/,
  )
  await grant(id)
  await denied(
    () => a.updateAcceptance(story, rev - 1, accept, randomUUID()),
    /revisão/i,
  )
  const before = await c.source(story, source)
  const req1 = { story: link, revision: rev, requestId: randomUUID(), accept }
  let receipt
  await mcp(id, async (call) => {
    const ctx = await call('adl_story_context', { story: link })
    assert.equal(ctx.delegation.state, 'granted')
    await call('adl_read_source', { story: link, source })
    receipt = await call('adl_update_acceptance', req1)
    assert.deepEqual(await call('adl_update_acceptance', req1), receipt)
    await denied(() =>
      call('adl_update_acceptance', { ...req1, accept: 'Outro' }),
    )
  })
  assert.equal((await a.context(story)).delegation.state, 'pending')
  const body = {
    receipt: receipt.id,
    requestId: randomUUID(),
    revision: receipt.revision,
    topicId,
    result:
      'Corrigi o exemplo de aceite. Agora uma reserva às 14h mostra o balcão e o prazo das 16h.',
    limits:
      'Só o planejamento foi alterado. A expiração automática ainda não foi testada.',
    next: 'Simular uma reserva sem retirada e conferir se a furadeira volta a ficar disponível às 16h.',
    sources: [{ id: source, version: before.version }],
  }
  await task('revoke', { session: id })
  await denied(() => a.save(story, body))
  await denied(() => a.context(story))
  assert.equal((await grant(id)).state, 'pending')
  let checkpoint
  await mcp(id, async (call, names) => {
    assert(!names.includes('adl_update_acceptance'))
    const save = (extra) =>
      call('adl_save_checkpoint', { story: link, ...body, ...extra })
    await denied(() => save({ receipt: randomUUID() }))
    checkpoint = await save()
    assert.deepEqual(await save(), checkpoint)
    await denied(() => save({ result: 'Outro resultado' }))
  })
  assert.equal((await a.context(story)).delegation.state, 'complete')
  assert.equal((await c.context(story)).checkpoint.id, checkpoint.id)
  assert.equal((await c.context(story)).story.accept, accept)
  assert.deepEqual(await c.source(story, source), before)
  assert.equal((await wikiClient(neighbor).context(story)).revision, 1)
  assert.equal(
    fs.readFileSync(D + '/oficina/AGENTS.md', 'utf8'),
    'Preserve esta instrução.\n',
  )
  const b = await create('Hermes · leitura')
  process.env.ADL_DELEGATION = b.id
  const reader = await delegatedClient()
  await denied(() =>
    reader.updateAcceptance(story, checkpoint.revision, accept, randomUUID()),
  )
  assert.equal(
    (await reader.source(story, source, checkpoint.id)).markdown,
    before.markdown,
  )
  fs.writeFileSync(
    D + '/result.json',
    JSON.stringify(
      { id, session: b.id, link, receipt, checkpoint, before },
      null,
      2,
    ),
  )
  console.log('Passagem', receipt.id, checkpoint.id, link)
  // Fault injection only in this throwaway cluster. Hide a snapshot without
  // changing its content or substituting the live document for history.
  const socket = path.join(home, p.storage, 'run')
  assert.equal(socket, D + '/h/project-oficina/run')
  const snapshot = checkpoint.sources[0].snapshot
  assert.match(snapshot, /^[0-9a-f-]{36}$/)
  const temp = randomUUID()
  const rename = (from, to) =>
    assert.match(
      execFileSync(
        'psql',
        [
          '-X',
          '-h',
          socket,
          '-p',
          String(p.pg),
          '-d',
          'adl_oficina',
          '-v',
          'ON_ERROR_STOP=1',
          '-c',
          "UPDATE doc_versions SET id='" + to + "' WHERE id='" + from + "'",
        ],
        { encoding: 'utf8' },
      ),
      /UPDATE 1/,
    )
  rename(snapshot, temp)
  try {
    await denied(
      () => reader.source(story, source, checkpoint.id),
      /indisponível/,
    )
    assert.equal((await reader.source(story, source)).version, before.version)
  } finally {
    rename(temp, snapshot)
  }
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(5000)
    page.on('pageerror', (e) => console.error(e.message))
    await page.goto(link)
    await page.locator('.rDelegate > summary').click()
    await page.getByText('Nova sessão de leitura', { exact: true }).click()
    await page.locator('.rDelegate [name=label]').fill('Teste do painel')
    await page.locator('[name=source][value=decisao-janela]').check()
    await page.locator('.rDelegate [name=topicId]').selectOption(topicId)
    for (const a of ['create', 'grant', 'inspect', 'revoke']) {
      const response = page.waitForResponse((r) =>
        r.url().includes('/__adl/delegation'),
      )
      await page
        .locator('[data-delegate=' + a + ']')
        .first()
        .click()
      const res = await response
      assert.equal(
        (await res.json()).state,
        {
          create: 'read',
          grant: 'granted',
          inspect: 'granted',
          revoke: 'revoked',
        }[a],
      )
      await page.waitForSelector('.rDelegate:not([aria-busy=true])')
    }
  } finally {
    await browser.close()
  }
} finally {
  delete process.env.ADL_DELEGATION
  for (const p of registeredProjects()) cli('projeto', 'parar', p.id)
  cli('manager', 'encerrar')
  fs.rmSync(D, { recursive: true, force: true })
}
