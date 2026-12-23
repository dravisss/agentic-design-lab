import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { metanoiaRuntime } from '../lib/projetos/metanoia-runtime.mjs'

const requireFromFork = createRequire(resolve(metanoiaRuntime(), 'server/package.json'))
const load = name => import(pathToFileURL(requireFromFork.resolve(name)).href)
const [{ Client }, { StdioClientTransport }] = await Promise.all([
  load('@modelcontextprotocol/sdk/client/index.js'), load('@modelcontextprotocol/sdk/client/stdio.js'),
])
const cli = fileURLToPath(new URL('../adl.mjs', import.meta.url))
const root = mkdtempSync('/tmp/adl-mcp-')
const storage = join(root, 'dados')
const directory = join(root, 'projeto')
mkdirSync(directory)
const id = 'teste-' + root.slice(-6).toLowerCase()
const args = [cli, 'wiki', 'mcp', '--novo', id, 'Biblioteca local', directory]
const env = { PATH: process.env.PATH, HOME: process.env.HOME, METANOIA_DIR: metanoiaRuntime(), ADL_HOME: storage }
const project = (...args) => JSON.parse(execFileSync(process.execPath, [cli, 'projeto', ...args], { env }))
const reject = (overrides, message) => assert.throws(() =>
  execFileSync(process.execPath, args, { env: { ...env, ...overrides }, stdio: 'pipe', timeout: 5000 }), message)
let client
async function open(args) {
  client = new Client({ name: 'teste-adl', version: '1' })
  await client.connect(new StdioClientTransport({ command: process.execPath, args, env }))
  return (await client.listTools()).tools.map(t => t.name)
}
async function call(name, input = {}, error) {
  const result = await client.callTool({ name, arguments: input }, undefined, { timeout: 300_000 })
  const text = result.content[0].text
  if (error) {
    assert.equal(result.isError, true)
    return assert.match(text, error)
  }
  assert.ok(!result.isError, text)
  return JSON.parse(text)
}
try {
  reject({ ADL_HOME: undefined }, /ADL_HOME/)
  reject({ ADL_WIKI_STORY: 'story-x' }, /escopo/)
  reject({ ADL_WIKI_SOURCES: 'visao' }, /escopo/)
  const tools = await open(args)
  assert.ok(tools.includes('adl_create_project'))
  assert.ok((await call('adl_skills', {})).catalog.length)
  assert.equal((await call('adl_read_skill',{skill:'adl-produto'})).skill,'adl-produto')
  const { project: target, plan } = await call('adl_project_model')
  assert.equal(target, id)
  await call('adl_create_project', { plan: {} }, /visao|Plano/)
  assert.ok(!existsSync(join(storage, 'metanoia.json')))
  const created = await call('adl_create_project', { plan })
  assert.equal(created.id, id)
  assert.deepEqual(created.fichas, { papeis: 1, jobs: 1, jornadas: 1, passos: 1, stories: 1 })
  await call('adl_create_project', { plan }, /já criado/)
  reject({}, /ADL_HOME vazio/)
  const story = created.jornadas[0].primeiraStoryDoRecorte
  const before = await call('adl_story_context', { story })
  const status = await call('adl_story_status', { story, action: 'listar' })
  assert.equal(status.project, id)
  assert.match(JSON.stringify(await call('adl_objects', { op: 'listar', source: 'stories' })), /story-exibir-horario/)
  const view = await call('adl_objects', { op: 'ler', id: 'visao' })
  const write = { op: 'escrever', project: view.project, id: 'visao', version: view.object.version, mode: 'append', markdown: 'Não gravar' }
  await call('adl_objects', write, /Falta revision.*op ler.*project e revision.*version/)
  await call('adl_objects', { ...write, revision: view.revision + 1 }, /revisão mudou.*op ler/)
  assert.equal((await call('adl_objects', { op: 'ler', id: 'visao' })).object.markdown, view.object.markdown)
  console.log('Revisão ausente e divergente recusadas com orientação. Visão preservada.')
  const accept = before.story.accept + ' Ao voltar, vejo o mesmo local.'
  assert.equal((await call('adl_update_acceptance', { story, revision: before.revision, accept })).changed, true)
  await client.close()
  const ordinary = await open([cli, 'wiki', 'mcp', new URL(story).origin])
  assert.deepEqual(ordinary, tools.filter(name => !['adl_create_project', 'adl_project_model'].includes(name)))
  assert.equal((await call('adl_story_context', { story })).story.accept, accept)
  assert.equal(project('status').length, 1)
  console.log(JSON.stringify({ id, story, fichas: created.fichas, ferramentas: ordinary,
    recusas: ['registro ausente', 'escopo', 'plano inválido', 'duplicação', 'registro ocupado'], retomada: true }, null, 2))
} finally {
  await client?.close()
  if (existsSync(join(storage, 'metanoia.json')) && project('status').some(p => p.id === id)) project('parar', id)
  rmSync(root, { recursive: true, force: true })
}
