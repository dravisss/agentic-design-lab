import { spawnSync } from 'node:child_process'
import { acquire } from '../lib/equipe/room.mjs'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { serveTeam } from '../lib/equipe/server.mjs'
import { equipeRequest } from '../lib/equipe/client.mjs'

async function lab(t) {
  const story = {
    id: 'reserva',
    source: 'stories',
    docId: 'doc1',
    title: 'Reservar',
    accept: 'Anterior',
    rule: 'Somente uma confirmação',
    properties9: [
      { type: 'relation', target: 'private', name: 'Nota confidencial' },
    ],
    blocks: [],
    note: 'Nota confidencial',
  }
  const proof = { id: 'prova', docId: 'doc2', title: 'Prova', blocks: [] }
  let revision = 4
  let pages = [
    story,
    proof,
    { id: 'private', title: 'Nota confidencial', blocks: [] },
  ]
  let concurrent = false
  const s = createServer(async (req, res) => {
    const send = (body, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(body))
    }
    if (req.url === '/version')
      return send({ project: 'flora', version: 'ensaio' })
    if (req.url === '/api/lab/session') {
      res.setHeader('Set-Cookie', 'session=test')
      return send({})
    }
    if (req.headers.cookie !== 'session=test') return send({}, 403)
    if (req.url.startsWith('/api/docs/'))
      return send({
        markdown: req.url.startsWith('/api/docs/doc2/')
          ? 'Prova compartilhada'
          : 'Nota confidencial',
      })
    if (req.url !== '/api/lab/pages') return send({}, 404)
    if (req.method === 'POST') {
      let data = ''
      for await (const chunk of req) data += chunk
      const incoming = JSON.parse(data)
      if (concurrent) {
        revision++
        concurrent = false
      }
      if (incoming.revision !== revision)
        return send({ error: 'Outro autor salvou.' }, 409)
      pages = incoming.pages
      revision++
    }
    send({ pages, revision })
  }).listen(0, '127.0.0.1')
  await once(s, 'listening')
  t.after(() => s.close())
  return {
    link: 'http://127.0.0.1:' + s.address().port + '/#p/reserva',
    story: () => pages[0],
    simulateRace: () => {
      concurrent = true
    },
  }
}

test('sala da equipe preserva recorte, valida a revisão, resolve concorrência e revoga sessões abertas', async (t) => {
  const project = await lab(t)
  const dir = mkdtempSync(join(tmpdir(), 'adl-room-'))
  const opts = { link: project.link, dir, sourceIds: ['prova'] }
  let svc = await serveTeam(opts)
  t.after(async () => {
    if (svc.server.listening) {
      const closing = once(svc.server, 'close')
      svc.close()
      await closing
    }
    rmSync(dir, { recursive: true, force: true })
  })
  const admin = JSON.parse(readFileSync(join(dir, 'owner.json'))).token
  const call = (token, op = 'contexto', body) =>
    equipeRequest(svc.origin, token, '/api/' + op, body)
  const designer = await call(admin, 'convidar', {
    role: 'designer',
    name: 'Ana',
  })
  const agent = await call(admin, 'convidar', { role: 'agent', name: 'Agente' })
  const reader = await call(admin, 'convidar', {
    role: 'reader',
    name: 'Leitor',
  })
  const ctx = await call(designer.token)
  assert.equal(ctx.sources[0].markdown, 'Prova compartilhada')
  assert.doesNotMatch(
    JSON.stringify(ctx),
    /confidencial|private|invites|doc1|session=test/,
  )
  assert.equal(ctx.actor.id, designer.actor.id)
  const prop = {
    field: 'accept',
    text: 'Sugestão',
    baseVersion: ctx.story.version,
    id: 'proposta-1',
  }
  for (const token of [agent.token, reader.token])
    await assert.rejects(call(token, 'sugestoes', prop), { status: 403 })
  await assert.rejects(
    call(designer.token, 'convidar', { role: 'agent', name: 'Outro' }),
    { status: 403 },
  )
  await assert.rejects(
    call(admin, 'convidar', { role: 'owner', name: 'Outro' }),
    { status: 400 },
  )
  const analysis = await call(agent.token, 'sugestoes', {
    ...prop,
    id: 'parecer-1',
    field: 'analysis',
  })
  assert.equal(analysis.actor.delegatedBy, 'Responsável')
  assert.equal(
    (await call(designer.token)).suggestions[0].actor.id,
    agent.actor.id,
  )
  const [a, b] = await Promise.all([
    call(designer.token, 'sugestoes', prop),
    call(designer.token, 'sugestoes', prop),
  ])
  assert.deepEqual(a, b)
  await assert.rejects(
    call(designer.token, 'sugestoes', { ...prop, text: 'Outro' }),
    { status: 409 },
  )
  const other = { ...prop, id: 'proposta-2', text: 'Alternativa' }
  await call(admin, 'sugestoes', other)
  assert.equal(project.story().accept, 'Anterior')
  const decision = { id: prop.id, version: prop.baseVersion, action: 'accept' }
  await assert.rejects(call(designer.token, 'revisar', decision), {
    status: 403,
  })
  project.simulateRace()
  await assert.rejects(call(admin, 'revisar', decision), { status: 409 })
  assert.equal(project.story().accept, 'Anterior')
  await call(admin, 'revisar', decision)
  assert.equal(project.story().accept, 'Sugestão')
  const current = await call(designer.token)
  assert.equal(current.suggestions.at(-1).state, 'conflito')
  assert.equal(current.suggestions.at(-1).baseText, 'Anterior')
  const merge = { ...decision, id: other.id, version: current.story.version }
  await assert.rejects(call(admin, 'revisar', merge), { status: 409 })
  await call(admin, 'revisar', { ...merge, text: 'Combinação' })
  assert.equal(project.story().accept, 'Combinação')
  const final = await call(designer.token)
  const pending = fetch(
    svc.origin + '/api/alteracoes?desde=' + final.revision,
    { headers: { Authorization: 'Bearer ' + designer.token } },
  )
  await call(admin, 'revogar', { id: designer.actor.id })
  assert.equal((await pending).status, 403)
  await assert.rejects(call(designer.token), { status: 403 })
  await assert.rejects(call(designer.token, 'sugestoes', prop), { status: 403 })
  assert.equal((await call(admin)).suggestions[1].actor.id, designer.actor.id)
  const closed = once(svc.server, 'close')
  svc.close()
  await closed
  await assert.rejects(serveTeam({ ...opts, sourceIds: [] }), /outro recorte/)
  svc = await serveTeam(opts)
  await assert.rejects(call(designer.token), { status: 403 })
  assert.equal((await call(agent.token)).suggestions.length, 3)
  assert.equal((await call(agent.token)).story.accept, 'Combinação')
})

