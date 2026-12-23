// Exercise a fresh, private registry. An optional installed older kit creates the source.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const kit = fileURLToPath(new URL('..', import.meta.url))
const previous = process.argv[2] ? resolve(process.argv[2]) : kit
const root = mkdtempSync('/tmp/adl-r7-')
const storage = join(root, 'dados')
const env = { ...process.env, ADL_HOME: storage }
const registry = join(storage, 'metanoia.json')
const run = (directory, args, input) => JSON.parse(execFileSync(process.execPath,
  [join(directory, 'adl.mjs'), ...args], { env, input, encoding: 'utf8', stdio: 'pipe' }))
const project = (...args) => run(kit, ['projeto', ...args])
const wiki = (...args) => run(kit, ['wiki', ...args])
const original = join(root, 'origem')
const destination = join(root, 'destino')
const backup = join(root, 'antes.zip')
const plan = join(root, 'plano.json')
const attachment = Buffer.from('Anexo do ensaio de recuperação do Lab.')
const key = createHash('sha256').update(attachment).digest('hex')

async function snapshot(link, upload = false) {
  const origin = new URL(link).origin
  const session = await fetch(origin + '/api/lab/session', {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', Connection: 'close' }, body: '{}',
  })
  assert.ok(session.ok)
  const headers = { Origin: origin, Connection: 'close', Cookie: session.headers.getSetCookie()[0].split(';')[0] }
  const blob = origin + '/api/blob/' + key
  if (upload) {
    const response = await fetch(blob, {
      method: 'PUT', headers: { ...headers, 'Content-Type': 'text/plain' }, body: attachment,
    })
    assert.ok(response.ok)
  }
  assert.deepEqual(Buffer.from(await (await fetch(blob, { headers })).arrayBuffer()), attachment)
  const tree = await (await fetch(origin + '/api/lab/pages', { headers })).json()
  const { checkpoint } = wiki('context', link)
  const evidence = wiki('source', link, 'visao', '--checkpoint', checkpoint.id)
  assert.match(evidence.text, /biblioteca de ferramentas/i)
  return { tree, checkpoint: checkpoint.id, next: checkpoint.next, version: evidence.snapshot, text: evidence.text }
}

try {
  mkdirSync(original)
  mkdirSync(destination)
  writeFileSync(plan, JSON.stringify(run(previous, ['projeto', 'modelo'])))
  const created = run(previous, ['projeto', 'novo', 'origem-rsete', 'Origem', original, plan])
  const link = created.jornadas[0].primeiraStoryDoRecorte
  const { revision } = wiki('context', link)
  const source = wiki('source', link, 'visao')
  const input = { requestId: randomUUID(), revision, topicId: 'visao',
    result: 'A visão foi registrada.', limits: 'Ensaio fictício.', next: 'Reabrir a versão.',
    sources: [{ id: source.id, version: source.version }] }
  run(kit, ['wiki', 'checkpoint', link, '-'], JSON.stringify(input))
  const expected = await snapshot(link, true)
  const updated = project('atualizar', created.id, backup)
  assert.equal(updated.lancadorAtualizado, true)
  assert.equal(updated.anexos, 1)
  assert.deepEqual(await snapshot(link), expected)
  const archive = readFileSync(backup)
  assert.throws(() => project('backup', created.id, backup), /arquivo novo/)
  assert.deepEqual(readFileSync(backup), archive)
  const broken = join(root, 'truncado.zip')
  writeFileSync(broken, archive.subarray(0, 100))
  assert.throws(() => project('restaurar', broken, 'copia-rsete', 'Cópia', destination), /Falha/)
  assert.equal(project('status').length, 1)
  assert.equal(project('parar', created.id).estado, 'parado')
  const restored = project('restaurar', backup, 'copia-rsete', 'Cópia', destination)
  assert.notEqual(restored.projeto, updated.projeto)
  const copy = new URL(new URL(link).hash, restored.projeto).href
  assert.deepEqual(await snapshot(copy), expected)
  assert.throws(() => project('restaurar', backup, created.id, 'Conflito', root), /já existe/)
  const changed = run(kit, ['wiki', 'aceite', copy, '-', '--revisao', String(restored.revisao)],
    'Ao retomar, a pessoa vê a data de retirada.')
  assert.equal(changed.changed, true)
  const second = project('backup', restored.id, join(root, 'outra.zip'))
  assert.equal(second.origem, restored.id)
  assert.equal(project('parar', restored.id).estado, 'parado')
  assert.equal(project('iniciar', created.id).estado, 'pronto')
  assert.deepEqual(await snapshot(link), expected)
  const launcher = join(original, 'metanoia-local', 'Abrir Design Lab.command')
  const customized = readFileSync(launcher, 'utf8') + '\n# Lembrete do proprietário.\n'
  writeFileSync(launcher, customized)
  const preserved = project('atualizar', created.id, join(root, 'personalizado.zip'))
  assert.equal(preserved.lancadorAtualizado, false)
  assert.equal(readFileSync(launcher, 'utf8'), customized)
  console.log(JSON.stringify({ anterior: created.versao, atual: updated.versao, paginas: restored.paginas,
    documentos: restored.documentos, anexos: restored.anexos, versoes: restored.versoes,
    checkpoint: expected.checkpoint, evidencia: expected.version,
    verificado: ['atualização', 'restauração', 'árvore e vínculos', 'anexo', 'histórico',
      'isolamento', 'arquivo truncado', 'recusa de sobrescrita', 'lançador personalizado preservado'] }, null, 2))
} finally {
  const entries = existsSync(registry) ? JSON.parse(readFileSync(registry)) : []
  for (const entry of entries) project('parar', entry.id)
  rmSync(root, { recursive: true, force: true })
}
