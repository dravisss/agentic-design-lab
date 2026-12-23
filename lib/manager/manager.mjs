import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { managerFetch } from './manager-fetch.mjs'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { randomBytes, createHash } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import {
  home,
  readManager,
  ensureManager,
  originFor,
  registeredProjects,
  bindFolder,
  candidates,
} from './manager-registry.mjs'

const server = fileURLToPath(new URL('./manager-server.mjs', import.meta.url))
const log = path.join(home, 'manager.log')
const origin = (cfg) => 'http://127.0.0.1:' + cfg.port
const help = `ADL Manager · uma entrada local para os seus projetos

  adl manager iniciar                     inicia apenas o Manager e lista os links
  adl manager status                      confere identidade, processo e vínculos
  adl manager login ativar|desativar|status
                                          início opcional no próximo login do macOS
  adl manager vincular ID PASTA           autoriza outra pasta do mesmo produto
  adl manager desvincular ID PASTA        retira um vínculo adicional
  adl manager abrir ID-OU-PASTA [--projeto ID] [--story ID] [--revisao]
                                          ativa o projeto escolhido e devolve a URL
  adl manager parar ID                    tenta parar uma base com segurança
  adl manager encerrar                    encerra o Manager sem apagar vínculos

Se houver vários candidatos, escolha com --projeto ID ou cancele sem alterar nada.
A primeira execução reserva uma porta local sob ADL_HOME. Para escolher outra,
defina ADL_MANAGER_PORT antes de configurar o Manager. A porta permanece fixa.
`

export async function managerRequest(
  pathname,
  method = 'GET',
  config = readManager(),
) {
  if (!config) throw Error('Execute adl manager iniciar primeiro.')
  if (!/^\/__adl\/[a-z]+(?:\/[a-z][a-z0-9-]{0,38})?$/.test(pathname))
    throw Error('Operação inválida do Manager.')
  const response = await managerFetch(config, pathname, {
    headers: { Authorization: 'Bearer ' + config.token },
    method,
    maxBytes: 1024 * 1024,
    signal: AbortSignal.timeout(method === 'GET' ? 4000 : 390000),
  })
  const value = await response.json().catch(() => null)
  if (!response.ok || !value) {
    const error = Error(
      value?.error ||
        value?.erro ||
        'Resposta inesperada do Manager (HTTP ' + response.status + ').',
    )
    error.status = response.status
    throw error
  }
  return value
}

async function health(cfg) {
  if (!cfg) return null
  try {
    const result = await managerRequest('/__adl/health', 'GET', cfg)
    if (!result.ready || !Number.isInteger(result.pid))
      throw Error('O Manager não confirmou a inicialização.')
    return result
  } catch (e) {
    if (e.code === 'ECONNREFUSED') return null
    throw e
  }
}

function verifyInstallation() {
  const script = fileURLToPath(
    new URL('../../scripts/metanoia.py', import.meta.url),
  )
  const result = spawnSync('python3', [script, 'verificar'], {
    encoding: 'utf8',
  })
  if (result.error?.code === 'ENOENT')
    throw Error(
      'Python 3 não foi encontrado no PATH. Consulte o guia de instalação do release.',
    )
  if (result.error) throw result.error
  if (result.status !== 0) {
    let missing
    try {
      missing = JSON.parse(result.stdout).faltando?.join(', ')
    } catch {}
    throw Error(
      'Instalação do ADL incompleta. ' +
        (missing || 'Confira adl projeto verificar.'),
    )
  }
}

export async function startManager() {
  const current = readManager()
  if (current && (await health(current))) return ensureManager()
  verifyInstallation()
  const cfg = ensureManager()
  const lock = path.join(home, 'manager-start.lock')
  for (let i = 0; i < 120; i++) {
    try {
      fs.writeFileSync(lock, String(process.pid), { flag: 'wx', mode: 0o600 })
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
      await sleep(100)
      if (await health(cfg)) return cfg
      continue
    }
    try {
      if (await health(cfg)) return cfg
      return await launch(cfg)
    } finally {
      fs.unlinkSync(lock)
    }
  }
  throw Error('Partida em curso. Confira o processo indicado em ' + lock + '.')
}

