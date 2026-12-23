import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import { initial, project, write, join, state } from '../lib/project.mjs'

async function fixture(t) {
  const temp = fs.realpathSync(fs.mkdtempSync(join(os.tmpdir(), 'adl índice ')))
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }))
  const old = process.env.ADL_HOME
  process.env.ADL_HOME = join(temp, 'home')
  const registry = await import(
    '../lib/registry.mjs?' + Date.now() + Math.random()
  )
  if (old === undefined) delete process.env.ADL_HOME
  else process.env.ADL_HOME = old
  const create = (dir) => {
    const d = initial('Catálogo', {})
    write(join(dir, 'state.json'), d)
    project(dir, d)
    write(join(dir, 'src', 'main.tsx'), 'export {}')
    return dir
  }
  return { temp, create, ...registry }
}

test('Cadastro idempotente e resolução pela pasta mais específica sem misturar dados', async (t) => {
  const { temp, create, list, register, unregister, resolveProject, home } =
    await fixture(t)
  assert.equal(home, join(temp, 'home'))
  const a = join(temp, 'Minha Árvore')
  const sa = create(join(a, '.design-lab'))
  const b = join(a, 'dentro')
  fs.mkdirSync(join(b, 'src'), { recursive: true })
  const sb = create(join(temp, 'dados externos'))
  const first = register(a, sa)
  assert.equal(first.id, 'minha-arvore')
  assert.deepEqual(register(a, sa), first)
  const inner = register(b, sb, 'folha')
  assert.throws(() => register(b, sa))
  assert.throws(() => register(a, sb, 'folha'))
  assert.throws(() => register(a, sa, 'outro'))
  assert.throws(() => register(a, sa, '../id'))
  assert.deepEqual(resolveProject('folha'), inner)
  assert.deepEqual(resolveProject(undefined, join(b, 'src')), inner)
  assert.deepEqual(resolveProject(undefined, join(sb, 'src')), inner)
  assert.deepEqual(resolveProject(undefined, a), first)
  fs.mkdirSync(a + '2')
  assert.throws(() => resolveProject(undefined, a + '2'))
  assert.deepEqual(list(), [first, inner])
  assert.deepEqual(unregister('folha'), inner)
  assert.equal(state(sb).product.name, 'Catálogo')
  assert.deepEqual(resolveProject(undefined, b), first)
  assert.throws(() => unregister('folha'))
  const c = join(temp, 'outro', 'Minha Árvore')
  const sc = create(join(c, '.design-lab'))
  assert.equal(register(c, sc).id, 'minha-arvore-2')
  fs.rmSync(sc, { recursive: true })
  assert.equal(list().length, 2)
})

test('Migração preserva originais, decisões, fontes, capturas e ignora a instalação', async (t) => {
  const { temp, create, migrate, list } = await fixture(t)
  const src = create(join(temp, 'kit'))
  const dest = join(temp, 'migrados', 'dados')
  const d = state(src)
  d.product.sections = [{ id: 'entrada', title: 'Entrada', task: 'Abrir' }]
  const round = { id: 'a', section: 'entrada', kind: 'html' }
  d.rounds = [round]
  d.choices.entrada = 'a'
  d.comments = [{ id: 'nota', round: 'a', section: 'entrada', shot: true }]
  const dir = join(src, 'rounds', 'a')
  write(join(dir, 'round.json'), round)
  write(join(dir, 'product.json'), d.product)
  write(join(dir, 'index.html'), 'Prévia')
  write(join(dir, 'src', 'index.html'), 'Fonte')
  write(join(src, 'captures', 'nota.jpg'), Buffer.from([1, 2, 3]))
  write(join(src, 'state.json'), d)
  project(src, d)
  write(join(src, 'dist', 'app.js'), 'App')
  write(join(src, 'skills', 'demo', 'SKILL.md'), 'Guia')
  write(join(src, '.gitignore'), 'anterior')
  assert.throws(() => migrate(src, join(src, 'dados', 'lab')))
  assert(!fs.existsSync(join(src, 'dados')))
  assert.equal(migrate(src, dest), dest)
  assert.deepEqual(state(dest), d)
  assert.deepEqual(fs.readdirSync(dest).sort(), [
    '.gitignore',
    'captures',
    'product',
    'rounds',
    'src',
    'state.json',
  ])
  assert.equal(fs.readFileSync(join(dest, '.gitignore'), 'utf8'), '*\n')
  assert.equal(fs.readFileSync(join(src, '.gitignore'), 'utf8'), 'anterior')
  assert.deepEqual(
    fs.readFileSync(join(dest, 'captures', 'nota.jpg')),
    Buffer.from([1, 2, 3]),
  )
  assert.deepEqual(list(), [])
  assert.throws(() => migrate(src, dest))
  const bad = join(temp, 'incompleto')
  fs.rmSync(join(src, 'captures', 'nota.jpg'))
  assert.throws(() => migrate(src, bad))
  assert(!fs.existsSync(bad))
  assert.deepEqual(state(src), d)
})

test('Migração não segue links nem copia durante gravação', async (t) => {
  const { temp, create, migrate } = await fixture(t)
  const src = create(join(temp, 'origem'))
  const dst = join(temp, 'saida')
  fs.mkdirSync(join(src, '.writing'))
  assert.throws(() => migrate(src, dst))
  fs.rmdirSync(join(src, '.writing'))
  fs.symlinkSync(temp, join(src, 'src', 'alias'), 'junction')
  assert.throws(() => migrate(src, dst))
  assert.throws(() =>
    migrate(src, join(src, 'src', 'alias', 'origem', 'interno')),
  )
  assert(!fs.existsSync(dst))
  assert(!fs.existsSync(join(src, 'interno')))
})
