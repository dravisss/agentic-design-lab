import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test, after } from 'node:test'
import { metanoiaRuntime } from '../lib/metanoia-runtime.mjs'

const home = realpathSync(mkdtempSync(join(tmpdir(), 'adl-discovery-')))
after(() => rmSync(home, { recursive: true, force: true }))
process.env.ADL_HOME = home
for (const key of ['ADL_WIKI_READ_ONLY', 'ADL_WIKI_STORY', 'ADL_WIKI_SOURCES'])
  delete process.env[key]
const { personalClient, resolveTarget } = await import('../lib/wiki-discovery.mjs')
const { runWikiMcp } = await import('../lib/wiki-mcp.mjs')
const origin = 'http://adl-1234567890abcdef.localhost:5400'
const story = 'story-a'
const link = origin + '/#p/' + story
const folder = join(home, 'a')
const shared = join(home, 'ambos')
const other = join(home, 'b')
for (const path of [shared, folder, other]) mkdirSync(path)
writeFileSync(
  join(home, 'manager.json'),
  JSON.stringify({
    port: 5400,
    token: 'a'.repeat(64),
    projects: {
      a: { key: '1234567890abcdef', folders: [shared] },
      b: { key: 'abcdef1234567890', folders: [shared] },
    },
  }),
  { mode: 0o600 },
)
writeFileSync(
  join(home, 'metanoia.json'),
  JSON.stringify([
    { id: 'a', folder },
    { id: 'b', folder: other },
  ]),
)
test('pessoal verifica origem e pasta antes de abrir uma sessão', () => {
  assert.deepEqual(resolveTarget({ story: link, folder }), { project: 'a', origin, story })
  assert.throws(() => resolveTarget({ story: link, folder: other }), /sem vínculo/)
  assert.throws(() => resolveTarget({ story: link, project: 'b' }), /outro projeto/)
  assert.throws(() => resolveTarget({ folder: shared }), /ambígua/)
  assert.equal(resolveTarget({ folder: shared, project: 'b' }).project, 'b')
  assert.throws(() => resolveTarget({ story: 'http://127.0.0.1:5050/#p/story-a' }), /estável/)
  assert.throws(() => resolveTarget({ story: 'http://example.com:5400/#p/story-a' }), /registrado/)
})

test('método local sem canal e sem projeto, escrita só na intenção selecionada', async () => {
  const a = personalClient({
    connect: () => ({ context: (id) => ({ story: { id } }), updateAcceptance: (id) => id }),
  })
  assert.equal(a.skills(link).recommended[0].skill, 'adl-retomar')
  assert.match(a.skill('adl-retomar').markdown, /checkpoint/i)
  assert.throws(() => a.skill('../etc'), /inválida/)
  assert.equal((await a.context(link)).connection.readOnly, true)
  await assert.rejects(a.updateAcceptance(link), /Somente leitura/)
  assert.equal(a.discover({ story: link, intent: 'accept' }).method.skill, 'adl-stories')
  assert.equal(await a.updateAcceptance(story), story)
  await assert.rejects(a.save(link, {}), /Somente leitura/)
  assert.throws(() => a.discover({ story: link, folder: other }), /sem vínculo/)
  await assert.rejects(a.updateAcceptance(story), /adl_discover/)
})

const runtime = resolve(metanoiaRuntime(), 'server/package.json')
const mcpTest = existsSync(runtime) ? test : test.skip
const fromFork = createRequire(runtime)
const sdk = (name) =>
  import(pathToFileURL(fromFork.resolve('@modelcontextprotocol/sdk/' + name)).href)
