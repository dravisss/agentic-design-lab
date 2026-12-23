import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { wikiClient } from '../lib/wiki-client.mjs'

test('wiki aceite --help shows the public usage without a Story link', () => {
  const cli = new URL('../adl.mjs', import.meta.url)
  const output = execFileSync(process.execPath, [fileURLToPath(cli), 'wiki', 'aceite', '--help'], { encoding: 'utf8' })
  assert.match(output, /ARQUIVO-TEXTO\|- --revisao N/)
  assert.match(output, /wiki aceite "\$LINK_DA_STORY" -/)
})

test('wiki acceptance edits one active Story and respects the tree revision', async (t) => {
  const original = {
    id: 'story-aviso', title: 'Pedir aviso', source: 'stories', parent: 'passo', rule: 'Preservar a regra.',
    properties9: [
      { id: 'origem', type: 'relation', target: 'visao' },
      { id: 'accept', type: 'text', value: 'Aceite anterior.' },
    ],
  }
  const vision = { id: 'visao', title: 'Visão', source: 'documents' }
  const archived = { ...original, id: 'story-arquivada', archived: true }
  let state = { revision: 2, pages: [original, vision, archived] }
  let writes = 0
  let concurrentEdit = false
  const server = createServer(async (req, res) => {
    const json = (value, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(value))
    }
    if (req.url === '/version') {
      res.setHeader('ADL-Story-Statuses', '1')
      return json({ project: 'feira', version: 'test' })
    }
    if (req.url === '/api/lab/session') {
      res.setHeader('Set-Cookie', 'session=test')
      return json({})
    }
    if (req.url !== '/api/lab/pages' || req.headers.cookie !== 'session=test') return json({}, 404)
    if (req.method === 'GET') return json(state)
    let body = ''
    for await (const chunk of req) body += chunk
    const incoming = JSON.parse(body)
    writes++
    if (concurrentEdit) state = { ...state, revision: state.revision + 1 }
    if (incoming.revision !== state.revision) return json({ error: 'A organização mudou.' }, 409)
    state = { revision: state.revision + 1, pages: incoming.pages }
    return json(state)
  }).listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const origin = `http://127.0.0.1:${server.address().port}`
  const client = wikiClient(origin)
  const accept = 'Dado um objeto reservado, quando ele volta à lista, então Nina recebe o aviso.'
  const result = await client.updateAcceptance(original.id, 2, accept)
  assert.deepEqual(result, {
    project: 'feira', revision: 3, changed: true,
    story: { id: original.id, title: original.title, accept, url: `${origin}/#p/${original.id}` },
  })
  assert.deepEqual(state.pages, [{ ...original, accept, properties9: [
    original.properties9[0], { ...original.properties9[1], value: accept },
  ] }, vision, archived])

  assert.equal((await client.updateAcceptance(original.id, 3, accept)).changed, false)
  await assert.rejects(client.updateAcceptance(original.id, 2, 'Revisão antiga.'), /revisão mudou/)
  await assert.rejects(client.updateAcceptance(vision.id, 3, accept), /Story indisponível/)
  await assert.rejects(client.updateAcceptance(archived.id, 3, accept), /Story indisponível/)
  await assert.rejects(client.updateAcceptance(original.id, 3, ' '), /1 a 4.000/)
  assert.equal(writes, 1)

  state.pages.push({ id: 'db-stories', source: 'databases' })
  const list = await client.storyStatus('listar', original.id)
  assert.equal(list.unassigned, 1)
  assert.equal(list.statuses.length, 4)
  assert.equal(list.story.status.label, 'Sem status')
  const created = await client.storyStatus('criar', null, 'Em teste', 3)
  assert.equal(created.revision, 4)
  assert.equal((await client.storyStatus('criar', null, ' EM TESTE ', 4)).changed, false)
  await assert.rejects(client.storyStatus('criar', null, 'Sem status', 4), /reservado/)
  await assert.rejects(client.storyStatus('atribuir', original.id, 'Outro', 4), /desconhecido/)
  await assert.rejects(client.storyStatus('atribuir', archived.id, 'Em teste', 4), /indisponível/)
  await assert.rejects(client.storyStatus('atribuir', original.id, 'Em teste', 3), /revisão mudou/)
  const assigned = await client.storyStatus('atribuir', original.id, created.status.id, 4)
  assert.deepEqual(assigned.story.status, created.status)
  assert.equal((await client.storyStatus('atribuir', original.id, 'Em teste', 5)).changed, false)
  assert.equal((await client.storyStatus('listar')).statuses.at(-1).count, 1)
  assert.equal((await client.storyStatus('limpar', original.id, null, 5)).story.status.id, '')
  assert.equal(state.pages[0].accept, accept)
  assert.equal(state.revision, 6)
  concurrentEdit = true
  await assert.rejects(client.storyStatus('atribuir', original.id, 'Em teste', 6), /organização mudou/)
  assert.equal(state.pages[0].stage, '')
  await assert.rejects(client.updateAcceptance(original.id, 7, 'Edição concorrente.'), /organização mudou/)
  assert.equal(state.pages[0].accept, accept)
})
