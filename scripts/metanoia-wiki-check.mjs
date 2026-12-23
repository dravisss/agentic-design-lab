// Runs only against a disposable wiki-ensaio instance.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import { wikiClient } from '../lib/wiki/wiki-client.mjs'
import { metanoiaRuntime } from '../lib/projetos/metanoia-runtime.mjs'

const main = process.argv[2], peer = process.argv[3]
const root = fileURLToPath(new URL('../', import.meta.url))
const fork = metanoiaRuntime()
const requireFromFork = createRequire(resolve(fork, 'server/package.json'))
const load = (id) => import(pathToFileURL(requireFromFork.resolve(id)).href)
const [{ Client }, { StdioClientTransport }] = await Promise.all([
  load('@modelcontextprotocol/sdk/client/index.js'), load('@modelcontextprotocol/sdk/client/stdio.js'),
])
for (const origin of [main, peer])
  assert.equal((await wikiClient(origin).instance()).project, 'wiki-ensaio')
assert.equal(Number(new URL(main).port) ^ 1, Number(new URL(peer).port))

const story = 'story-retomada-recuperar-origem'
const otherStory = 'story-ensaio-outro-contexto'
const decision = 'decisao-necessidade-no-job'
const topic = 'memoria-da-story-de-necessidade'
const source = 'r3-prova-tecnica-vistas-e-atlas'
const link = main + '/#p/' + story
const cli = (op, ...args) => JSON.parse(execFileSync(process.execPath, [root + 'adl.mjs', 'wiki', op, ...args], { encoding: 'utf8' }))
async function request(path, body, cookie) {
  return fetch(main + path, {
    method: body ? 'POST' : 'GET',
    headers: { Origin: main, 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) },
    ...(body && { body: JSON.stringify(body) }),
  })
}
const session = await request('/api/lab/session', {})
assert.ok(session.ok)
const cookie = session.headers.getSetCookie()[0].split(';', 1)[0]
const pagesPath = '/api/lab/pages'
const edge = (id, name, target) => ({ id, name, target, type: 'relation', from: '', to: '' })
const page = (id, title, kind, area, parent, markdown, properties9, extra = {}) => ({
  id, title, kind, area, parent, markdown, properties9, ...extra,
  blocks: [{ id: id + '-corpo', type: 'body', title: '' }],
})
let graph = await (await request(pagesPath, null, cookie)).json()
if (!graph.pages.some((p) => p.id === story)) {
  const needed = [
    page(story, 'Recuperar a justificativa e as alternativas de uma escolha', 'Story', 'records', 'db-stories',
      'Ao retomar, abra a decisão e a evidência que a sustenta.',
      [edge('modelagem', 'Decisão de modelagem', decision)], {
        source: 'stories', accept: 'Identificar a escolha, a evidência verificável e o que segue em aberto.',
      }),
    page(decision, 'Manter a necessidade no Job', 'Decisão', 'product', 'produto',
      'A necessidade fica no Job. Hipóteses de uso ficam com a afirmação em dúvida. Reabra se dois Jobs precisarem da mesma Necessidade com revisão própria.', []),
    page(source, 'Prova técnica R3 · Jobs e Atlas', 'Investigação', 'library', 'investigacoes',
      'Galeria e lista abriram a mesma ficha de Job pelos filtros de Papel. A prova cobre a identidade da ficha.',
      [edge('decisao', 'Regra de domínio', decision)]),
  ]
  const seeded = await request(pagesPath, { revision: graph.revision, pages: [...graph.pages, ...needed] }, cookie)
  assert.equal(seeded.status, 200, await seeded.text())
}
graph = await (await request(pagesPath, null, cookie)).json()
if (!graph.pages.some((p) => p.id === topic)) {
  const memory = page(topic, 'Memória da Story', 'Investigação', 'library', 'investigacoes',
    'Espaço para checkpoints do ensaio.', [edge('decisao', 'Decisão vigente', decision)])
  const pages = graph.pages.map((p) => p.id === story ? {
    ...p, properties9: [...p.properties9,
      edge('wiki-work-topic', 'Página de memória do trabalho', topic),
      { id: 'wiki-work', type: 'text', name: 'Trabalho pendente', value: 'Leia a prova e deixe um checkpoint na memória.' }],
  } : p)
  const seeded = await request(pagesPath, { revision: graph.revision, pages: [...pages, memory] }, cookie)
  assert.ok(seeded.ok, await seeded.text())
}
const unauthenticated = await request('/api/lab/wiki/stories/' + story)
assert.equal(unauthenticated.status, 401)

const recommended = cli('skills', main, 'como documentar uma evidência na wiki')
assert.equal(recommended.recommended[0].skill, 'adl-memoria')
assert.match(cli('skill', main, 'adl-memoria').markdown, /próxim[ao]/i)
const context = cli('context', link)
assert.ok(context.topics.some(({ id }) => id === topic))
assert.equal(context.work.topic.id, topic)
assert.ok(context.sources.some(({ id }) => id === source))
const evidence = cli('source', link, source)
assert.match(evidence.markdown, /mesma ficha/i)

