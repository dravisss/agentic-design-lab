import { test } from 'node:test'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { openCopies } from '../lib/sync/store.mjs'
import { syncMcp } from '../lib/sync/mcp.mjs'
import { authorizedSources } from '../lib/sync/sources.mjs'
import { metanoiaRuntime } from '../lib/projetos/metanoia-runtime.mjs'
const token = 's'.repeat(43)
const scope = {
  project: 'studio-flora',
  story: { id: 'story-reserva', version: 'v1', accept: 'Reservar às 18h' },
  actor: { id: 'ana', role: 'designer', name: 'Ana' },
  suggestions: [],
}
function temp(t) {
  const h = mkdtempSync(join(tmpdir(), 'adl-sync-'))
  t.after(() => rmSync(h, { recursive: true, force: true }))
  return h
}
test('o recorte não segue relações e verifica os anexos pelo hash', async () => {
  const bytes = Buffer.from('Versão original'),
    hash = createHash('sha256').update(bytes).digest('hex')
  const story = {
    id: 'story',
    properties9: [
      { type: 'relation', target: 'doc', name: 'Decisão' },
      { type: 'relation', target: 'privado', name: 'Segredo' },
    ],
  }
  const object = {
    id: 'doc',
    title: 'Agenda',
    version: '1',
    markdown: 'Horário',
    parent: 'privado',
    blocks: [
      { id: 'html', type: 'html', filename: 'exemplo.html', url: '/api/blob/' + hash },
      { id: 'bad', type: 'image', url: '/api/blob/' + '0'.repeat(64) },
      { id: 'link', type: 'video', url: 'https://example.invalid/video' },
    ],
  }
  const received = await authorizedSources(
    { story, project: scope.project, sourceIds: ['doc'] },
    {
      async objects({ id }) {
        assert.equal(id, 'doc')
        return { object, project: scope.project }
      },
      async readAttachment() {
        return bytes
      },
    },
  )
  assert.deepEqual(received.links, [{ from: 'story', to: 'doc', name: 'Decisão' }])
  assert.deepEqual(
    received.attachments.map((x) => x.available),
    [true, false, false],
  )
  assert.equal(Buffer.from(received.attachments[0].base64, 'base64').toString(), 'Versão original')
  assert.doesNotMatch(JSON.stringify(received), /privado|example.invalid|Segredo/)
})
test('a fila sobrevive à reabertura, mantém o autor e confirma o envio perdido uma única vez', async (t) => {
  const h = temp(t),
    s = openCopies(h)
  s.prepare('corte', 'https://team.example', token, scope)
  const op = s.draft('corte', { field: 'accept', text: 'Manter 18h' }).queue[0]
  assert.throws(() => s.draft('corte', { field: 'accept', text: 'Sobrepor', id: op.id }), /mudou/)
  assert.deepEqual(openCopies(h).read('corte').queue, [op])
  assert.equal(readFileSync(join(h, 'sync', 'copies.sqlite')).includes(Buffer.from(token)), false)
  const server = structuredClone(scope)
  server.story = { ...scope.story, version: 'v2', accept: 'Trocar para 19h' }
  let sent = 0
  const request = async (origin, credit, path, body) => {
    if (path === '/api/contexto') return server
    sent++
    server.suggestions.push({ ...body, actor: scope.actor, state: 'conflito' })
    throw Error('Caiu entre escrita e resposta')
  }
  await assert.rejects(s.refresh('corte', token, request, true), /Caiu/)
  assert.equal(s.read('corte').queue[0].state, 'envio incerto')
  assert.throws(
    () => s.cancel('corte', { copyId: s.read('corte').copyId, id: op.id, previous: op.text }),
    /mudou/,
  )
  const fresh = await openCopies(h).refresh('corte', token, request, true)
  assert.equal(sent, 1)
  assert.equal(fresh.conflicts, 1)
  assert.equal(fresh.queue[0].baseVersion, 'v1')
  assert.equal(fresh.context.story.version, 'v2')
  server.suggestions[0].state = 'aceita'
  assert.equal((await s.refresh('corte', token, request)).queue[0].state, 'aceita')
})
test('reconexão recusa outra identidade, convite revogado e troca silenciosa de recorte', async (t) => {
  const s = openCopies(temp(t))
  s.prepare('reserva', 'https://team.example', token, scope)
  s.draft('reserva', { field: 'rule', text: 'Revisar' })
  await assert.rejects(
    s.refresh('reserva', 'token-diferente', () => assert.fail('chamou o servidor')),
    /não corresponde/,
  )
  await assert.rejects(
    s.refresh('reserva', token, async () => ({ ...scope, project: 'outro' }), true),
    /diferente/,
  )
  let calls = 0
  await assert.rejects(
    s.refresh(
      'reserva',
      token,
      async () => {
        calls++
        throw Object.assign(Error('recusado'), { status: 403 })
      },
      true,
    ),
    /recusado/,
  )
  assert.equal(calls, 1)
  const current = s.read('reserva')
  assert.equal(current.revoked, true)
  assert.equal(current.pending, 1)
  assert.equal(current.context.project, scope.project)
  assert.throws(() => s.draft('reserva', { field: 'rule', text: 'X' }), /revogado/)
  assert.equal(s.discard('reserva').removed, true)
})
const runtime = resolve(metanoiaRuntime(), 'server/package.json')
const sdk = (name) =>
  import(pathToFileURL(createRequire(runtime).resolve('@modelcontextprotocol/sdk/' + name)).href)