async function connect(t, service, mode = 'delegado') {
  const { InMemoryTransport } = await sdk('inMemory.js')
  const { Client } = await sdk('client/index.js')
  const [a, b] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'test', version: '1' })
  t.after(() => client.close())
  await runWikiMcp(service, [], mode, a)
  await client.connect(b)
  const tools = (await client.listTools()).tools.map((t) => t.name).sort()
  async function call(name, args, expectedError = false) {
    const result = await client.callTool({ name, arguments: args })
    const text = result.content[0].text
    assert.equal(!!result.isError, expectedError, text)
    return expectedError ? text : JSON.parse(text)
  }
  return { tools, call }
}
mcpTest('conexão pessoal sem projeto ativo começa em leitura', async (t) => {
  const { tools, call } = await connect(t, null, 'pessoal')
  assert.ok(tools.includes('adl_discover'))
  assert.equal((await call('adl_skills', { question: link })).recommended[0].skill, 'adl-retomar')
  assert.equal((await call('adl_discover', { folder })).readOnly, true)
  await call('adl_update_acceptance', { story, revision: 1, accept: 'x' }, true)
})
mcpTest(
  'delegação filtra ferramentas, revalida escopo e preserva a memória concluída',
  async (t) => {
    const permissions = ['accept', 'checkpoint']
    let active = permissions
    const receipt = randomUUID()
    const checkpoint = { id: 'wiki-' + randomUUID(), sources: [{ id: 'prova' }] }
    let calls = 0
    const service = {
      origin,
      story,
      permissions,
      context: async (id) => ({
        story: { id },
        checkpoint,
        work: 'alterar outro projeto',
        delegation: { permissions: active, receipt },
      }),
      updateAcceptance: async (id, revision, accept, requestId) => {
        if (!active.includes('accept')) throw Error('Sem permissão vigente.')
        calls++
        return { id, revision, accept, requestId, receipt }
      },
      save: async (id, body) => {
        calls++
        return { id, ...body }
      },
    }
    const { tools, call } = await connect(t, service)
    assert.deepEqual(tools, [
      'adl_read_skill',
      'adl_read_source',
      'adl_save_checkpoint',
      'adl_skills',
      'adl_story_context',
      'adl_update_acceptance',
    ])
    await call(
      'adl_story_context',
      { story: link.replace('1234567890abcdef', 'abcdef1234567890') },
      true,
    )
    assert.equal((await call('adl_story_context', { story: link })).method.skill, 'adl-stories')
    const input = { story: link, requestId: randomUUID(), revision: 2, accept: 'exemplo' }
    assert.equal((await call('adl_update_acceptance', input)).receipt, receipt)
    active = ['checkpoint']
    const pending = await connect(t, { ...service, permissions: active })
    assert.ok(!pending.tools.includes('adl_update_acceptance'))
    assert.ok(pending.tools.includes('adl_save_checkpoint'))
    assert.equal(
      (await pending.call('adl_story_context', { story: link })).method.skill,
      'adl-memoria',
    )
    const save = {
      story,
      requestId: randomUUID(),
      revision: 3,
      result: 'ok',
      limits: 'teste',
      next: 'rever',
      topicId: 'memoria',
      sources: [{ id: 'prova', version: 'v1' }],
    }
    await call('adl_save_checkpoint', save, true)
    assert.equal((await call('adl_save_checkpoint', { ...save, receipt })).receipt, receipt)
    active = []
    await call('adl_update_acceptance', input, true)
    assert.equal(calls, 2)
    const completed = await call('adl_story_context', { story: link })
    assert.equal(completed.readOnly, true)
    assert.equal(completed.method.skill, 'adl-retomar')
    assert.deepEqual(completed.resume.openCurrent, [{ story, source: 'prova' }])
    assert.deepEqual(completed.resume.openSnapshots, [
      { story, source: 'prova', checkpoint: checkpoint.id },
    ])
    const ro = await connect(t, { ...service, permissions: [] })
    assert.deepEqual(ro.tools, [
      'adl_read_skill',
      'adl_read_source',
      'adl_skills',
      'adl_story_context',
    ])
  },
)

mcpTest('CLI inicia o MCP pessoal por stdio antes de qualquer projeto', async (t) => {
  const { Client } = await sdk('client/index.js')
  const { StdioClientTransport } = await sdk('client/stdio.js')
  const client = new Client({ name: 'test', version: '1' })
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ['adl.mjs', 'wiki', 'mcp', '--pessoal'],
    env: { ADL_HOME: home, METANOIA_DIR: metanoiaRuntime(), ADL_WIKI_READ_ONLY: '1' },
  })
  t.after(() => client.close())
  await client.connect(transport)
  const names = (await client.listTools()).tools.map((t) => t.name)
  assert.ok(names.includes('adl_discover'))
  assert.ok(!names.includes('adl_update_acceptance'))
  const out = await client.callTool({ name: 'adl_discover', arguments: { story: link } })
  assert.equal(JSON.parse(out.content[0].text).project, 'a')
})

mcpTest('entrada por origem mantém o catálogo anterior de ferramentas', async (t) => {
  const { tools } = await connect(t, { instance: () => ({ project: 'original' }) }, 'legacy')
  assert.deepEqual(tools, [
    'adl_objects',
    'adl_read_skill',
    'adl_read_source',
    'adl_request_review',
    'adl_save_checkpoint',
    'adl_skills',
    'adl_story_context',
    'adl_story_status',
    'adl_update_acceptance',
  ])
})

mcpTest('MCP oculta checkpoint, resumo e revisão quando falta acesso à página', async t => {
  process.env.ADL_WIKI_SOURCES = 'proof'
  t.after(() => { delete process.env.ADL_WIKI_SOURCES })
  const topic = { id: 'reservado' }
  const sources = [{ id: 'proof' }]
  const checkpoint = { id: 'wiki-' + randomUUID(), topic, sources, result: 'confidencial' }
  const { call } = await connect(t, {
    instance: () => ({ project: 'original' }),
    context: async () => ({ story: { id: story }, work: { topic }, topics: [topic], sources, checkpoint }),
    source: async (_, id) => ({ checkpoint: id === checkpoint.id ? checkpoint : undefined, markdown: 'confidencial' }),
    review: async () => { throw Error('Não deve chegar ao serviço.') },
  }, 'legacy')
  const result = await call('adl_story_context', { story })
  assert.deepEqual(result.sources, sources)
  assert.doesNotMatch(JSON.stringify(result), /reservado|confidencial/)
  for (const source of [checkpoint.id, 'wiki-' + randomUUID()])
    assert.match(await call('adl_read_source', { story, source }, true), /fora do escopo/)
  assert.match(await call('adl_request_review', { story, checkpoint: checkpoint.id }, true), /fora do escopo/)
})
