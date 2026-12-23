// Exercise the installed public client against the disposable check-release project.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { metanoiaRuntime } from '../lib/projetos/metanoia-runtime.mjs'

const cli = fileURLToPath(new URL('../adl.mjs', import.meta.url))
const origin = process.argv[2]
const run = (args, input) =>
  JSON.parse(
    execFileSync(process.execPath, [cli, ...args], {
      encoding: 'utf8',
      input: JSON.stringify(input),
      stdio: 'pipe',
    }),
  )
const list = run(['objetos', 'listar', origin])
assert.equal(list.project, 'ensaio-release')
assert.equal(list.objects.filter((o) => o.source === 'stories').length, 1)
const story = 'story-exibir-horario'
const journey = 'journey-confirmar-retirada'
const step = 'step-ver-disponibilidade'
const read = (id) => run(['objetos', 'ler', origin + '/#p/' + id]).object
const apply = (actions, revision = list.revision) =>
  run(['objetos', 'aplicar', origin, '-'], { project: list.project, revision, actions })
const original = read(story)
assert.ok(original.accept)
const draft = {
  op: 'criar',
  id: 'plano-teste',
  parent: 'investigacoes',
  kind: 'Pasta',
  data: { title: 'Teste de uso' },
}
assert.throws(
  () => apply([draft, { op: 'ligar', id: story, target: 'nao-existe', name: 'Origem' }]),
  /indisponível/,
)
assert.throws(() => read(draft.id), /indisponível/)
const result = apply([
  draft,
  {
    op: 'criar',
    id: 'decisao-teste',
    parent: draft.id,
    kind: 'Decisão',
    data: { title: 'Confirmação presencial' },
    markdown: 'A equipe confirma o horário na retirada.',
  },
  {
    op: 'criar',
    id: 'release-revisao',
    source: 'releases',
    data: { title: 'Revisão de campo', state: 'Planejada' },
  },
  { op: 'criar', id: 'tela-horario', source: 'screens', data: { title: 'Horários' } },
  {
    op: 'criar',
    id: 'passo-confirmar',
    parent: journey,
    source: 'steps',
    data: { title: 'Confirmar o horário', outcome: 'Reserva confirmada' },
  },
  {
    op: 'criar',
    id: 'story-confirmar',
    source: 'stories',
    parent: step,
    data: {
      title: 'Confirmar o horário escolhido',
      rule: 'Somente uma reserva por horário.',
      accept: 'Ao confirmar, a reserva fica visível.',
    },
  },
  { op: 'mover', id: 'story-confirmar', parent: 'passo-confirmar' },
  { op: 'mover', id: 'passo-confirmar', before: step },
  { op: 'editar', id: 'story-confirmar', data: { release: 'release-revisao' } },
  { op: 'ligar', id: 'story-confirmar', target: 'tela-horario', name: 'Interface' },
  { op: 'ligar', id: 'story-confirmar', target: 'decisao-teste', name: 'Decisão' },
  { op: 'recorte', id: journey, target: 'story-confirmar', include: true },
  {
    op: 'bloco',
    id: 'decisao-teste',
    block: 'alternativa',
    title: 'Alternativa',
    text: 'Confirmação remota',
  },
  {
    op: 'propriedade',
    id: 'decisao-teste',
    field: 'limite',
    name: 'Reabrir quando',
    value: 'Houver fila',
  },
])
assert.equal(result.revision, list.revision + 1)
assert.throws(() => apply([{ op: 'arquivar', id: 'tela-horario' }]), /revisão mudou/)
assert.throws(
  () => apply([{ op: 'mover', id: draft.id, parent: 'decisao-teste' }], result.revision),
  /ciclo/,
)
assert.deepEqual(read(story), original)
assert.equal(read('story-confirmar').release, 'revisao')
assert.equal(read('story-confirmar').parent, 'passo-confirmar')
assert.ok(read(journey).properties9.some((p) => p.target === 'story-confirmar'))
assert.match(read('decisao-teste').markdown, /equipe confirma/)
const require = createRequire(resolve(metanoiaRuntime(), 'server/package.json'))
const load = (file) =>
  import(pathToFileURL(require.resolve('@modelcontextprotocol/sdk/client/' + file + '.js')))