test(
  'MCP só lê a cópia indicada e acrescenta análise offline sem permissão de publicação',
  { skip: !existsSync(runtime) },
  async (t) => {
    const s = openCopies(temp(t))
    s.prepare('ana', 'https://team.example', token, {
      ...scope,
      sources: [{ id: 'decisao', title: 'Decisão', markdown: 'X'.repeat(4000), version: 'vv' }],
      memory: {
        current: { proposalId: 'p', decision: 'Manter 45 minutos' },
        proposals: [{ id: 'p', observations: [{ source: { id: 'decisao', version: 'vv' } }] }],
      },
    })
    const { InMemoryTransport } = await sdk('inMemory.js')
    const { Client } = await sdk('client/index.js')
    const [a, b] = InMemoryTransport.createLinkedPair()
    const client = new Client({ name: 'test', version: '1' })
    t.after(() => client.close())
    await syncMcp(s, 'ana', a)
    await client.connect(b)
    assert.deepEqual((await client.listTools()).tools.map((x) => x.name).sort(), [
      'adl_read_skill',
      'adl_skills',
      'adl_sync_ler',
      'adl_sync_sugerir',
    ])
    const read = async (args) =>
      JSON.parse((await client.callTool({ name: 'adl_sync_ler', arguments: args })).content[0].text)
    const brief = await read({})
    assert.deepEqual(brief.memory.current.evidence, ['decisao'])
    assert.equal(brief.sources[0].id, 'decisao')
    assert.equal(JSON.stringify(brief).includes('X'.repeat(1000)), false)
    const page = await read({ source: 'decisao' })
    assert.equal(page.nextOffset, 1900)
    assert.equal((await read({ source: 'decisao', offset: page.nextOffset })).offset, 1900)
    assert.equal(
      JSON.parse((await read({ section: 'memory' })).text).current.decision,
      'Manter 45 minutos',
    )
    const result = await client.callTool({
      name: 'adl_sync_sugerir',
      arguments: { text: 'Conferir tempo de serviço', field: 'accept' },
    })
    assert.equal(JSON.parse(result.content[0].text).field, 'analysis')
    assert.equal(s.read('ana').context.story.accept, scope.story.accept)
    s.discard('ana')
    s.prepare('ana', 'https://team.example', token, scope)
    assert.equal((await client.callTool({ name: 'adl_sync_ler', arguments: {} })).isError, true)
  },
)

test('só os objetos editáveis aceitam propostas de conteúdo e relações', (t) => {
  const store = openCopies(temp(t))
  const context = {
    ...scope,
    sources: [
      { id: 'prova', source: null, version: 'p', markdown: 'Prova' },
      { id: 'vizinha', source: 'stories', version: 's', accept: 'Aceite antes' },
      { id: 'roteiro', source: null, version: 'r', markdown: 'Roteiro antes' },
    ],
    editableIds: ['vizinha', 'roteiro'],
  }
  store.prepare('equipe', 'https://team.example', token, context)
  const draft = (targetId, field, text) =>
    store.draft('equipe', { targetId, field, text }).queue.at(-1)
  assert.throws(() => draft('prova', 'document', 'Outro conteúdo'), /editável/)
  assert.throws(() => draft('vizinha', 'document', 'Outro conteúdo'), /documento/)
  assert.throws(
    () => draft('roteiro', 'link', JSON.stringify({ name: 'Alvo', target: 'desconhecido' })),
    /autorizado/,
  )
  assert.equal(draft('vizinha', 'accept', 'Novo teste').baseVersion, 's')
  assert.equal(draft('roteiro', 'document', 'Novo roteiro').baseText, 'Roteiro antes')
  assert.equal(
    draft('roteiro', 'html', JSON.stringify({ title: 'Exemplo', html: '<div>ok</div>' })).targetId,
    'roteiro',
  )
  assert.equal(
    draft('roteiro', 'link', JSON.stringify({ target: 'prova', name: 'Validar' })).field,
    'link',
  )
})
