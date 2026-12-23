import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { promisify } from 'node:util'
import { managerFetch } from '../lib/manager-fetch.mjs'

const execute = promisify(execFile)
const serve = async (t, handler) => {
  const server = createServer(handler).listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  return server.address().port
}

function registry(t, port, token) {
  const home = mkdtempSync(join(tmpdir(), 'adl-client-'))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const projects = {
    oficina: { key: '1234567890abcdef', folders: [] },
    feira: { key: 'abcdef1234567890', folders: [] },
  }
  writeFileSync(join(home, 'manager.json'), JSON.stringify({ port, token, projects }), { mode: 0o600 })
  const args = { cwd: new URL('../', import.meta.url), env: { ...process.env, ADL_HOME: home } }
  return {
    home,
    run: (...argv) => execute(process.execPath, argv, args),
    origin: 'http://adl-' + projects.oficina.key + '.localhost:' + port,
    review: 'http://adl-' + projects.oficina.key + '-rev.localhost:' + port,
    other: 'http://adl-' + projects.feira.key + '.localhost:' + port,
  }
}

function prove(req, res, token) {
  assert.equal(req.headers.authorization, undefined)
  assert.equal(req.headers['x-adl-manager'], undefined)
  assert.equal(req.headers.cookie, undefined)
  const proof = createHmac('sha256', token).update(req.headers['x-adl-challenge']).digest('hex')
  res.end(JSON.stringify({ proof }))
}

test('managed wiki pins loopback, checks the host pair and protects the next project', async t => {
  const token = randomBytes(32).toString('hex')
  const authorized = new WeakSet()
  const seen = []
  let project = 'oficina'
  const port = await serve(t, (req, res) => {
    if (req.url === '/__adl/challenge') {
      authorized.add(req.socket)
      return prove(req, res, token)
    }
    assert.equal(authorized.has(req.socket), true)
    assert.equal(req.headers.origin, 'http://' + req.headers.host)
    assert.ok(req.headers['x-adl-manager'] === token)
    seen.push([req.headers.origin, req.url])
    if (req.url === '/version') return res.end(JSON.stringify({ project, version: 'kit' }))
    if (req.url === '/api/lab/session') {
      res.setHeader('Set-Cookie', 'sid=one; HttpOnly; Path=/')
      return res.end('{}')
    }
    assert.equal(req.headers.cookie, 'sid=one')
    assert.equal(req.url, '/api/lab/wiki/stories/story-teste')
    res.end(JSON.stringify({ project, story: { id: 'story-teste', path: '/#p/story-teste' } }))
  })
  const { run, origin, review, other } = registry(t, port, token)
  const link = origin + '/#p/story-teste'
  const result = await run('adl.mjs', 'wiki', 'context', link)
  assert.equal(JSON.parse(result.stdout).story.url, link)
  await run('--input-type=module', '-e', `
    import assert from 'node:assert/strict'
    import { wikiClient } from './lib/wiki-client.mjs'
    const c = wikiClient('${review}')
    assert.equal((await c.context('${link}')).project, 'oficina')
    await assert.rejects(c.context('${other}/#p/story-teste'), /origem desta Story/)
    await assert.rejects(c.updateAcceptance('${other}/#p/story-teste', 1, 'texto'), /origem desta Story/)
    assert.throws(() => wikiClient('${origin.replace('adl-', 'falso-')}'), /registrado/)
    assert.throws(() => wikiClient('${origin.replace(':' + port, ':' + (port === 1234 ? 1235 : 1234))}'), /registrado/)
  `)
  assert.ok(seen.some(([o]) => o === review))
  assert.equal(seen.some(([o]) => o === other), false)
  project = 'feira'
  await assert.rejects(run('adl.mjs', 'wiki', 'context', link), /não corresponde/)
  assert.equal(seen.at(-1)[1], '/version')
})

test('no secret is sent to an unrecognized process or a replacement socket', async t => {
  const token = randomBytes(32).toString('hex')
  let count = 0
  const port = await serve(t, (req, res) => {
    assert.equal(req.url, '/__adl/challenge')
    assert.equal(req.headers.authorization, undefined)
    count++
    if (count === 1) return res.end('{}')
    if (count === 2) return res.end('x'.repeat(5000))
    res.setHeader('Connection', 'close')
    prove(req, res, token)
  })
  const call = () => managerFetch({ port, token }, '/__adl/health', { headers: { Authorization: 'Bearer ' + token } })
  await assert.rejects(call(), /identidade/)
  await assert.rejects(call(), /acima do limite/)
  await assert.rejects(call(), /encerrada|socket hang up/)
  assert.equal(count, 3)
})