async function launch(cfg) {
  const fd = fs.openSync(
    log,
    fs.constants.O_WRONLY |
      fs.constants.O_CREAT |
      fs.constants.O_APPEND |
      fs.constants.O_NOFOLLOW,
    0o600,
  )
  let child
  try {
    child = spawn(process.execPath, [server], {
      detached: true,
      cwd: path.dirname(server),
      env: {
        ...process.env,
        ADL_HOME: home,
        ...(process.env.METANOIA_DIR
          ? { METANOIA_DIR: path.resolve(process.env.METANOIA_DIR) }
          : {}),
      },
      stdio: ['ignore', fd, fd],
    })
  } finally {
    fs.closeSync(fd)
  }
  let failed
  child.once('error', (e) => {
    failed = e
  })
  child.unref()
  for (let i = 0; i < 100; i++) {
    await sleep(100)
    if (await health(cfg)) return cfg
    if (failed || child.exitCode !== null || child.signalCode) break
  }
  throw Error(
    'O Manager não iniciou. Confira ' +
      log +
      ' e execute adl projeto verificar.',
  )
}

function projects(cfg) {
  return registeredProjects().map(({ id, name, folder }) => {
    const main = originFor(cfg, id),
      review = originFor(cfg, id, true)
    return {
      id,
      nome: name,
      pastas: [...new Set([folder, ...(cfg?.projects[id]?.folders ?? [])])],
      origem: main,
      origemRevisao: review,
      projeto: main && main + '/#p/produto',
      revisao: review && review + '/#p/produto',
    }
  })
}

async function status(cfg) {
  const proc = await health(cfg)
  return {
    ativo: !!proc,
    pid: proc?.pid ?? null,
    porta: cfg?.port ?? null,
    origem: cfg ? origin(cfg) + '/' : null,
    projetos: projects(cfg).map((project) => {
      const details = proc?.projects?.find((item) => item.id === project.id)
      const saude = details
        ? {
            starts: details.starts,
            tabs: details.tabs,
            pending: details.pending,
            writes: details.writes,
          }
        : null
      return { ...project, saude }
    }),
    login: loginInfo().ativado,
  }
}

const label =
  'local.agentic-design-lab.manager.' +
  createHash('sha256').update(home).digest('hex').slice(0, 16)
const plist = path.join(
  os.homedir(),
  'Library',
  'LaunchAgents',
  label + '.plist',
)

function loginInfo() {
  return {
    disponivel: process.platform === 'darwin',
    ativado: process.platform === 'darwin' && fs.existsSync(plist),
    arquivo: process.platform === 'darwin' ? plist : null,
  }
}

