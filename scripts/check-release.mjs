import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { metanoiaRuntime } from '../lib/projetos/metanoia-runtime.mjs'

const kit = fileURLToPath(new URL('..', import.meta.url))
const workspace = process.argv[2] && resolve(process.argv[2])
const storage = process.env.ADL_HOME && resolve(process.env.ADL_HOME)
assert.ok(workspace && storage, 'Informe PASTA-NOVA e um ADL_HOME descartável.')
assert.ok(!existsSync(workspace) && !existsSync(storage), 'Use uma pasta e um ADL_HOME inéditos.')
const command = (args, input) => JSON.parse(execFileSync(process.execPath, [resolve(kit, 'adl.mjs'), ...args], {
  cwd: kit, encoding: 'utf8', input,
}))
const project = (...args) => command(['projeto', ...args])
const wiki = (...args) => command(['wiki', ...args])

assert.equal(project('verificar').pronto, true)
assert.deepEqual(project('status'), [])
mkdirSync(workspace)
const plan = project('modelo')
const file = resolve(workspace, 'plano-adl.json')
writeFileSync(file, JSON.stringify(plan))
assert.equal(project('validar', file).valido, true)
const created = project('novo', 'ensaio-release', 'Biblioteca de ferramentas', workspace, file)
assert.ok(Object.values(created.fichas).every((count) => count > 0))
assert.equal(project('status')[0].projeto, created.projeto)
assert.equal(project('iniciar', created.id).estado, 'pronto')

const journey = created.jornadas[0]
const link = journey.primeiraStoryDoRecorte
const origin = new URL(link).origin
const peer = new URL(origin)
peer.port = String(Number(peer.port) + 1)
for (const path of ['/common.css', '/dm-sans.woff2', '/newsreader.woff2', '/italic.woff2', '/lab-editor.html']) {
  const response = await fetch(origin + path, { method: 'HEAD' })
  assert.equal(response.status, 200, path)
}

assert.ok(wiki('skills', origin, 'continuar uma story').recommended.length)
assert.match(wiki('skill', origin, 'adl-retomar').markdown, /retom/i)
const before = wiki('context', link)
assert.ok(before.story.accept && before.topics.some(({ id }) => id === 'visao'))
assert.ok(['Papel', 'Job', 'Jornada'].every(kind => before.sources.some(source => source.kind === kind)))
const accept = before.story.accept + '\nAo reabrir a ficha, a pessoa confere o horário sem repetir a consulta.'
const receipt = command(['wiki', 'aceite', link, '-', '--revisao', String(before.revision)], accept)
assert.equal(receipt.changed, true)
const updated = wiki('context', link)
assert.equal(updated.story.accept, accept)
assert.equal(updated.revision, before.revision + 1)

const catalog = wiki('status', 'listar', link)
assert.equal(catalog.revision, updated.revision)
const option = wiki('status', 'criar', link, 'Em teste de uso', '--revisao', String(catalog.revision))
const assigned = wiki('status', 'atribuir', link, option.status.id, '--revisao', String(option.revision))
assert.equal(assigned.changed, true)
assert.deepEqual(wiki('context', link).story.status, option.status)
assert.equal(wiki('status', 'atribuir', link, option.status.label, '--revisao', String(assigned.revision)).changed, false)

const evidence = wiki('source', link, 'visao')
const journeySource = wiki('source', link, 'journey-confirmar-retirada')
assert.ok(journeySource.fields.minimum.includes(updated.story.id))
const input = {
  requestId: randomUUID(),
  revision: assigned.revision,
  topicId: 'visao',
  result: 'O planejamento foi reaberto pelo link e o exemplo de aceite foi corrigido.',
  limits: 'O ensaio verificou a ficha e a passagem de contexto.',
  next: 'Observar uma pessoa comparando horários de retirada.',
  sources: [{ id: 'visao', version: evidence.version }, { id: journeySource.id, version: journeySource.version }],
}
const checkpoint = command(['wiki', 'checkpoint', link, '-'], JSON.stringify(input))
assert.equal(command(['wiki', 'checkpoint', link, '-'], JSON.stringify(input)).id, checkpoint.id)
const snapshot = wiki('source', link, evidence.id, '--checkpoint', checkpoint.id)
assert.equal(snapshot.snapshot, checkpoint.sources.find(ref => ref.id === evidence.id).snapshot)
assert.deepEqual(wiki('source', link, journeySource.id, '--checkpoint', checkpoint.id).fields,journeySource.fields)
assert.equal(checkpoint.storyFields.accept,accept)
assert.match(snapshot.text, /biblioteca de ferramentas do bairro/i)

const requireFromFork = createRequire(resolve(metanoiaRuntime(), 'server/package.json'))
const load = (name) => import(pathToFileURL(requireFromFork.resolve(name)).href)
const [{ Client }, { StdioClientTransport }] = await Promise.all([
  load('@modelcontextprotocol/sdk/client/index.js'),
  load('@modelcontextprotocol/sdk/client/stdio.js'),
])
const receiver = new Client({ name: 'adl-release-smoke', version: '1.0.0' })
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [resolve(kit, 'adl.mjs'), 'wiki', 'mcp', peer.origin],
  env: process.env.METANOIA_DIR ? { METANOIA_DIR: process.env.METANOIA_DIR } : {},
})
async function tool(name, args) {
  const response = await receiver.callTool({ name, arguments: args })
  assert.ok(!response.isError, response.content[0]?.text)
  return JSON.parse(response.content[0].text)
}
try {
  await receiver.connect(transport)
  const resumed = await tool('adl_story_context', { story: link })
  assert.equal(resumed.checkpoint.id, checkpoint.id)
  assert.equal(resumed.checkpoint.next, input.next)
  assert.equal(resumed.story.accept, accept)
  const readback = await tool('adl_read_source', { story: link, source: checkpoint.id })
  assert.equal(readback.checkpoint.id, checkpoint.id)
  const proof = await tool('adl_read_source', { story: link, source: evidence.id, checkpoint: checkpoint.id })
  assert.deepEqual([proof.id, proof.snapshot, proof.checkpoint, proof.text],
    [snapshot.id, snapshot.snapshot, snapshot.checkpoint, snapshot.text])
  const review = await tool('adl_request_review', { story: link, checkpoint: checkpoint.id })
  assert.equal(review.status, 'ready_for_review')
  assert.notEqual(review.author, review.requestedBy)
} finally {
  await receiver.close()
}

console.log(JSON.stringify({
  projeto: created.projeto, fichas: created.fichas, storyMap: journey.storyMap,
  camadas: journey.camadas, recorte: journey.recorteMinimo, story: link,
  checkpoint: checkpoint.url, segundaSessao: peer.origin, revisaoDoAceite: receipt.revision,
  verificado: ['instalação', 'criação isolada', 'links do recorte e fontes ligadas', 'edição do aceite',
    'status da Story pela CLI', 'checkpoint e versão guardada pela CLI', 'retomada e revisão pelo MCP'],
}, null, 2))