test('managed project receipts keep canonical links and preserve titles', async t => {
  const { run, home, origin, review } = registry(t, 32547, randomBytes(32).toString('hex'))
  const old = 'http://127.0.0.1:5512'
  const row = { id: 'oficina', folder: home, port: 5512, api: 54412 }
  const report = { id: row.id, projeto: old + '/#p/produto', visao: old + '/#p/visao',
    jornadas: [{ titulo: old, storyMap: old + '/#stories?jornada=um', primeiraStoryDoRecorte: old + '/#p/story-teste' }] }
  writeFileSync(join(home, 'metanoia.json'), JSON.stringify([row]))
  writeFileSync(join(home, 'python3'), '#!/bin/sh\necho \'' + JSON.stringify(report) + '\'\n', { mode: 0o700 })
  const { stdout } = await run('--input-type=module', '-e', `
    process.env.PATH = process.env.ADL_HOME
    const { projectCommand } = await import('./lib/initial-project-cli.mjs')
    await projectCommand(['novo','oficina','Oficina',process.env.ADL_HOME,'plano.json'])
  `)
  const receipt = JSON.parse(stdout)
  assert.equal(receipt.projeto, origin + '/#p/produto')
  assert.equal(receipt.origemRevisao, review)
  assert.equal(receipt.visao, origin + '/#p/visao')
  assert.equal(receipt.jornadas[0].titulo, old)
  assert.equal(receipt.jornadas[0].storyMap, origin + '/#stories?jornada=um')
  assert.equal(receipt.jornadas[0].primeiraStoryDoRecorte, origin + '/#p/story-teste')
})

test('projeto parar preserves the Manager refusal and never falls back to an unguarded stop', async t => {
  const token = randomBytes(32).toString('hex')
  let stops = 0
  const port = await serve(t, (req, res) => {
    if (req.url === '/__adl/challenge') return prove(req, res, token)
    assert.ok(req.headers.authorization === 'Bearer ' + token)
    assert.equal(req.url, '/__adl/stop/oficina')
    assert.equal(req.method, 'POST')
    stops++
    res.writeHead(409).end(JSON.stringify({ error: 'Salve o rascunho antes de parar.' }))
  })
  const { run } = registry(t, port, token)
  await assert.rejects(run('adl.mjs', 'projeto', 'parar', 'oficina'), /Salve o rascunho/)
  assert.equal(stops, 1)
})

test('manager transport keeps the connection refusal code and suggests how to restart', async t => {
  const server = createServer().listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const port = server.address().port
  await new Promise(resolve => server.close(resolve))
  await assert.rejects(managerFetch({ port, token: 'not-sent' }, '/__adl/health', {}), {
    code: 'ECONNREFUSED',
    message: /adl manager iniciar/,
  })
})

test('managed start passes through the Manager once, and update checks backup then pending edits', async t => {
  const token = randomBytes(32).toString('hex')
  const actions = []
  const port = await serve(t, (req, res) => {
    if (req.url === '/__adl/challenge') return prove(req, res, token)
    assert.ok(req.headers.authorization === 'Bearer ' + token)
    actions.push(req.url)
    if (req.url === '/__adl/stop/oficina')
      return res.writeHead(409).end(JSON.stringify({ error: 'Editor com rascunho.' }))
    res.end(JSON.stringify({ ready: true, pid: process.pid }))
  })
  const { run, home, origin } = registry(t, port, token)
  const row = { id: 'oficina', folder: home, port: 5512, api: 54412 }
  writeFileSync(join(home, 'metanoia.json'), JSON.stringify([row]))
  const report = [{ id: row.id, estado: 'pronto', projeto: 'http://127.0.0.1:5512/#p/produto' }]
  writeFileSync(join(home, 'python3'), '#!/bin/sh\n[ "$2" = status ] || exit 2\necho \'' + JSON.stringify(report) + '\'\n', { mode: 0o700 })
  const { stdout } = await run('--input-type=module', '-e', `
    process.env.PATH = process.env.ADL_HOME
    const { projectCommand } = await import('./lib/initial-project-cli.mjs')
    await projectCommand(['iniciar','oficina'])
  `)
  assert.equal(JSON.parse(stdout).projeto, origin + '/#p/produto')
  await assert.rejects(run('adl.mjs', 'projeto', 'atualizar', 'oficina', join(home, 'manager.json')), /arquivo novo/)
  assert.deepEqual(actions, ['/__adl/health', '/__adl/start/oficina'])
  await assert.rejects(run('adl.mjs', 'projeto', 'atualizar', 'oficina', join(home, 'nova.zip')), /rascunho/)
  assert.deepEqual(actions, ['/__adl/health', '/__adl/start/oficina', '/__adl/stop/oficina'])
})