export function managerPlist() {
  const esc = (s) =>
    String(s)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
  const env = { ADL_HOME: home, PATH: process.env.PATH }
  if (process.env.METANOIA_DIR)
    env.METANOIA_DIR = path.resolve(process.env.METANOIA_DIR)
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>${label}</string>
<key>ProgramArguments</key><array><string>${esc(process.execPath)}</string><string>${esc(server)}</string></array>
<key>EnvironmentVariables</key><dict>
${Object.entries(env)
  .map(([k, v]) => '<key>' + k + '</key><string>' + esc(v) + '</string>')
  .join('\n')}
</dict>
<key>WorkingDirectory</key><string>${esc(path.dirname(server))}</string>
<key>RunAtLoad</key><true/>
<key>StandardOutPath</key><string>${esc(log)}</string>
<key>StandardErrorPath</key><string>${esc(log)}</string>
</dict></plist>\n`
}

async function login(action) {
  if (action === 'status') return loginInfo()
  if (!['ativar', 'desativar'].includes(action))
    throw Error('Use adl manager login ativar, desativar ou status.')
  if (process.platform !== 'darwin')
    throw Error(
      'O início no login está disponível no macOS. Use adl manager iniciar.',
    )
  if (
    fs.existsSync(plist) &&
    (!fs.lstatSync(plist).isFile() ||
      !fs
        .readFileSync(plist, 'utf8')
        .includes('<string>' + label + '</string>'))
  )
    throw Error('Arquivo de login desconhecido. Confira ' + plist)
  if (action === 'ativar') {
    await startManager()
    fs.mkdirSync(path.dirname(plist), { recursive: true, mode: 0o700 })
    const tmp = plist + '.' + randomBytes(6).toString('hex')
    fs.writeFileSync(tmp, managerPlist(), {
      mode: 0o600,
      flag: 'wx',
      flush: true,
    })
    fs.renameSync(tmp, plist)
  } else fs.rmSync(plist, { force: true })
  return {
    ...loginInfo(),
    vigencia: 'próximo login',
    sessaoAtual: 'Use adl manager encerrar para parar o Manager nesta sessão.',
  }
}

async function openProject([input, ...args]) {
  let chosen,
    story,
    review = false
  while (args.length) {
    const option = args.shift()
    if (option === '--projeto' && !chosen && args[0]) chosen = args.shift()
    else if (option === '--story' && !story && args[0]) story = args.shift()
    else if (option === '--revisao' && !review) review = true
    else
      throw Error(
        'Use adl manager abrir ID-OU-PASTA [--projeto ID] [--story ID] [--revisao].',
      )
  }
  if (
    story &&
    (!/^[a-zA-Z0-9_.-]{1,160}$/.test(story) || ['.', '..'].includes(story))
  )
    throw Error('ID de Story inválido.')
  const options = candidates(input || process.cwd())
  if (options.length > 1 && !chosen) {
    process.exitCode = 2
    return {
      erro: 'projeto_ambiguo',
      projetos: options.map((p) => ({ id: p.id, nome: p.name })),
      proximo: 'Repita com --projeto ID ou cancele. Nenhum vínculo mudou.',
    }
  }
  const entry = options.find((p) => !chosen || p.id === chosen)
  if (!entry)
    throw Error(
      'Nenhum projeto correspondente. Confira adl manager status e adl manager vincular ID PASTA.',
    )
  const cfg = await startManager()
  await managerRequest('/__adl/start/' + entry.id, 'POST', cfg)
  const item = projects(cfg).find((p) => p.id === entry.id)
  return {
    ...item,
    url: originFor(cfg, entry.id, review) + '/#p/' + (story || 'produto'),
  }
}

export async function managerCommand([command, ...args]) {
  let result
  if (!command || ['ajuda', '--help', 'help'].includes(command))
    return console.log(help)
  if (command === 'iniciar' && !args.length)
    result = await status(await startManager())
  else if (command === 'status' && !args.length)
    result = await status(readManager())
  else if (command === 'encerrar' && !args.length) {
    const cfg = readManager()
    if (await health(cfg)) {
      await managerRequest('/__adl/quit', 'POST', cfg)
      for (let i = 0; i < 60; i++) {
        await sleep(100)
        try {
          if (!(await health(cfg))) break
        } catch (e) {
          // The shutdown may race the first health probe. Confirm again.
          if (e.code !== 'ECONNRESET') throw e
        }
        if (i === 59)
          throw Error(
            'O Manager ainda está encerrando. Confira adl manager status.',
          )
      }
    }
    result = { ativo: false }
  } else if (command === 'login' && args.length <= 1)
    result = await login(args[0] ?? 'status')
  else if (command === 'abrir') result = await openProject(args)
  else if (command === 'parar' && args.length === 1)
    result = await managerRequest('/__adl/stop/' + args[0], 'POST')
  else if (['vincular', 'desvincular'].includes(command) && args.length === 2)
    result = bindFolder(args[0], args[1], command === 'desvincular')
  else throw Error('Comando ou argumentos inválidos. Use adl manager ajuda.')
  console.log(JSON.stringify(result, null, 2))
}