test('sala exige TLS fora de loopback e rejeita credenciais em URLs', async () => {
  await assert.rejects(serveTeam({ host: '0.0.0.0' }), /HTTPS/)
  for (const origin of [
    'http://equipe.example',
    'https://user:pass@equipe.example',
  ]) {
    await assert.rejects(
      equipeRequest(origin, 'a'.repeat(43), '/api/contexto'),
      /HTTPS/,
    )
  }
})

test('memória compartilhada exige tópico e todas as provas e nunca promove uma decisão antiga', async () => {
  const { teamMemory } = await import('../lib/equipe/memory.mjs')
  const { teamContext } = await import('../lib/equipe/mcp.mjs')
  const proposal = (id, sources, status = 'accepted') => ({
    id,
    status,
    topic: { id: 'decisao' },
    observations: sources.map((id) => ({
      observed: 'Resultado de ' + id,
      source: { id, markdown: 'corpo histórico privado' },
    })),
  })
  const history = ['antiga', 'atual'].map((id) => ({
    id,
    proposalId: id,
    decision: id,
    action: 'accepted',
  }))
  const data = {
    proposals: [
      proposal('antiga', ['teste']),
      proposal('atual', ['prova1', 'prova2']),
      proposal('futura', ['teste'], 'pending'),
    ],
    history,
    current: history[1],
    impacts: [],
    pending: [],
  }
  const select = (...ids) =>
    teamMemory(
      data,
      ids.map((id) => ({ id })),
    )
  assert.equal(select('prova1', 'prova2').history.length, 0)
  const partial = select('decisao', 'teste', 'prova1')
  assert.equal(partial.current, null)
  assert.deepEqual(
    partial.history.map((x) => x.id),
    ['antiga'],
  )
  assert.doesNotMatch(
    JSON.stringify(partial),
    /atual|futura|histórico privado|prova2/,
  )
  const granted = select('decisao', 'teste', 'prova1', 'prova2')
  assert.equal(granted.current.id, 'atual')
  assert.equal(granted.proposals.length, 2)
  const markdown = 'Documento real. '.repeat(4000)
  const ctx = {
    actor: { role: 'agent' },
    project: 'lab',
    story: { id: 's', version: 'v' },
    sources: [{ id: 'a', title: 'Documento', markdown }],
    suggestions: [],
    memory: granted,
  }
  assert.ok(JSON.stringify(teamContext(ctx)).length < 1500)
  let offset = 0,
    raw = ''
  do {
    const page = teamContext(ctx, { sourceId: 'a', offset })
    raw += page.content
    assert.ok(page.content.length <= 1600)
    offset = page.nextOffset
  } while (offset)
  assert.equal(raw, markdown)
  assert.throws(() => teamContext(ctx, { sourceId: 'privado' }), /disponível/)
})

test('reinício recupera apenas PID comprovadamente morto e protege processo vivo ou incerto', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'adl-lock-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const path = join(dir, 'servidor.pid')
  writeFileSync(path, 'inválido')
  assert.throws(() => acquire(dir), /PID incerto/)
  const stopped = spawnSync(process.execPath, ['-e', 'process.exit(0)'])
  assert.equal(stopped.status, 0)
  writeFileSync(path, String(stopped.pid))
  const release = acquire(dir)
  assert.throws(() => acquire(dir), /Sala já aberta/)
  assert.equal(readFileSync(path, 'utf8'), String(process.pid))
  release()
})

test('erro ao iniciar com fonte inválida permite corrigir o recorte na mesma pasta vazia', async (t) => {
  const project = await lab(t)
  const dir = mkdtempSync(join(tmpdir(), 'adl-failed-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  await assert.rejects(
    serveTeam({ dir, link: project.link, sourceIds: ['ausente'] }),
  )
  const room = await serveTeam({
    dir,
    link: project.link,
    sourceIds: ['prova'],
  })
  const done = once(room.server, 'close')
  room.close()
  await done
})