const body = {
  requestId: randomUUID(), revision: context.revision, topicId: topic,
  result: 'Galeria e lista abriram a mesma ficha de Job pelos filtros de Papel.',
  limits: 'O ensaio cobriu a identidade da ficha. Hipóteses de uso seguem abertas.',
  next: 'Procurar um episódio em que dois Jobs precisem compartilhar a mesma Necessidade e avaliar a regra vigente.',
  sources: [{ id: source, version: evidence.version }],
}
const sender = wikiClient(main)
const beforeDecision = (await (await request(pagesPath, null, cookie)).json()).pages.find((p) => p.id === decision)
await assert.rejects(sender.save(story, { ...body, sources: [{ id: source, version: '0'.repeat(64) }] }), /fonte mudou/i)
await assert.rejects(sender.save(story, { ...body, topicId: decision }), /página de memória indicada/i)
const saved = JSON.parse(execFileSync(process.execPath, [root + 'adl.mjs', 'wiki', 'checkpoint', link, '-'],
  { encoding: 'utf8', input: JSON.stringify(body) }))
const retried = await sender.save(story, body)
assert.equal(saved.id, retried.id)
await assert.rejects(sender.save(story, { ...body, result: 'Outro conteúdo' }), /chave.*usada/i)
await assert.rejects(sender.save(story, { ...body, requestId: randomUUID() }), /árvore mudou/i)
assert.equal((await sender.context(story)).checkpoint.id, saved.id)
const evidenceSnapshot = await request(saved.sources[0].versionPath, null, cookie)
assert.equal(evidenceSnapshot.status, 200)
assert.match((await evidenceSnapshot.json()).text, /mesma ficha/i)

graph = await (await request(pagesPath, null, cookie)).json()
if (!graph.pages.some((p) => p.id === otherStory)) {
  const unrelated = {
    id: otherStory, title: 'Story de outro contexto', area: 'records', parent: 'db-stories',
    kind: 'Story', source: 'stories', blocks: [],
  }
  const seeded = await request(pagesPath, { revision: graph.revision, pages: [...graph.pages, unrelated] }, cookie)
  assert.ok(seeded.ok, await seeded.text())
}
const wrongStory = await request('/api/lab/wiki/stories/' + otherStory + '/sources/' + saved.id, null, cookie)
assert.equal(wrongStory.status, 404)

const receiver = new Client({ name: 'verificador-adl-wiki', version: '1.0.0' })
const transport = new StdioClientTransport({
  command: process.execPath, args: [root + 'adl.mjs', 'wiki', 'mcp', peer],
  env: { ADL_WIKI_STORY: story, ADL_WIKI_SOURCES: [decision, source, topic].join(','),
    ...(process.env.METANOIA_DIR ? { METANOIA_DIR: process.env.METANOIA_DIR } : {}) },
})
async function tool(name, args) {
  const r = await receiver.callTool({ name, arguments: args })
  if (r.isError) throw Error(r.content[0].text)
  return JSON.parse(r.content[0].text)
}
try {
  await receiver.connect(transport)
  assert.equal((await receiver.listTools()).tools.length, 6)
  await assert.rejects(tool('adl_story_context', { story: otherStory }), /fora do escopo/i)
  assert.equal((await tool('adl_skills', { question: 'continuar uma story' })).recommended[0].skill, 'adl-retomar')
  const recovered = await tool('adl_story_context', { story: link })
  assert.equal(recovered.checkpoint.id, saved.id)
  assert.deepEqual(
    [recovered.checkpoint.result, recovered.checkpoint.limits, recovered.checkpoint.next],
    [body.result, body.limits, body.next],
  )
  assert.match((await tool('adl_read_source', { story: link, source })).markdown, /mesma ficha/i)
  const direct = await tool('adl_read_source', { story: link, source: recovered.checkpoint.id })
  assert.match(direct.markdown, /Limites e pendências/)
  assert.equal(direct.checkpoint.id, saved.id)
  assert.equal(direct.checkpoint.sources[0].snapshot, saved.sources[0].snapshot)
  const ready = await tool('adl_request_review', { story: link, checkpoint: recovered.checkpoint.id })
  assert.equal(ready.status, 'ready_for_review')
  assert.notEqual(ready.author, ready.requestedBy)
  assert.equal((await sender.context(story)).checkpoint.status, 'ready_for_review')
  graph = await (await request(pagesPath, null, cookie)).json()
  const pages = graph.pages.filter((p) => p.id === saved.id)
  assert.equal(pages.length, 1)
  assert.equal(pages[0].parent, topic)
  assert.ok(graph.pages.find((p) => p.id === story).properties9.some((p) => p.target === saved.id))
  assert.ok(graph.pages.find((p) => p.id === topic).properties9.some((p) => p.target === saved.id))
  assert.deepEqual(graph.pages.find((p) => p.id === decision), beforeDecision)
  assert.ok(pages[0].properties9.some((p) => p.target === source))
  console.log(JSON.stringify({ story: link, checkpoint: saved.url, author: ready.author, requestedBy: ready.requestedBy,
    checked: ['skills via CLI e MCP', 'evidência versionada', 'retomada pelo link', 'leitura direta do checkpoint',
      'checkpoint indisponível pela Story errada', 'autoria distinta', 'decisão preservada',
      'reenvio idempotente', 'revisão desatualizada rejeitada', 'versão de fonte divergente rejeitada'] }, null, 2))
} finally {
  await receiver.close()
}