const { Client } = await load('index')
const { StdioClientTransport } = await load('stdio')
const client = new Client({ name: 'adl-paridade', version: '1' })
async function call(name, args) {
  const r = await client.callTool({ name, arguments: args })
  assert.ok(!r.isError, r.content[0].text)
  return JSON.parse(r.content[0].text)
}
try {
  await client.connect(
    new StdioClientTransport({ command: process.execPath, args: [cli, 'wiki', 'mcp', origin] }),
  )
  const source = await call('adl_objects', { op: 'ler', id: 'decisao-teste' })
  for (const key of ['source', 'id']) {
    const linked = await call('adl_objects', { op: 'ler', [key]: origin + '/#p/decisao-teste' })
    assert.equal(linked.object.id, 'decisao-teste')
  }
  assert.ok(
    (
      await client.callTool({
        name: 'adl_objects',
        arguments: { op: 'ler', id: 'http://127.0.0.1:1/#p/decisao-teste' },
      })
    ).isError,
  )
  assert.ok(source.incoming.some((x) => x.id === 'story-confirmar'))
  const update = await call('adl_objects', {
    op: 'aplicar',
    project: list.project,
    revision: source.revision,
    actions: [
      {
        op: 'bloco',
        id: 'decisao-teste',
        block: 'alternativa',
        title: 'Alternativa',
        text: 'Confirmação por telefone',
      },
      { op: 'mover', id: step, before: 'passo-confirmar' },
      { op: 'arquivar', id: 'tela-horario' },
    ],
  })
  assert.equal(read('tela-horario').archived, true)
  assert.equal(read('decisao-teste').blocks.at(-1).text, 'Confirmação por telefone')
  const restored = apply([{ op: 'restaurar', id: 'tela-horario' }], update.revision)
  const link = origin + '/#p/story-confirmar'
  const acceptance = await call('adl_update_acceptance', {
    story: link,
    revision: restored.revision,
    accept: 'Ao confirmar, o horário aparece na reserva.',
  })
  const status = await call('adl_story_status', {
    story: link,
    action: 'atribuir',
    value: 'Em andamento',
    revision: acceptance.revision,
  })
  const context = await call('adl_story_context', { story: link })
  assert.deepEqual(context.story.status, status.story.status)
  assert.equal(context.story.accept, acceptance.story.accept)
  const decision = (await call('adl_objects', { op: 'ler', id: 'decisao-teste' })).object
  const write = {
    project: list.project,
    revision: context.revision,
    id: decision.id,
    version: decision.version,
    mode: 'append',
    markdown: 'Reabrir se a fila crescer.',
  }
  const receipt = await call('adl_objects', { op: 'escrever', ...write })
  assert.notEqual(receipt.version, decision.version)
  assert.throws(
    () => run(['objetos', 'escrever', origin, '-'], { ...write, markdown: 'Versão concorrente' }),
    /mudou/,
  )
  assert.match(read(decision.id).markdown, /Reabrir se a fila crescer/)
  assert.doesNotMatch(read(decision.id).markdown, /Versão concorrente/)
  assert.throws(
    () => apply([{ op: 'editar', id: decision.id, data: { summary: 'revisão antiga' } }], list.revision),
    /revisão mudou/,
  )
  const repeat = apply(
    [
      {
        op: 'bloco',
        id: decision.id,
        block: 'alternativa',
        title: 'Alternativa',
        text: 'Confirmação por telefone',
      },
    ],
    context.revision,
  )
  assert.equal(repeat.changed, false)
  const reader = new Client({ name: 'leitora', version: '1' })
  try {
    await reader.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [cli, 'wiki', 'mcp', origin],
        env: { ...process.env, ADL_WIKI_READ_ONLY: '1' },
      }),
    )
    assert.equal((await reader.listTools()).tools.length, 5)
    const contextResult = await reader.callTool({ name: 'adl_story_context', arguments: { story } })
    const { resume, readOnly } = JSON.parse(contextResult.content[0].text)
    assert.ok(readOnly && resume.openSnapshots.length)
    const saved=JSON.parse(contextResult.content[0].text).checkpoint
    assert.equal(saved.storyFields.accept,original.accept)
    const duplicate=await reader.callTool({name:'adl_read_source',arguments:{...resume.openCheckpoint,checkpoint:saved.id}})
    assert.equal(JSON.parse(duplicate.content[0].text).checkpoint.id,saved.id)
    for (const args of [resume.openCheckpoint, ...resume.openSnapshots]) {
      const r = await reader.callTool({ name: 'adl_read_source', arguments: args })
      assert.ok(!r.isError, r.content[0].text)
    }
    for (const op of ['aplicar', 'escrever']) {
      const r = await reader.callTool({ name: 'adl_objects', arguments: { op, ...write } })
      assert.ok(r.isError)
    }
  } finally {
    await reader.close()
  }
  const scoped = new Client({ name: 'adl-restrito', version: '1' })
  try {
    await scoped.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [cli, 'wiki', 'mcp', origin],
        env: { ...process.env, ADL_WIKI_STORY: 'story-confirmar' },
      }),
    )
    assert.equal((await scoped.listTools()).tools.length, 6)
    assert.ok((await scoped.callTool({ name: 'adl_story_context', arguments: { story } })).isError)
  } finally {
    await scoped.close()
  }
  console.log(
    JSON.stringify({
      documentConflict: 'rejected',
      readOnlyTools: 5,
      scopedTools: 6,
      project: list.project,
      revision: context.revision,
      story: link,
      tools: (await client.listTools()).tools.map((x) => x.name),
    }),
  )
} finally {
  await client.close()
}
