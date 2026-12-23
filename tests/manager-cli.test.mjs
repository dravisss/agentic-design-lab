import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { promisify } from 'node:util'
import { createHmac } from 'node:crypto'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'

const execute = promisify(execFile)
function setup(t) {
  const tmp = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), 'adl-r8 & ')),
  )
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }))
  const folders = ['a', 'b', 'compartilhada', 'segunda', 'terceira'].map((x) =>
    path.join(tmp, x),
  )
  for (const dir of folders) fs.mkdirSync(dir)
  const registry = path.join(tmp, 'metanoia.json')
  const projects = ['oficina', 'loja'].map((id, i) => ({
    id,
    folder: folders[i],
    name: id.toUpperCase(),
    port: 5124 + 2 * i,
    api: 53400 + i,
  }))
  fs.writeFileSync(registry, JSON.stringify(projects))
  const env = { ...process.env, HOME: tmp, ADL_HOME: tmp, ADL_MANAGER_PORT: '' }
  const run = async (...args) =>
    JSON.parse(
      (
        await execute(process.execPath, ['adl.mjs', 'manager', ...args], {
          env,
        })
      ).stdout,
    )
  const file = path.join(tmp, 'manager.json')
  return {
    tmp,
    run,
    folders,
    registry,
    file,
    projects,
    env,
    read: () => JSON.parse(fs.readFileSync(file, 'utf8')),
  }
}

test('Manager mantém o mesmo host por projeto, mesmo com pastas concorrentes, e não decide diante da ambiguidade', async (t) => {
  const { run, folders, file, read, registry, projects } = setup(t)
  const [, , shared, second, third] = folders
  assert.equal((await run('status')).ativo, false)
  assert.equal(fs.existsSync(file), false)
  await Promise.all(
    [shared, second, third].map((dir) => run('vincular', 'oficina', dir)),
  )
  assert.deepEqual(
    read().projects.oficina.folders.sort(),
    [shared, second, third].sort(),
  )
  assert.equal(fs.statSync(file).mode & 0o077, 0)
  const cfg = read()
  await run('vincular', 'loja', shared)
  const before = fs.readFileSync(file, 'utf8')
  await assert.rejects(run('abrir', shared), (e) => {
    assert.equal(e.code, 2)
    assert.deepEqual(
      JSON.parse(e.stdout).projetos.map((p) => p.id),
      ['oficina', 'loja'],
    )
    return true
  })
  await assert.rejects(
    run('abrir', shared, '--projeto', 'desconhecido'),
    /Nenhum projeto/,
  )
  assert.equal(fs.readFileSync(file, 'utf8'), before)
  await run('desvincular', 'loja', shared)
  assert.deepEqual(read().projects.loja.folders, [])
  await assert.rejects(run('desvincular', 'oficina', folders[0]), /original/)
  const status = await run('status')
  assert.equal(JSON.stringify(status).includes(cfg.token), false)
  assert.equal(
    status.projetos[0].projeto,
    'http://adl-' +
      cfg.projects.oficina.key +
      '.localhost:' +
      cfg.port +
      '/#p/produto',
  )
  assert.notEqual(status.projetos[0].projeto, status.projetos[1].projeto)
  projects[0].port = 5154
  projects[0].folder = second
  fs.writeFileSync(registry, JSON.stringify(projects))
  assert.equal(
    (await run('status')).projetos[0].projeto,
    status.projetos[0].projeto,
  )
})

test('Manager abre apenas o ID escolhido, separa revisão e recusa credenciais em porta ocupada', async (t) => {
  const { run, folders, read, env, tmp } = setup(t)
  const actions = []
  let valid = true,
    cfg
  const s = http.createServer((q, r) => {
    r.setHeader('Content-Type', 'application/json')
    if (q.url === '/__adl/challenge') {
      assert.equal(q.headers.authorization, undefined)
      const proof = createHmac('sha256', valid ? cfg.token : 'errado')
        .update(q.headers['x-adl-challenge'])
        .digest('hex')
      return r.end(JSON.stringify({ proof }))
    }
    actions.push(q.url)
    assert.equal(q.headers.authorization, 'Bearer ' + cfg.token)
    r.end(JSON.stringify({ pid: process.pid, ready: true }))
  })
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok))
  t.after(() => s.close())
  env.ADL_MANAGER_PORT = String(s.address().port)
  await run('vincular', 'oficina', folders[2])
  await run('vincular', 'loja', folders[2])
  cfg = read()
  const item = await run(
    'abrir',
    folders[2],
    '--projeto',
    'loja',
    '--revisao',
    '--story',
    'story-x',
  )
  assert.equal(
    item.url,
    'http://adl-' +
      cfg.projects.loja.key +
      '-rev.localhost:' +
      cfg.port +
      '/#p/story-x',
  )
  assert.deepEqual(actions, ['/__adl/health', '/__adl/start/loja'])
  if (process.platform === 'darwin') {
    // Test only an isolated HOME. No launchctl call or real login setting.
    const info = await run('login', 'status')
    assert.ok(info.arquivo.startsWith(tmp + '/Library/LaunchAgents/'))
    const login = await run('login', 'ativar')
    assert.equal(login.ativado, true)
    execFileSync('/usr/bin/plutil', ['-lint', login.arquivo])
    const content = fs.readFileSync(login.arquivo, 'utf8')
    assert.ok(content.includes('<key>RunAtLoad</key><true/>'))
    assert.equal(content.includes(cfg.token), false)
    assert.equal((await run('login', 'desativar')).ativado, false)
  }
  valid = false
  const n = actions.length
  await assert.rejects(run('iniciar'), /identidade/)
  assert.equal(actions.length, n)
})

test('Configuração quebrada e portas reservadas não substituem a identidade', async (t) => {
  const { run, env, folders, file } = setup(t)
  env.ADL_MANAGER_PORT = '5125'
  await assert.rejects(run('vincular', 'oficina', folders[2]), /reservada/)
  assert.equal(fs.existsSync(file), false)
  fs.writeFileSync(file, '{}', { mode: 0o600 })
  await assert.rejects(run('iniciar'), /inválido/)
  assert.equal(fs.readFileSync(file, 'utf8'), '{}')
})

test('Pré-verificação incompleta não cria configuração, base ou login', async (t) => {
  const { tmp, env, run, registry, file } = setup(t)
  fs.unlinkSync(registry)
  const bin = path.join(tmp, 'bin')
  fs.mkdirSync(bin)
  fs.symlinkSync(process.execPath, path.join(bin, 'node'))
  fs.symlinkSync(
    execFileSync('python3', ['-c', 'import sys;print(sys.executable)'], {
      encoding: 'utf8',
    }).trim(),
    path.join(bin, 'python3'),
  )
  env.PATH = bin
  await assert.rejects(run('iniciar'), /pg_ctl/)
  assert.equal(fs.existsSync(file), false)
  assert.equal(fs.existsSync(registry), false)
  assert.equal(fs.existsSync(path.join(tmp, 'Library')), false)
})

test('Manager preserva vínculos se o cadastro local desaparecer', async (t) => {
  const { run, folders, file, registry } = setup(t)
  await run('vincular', 'oficina', folders[2])
  const before = fs.readFileSync(file, 'utf8')
  fs.unlinkSync(registry)
  await assert.rejects(
    run('vincular', 'oficina', folders[3]),
    /metanoia.json ausente/,
  )
  assert.equal(fs.readFileSync(file, 'utf8'), before)
})
