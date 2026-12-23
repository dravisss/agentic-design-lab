import { readFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { wikiClient } from '../wiki/wiki-client.mjs'
import { equipeRequest } from './client.mjs'
import { serveTeam } from './server.mjs'
import { equipeMcp } from './mcp.mjs'

const help = `Compartilhar uma Story do ADL
No servidor, defina ADL_EQUIPE_DIR como pasta privada exclusiva da sala.
  adl equipe recorte ORIGEM [ID-JORNADA]  (somente inventário local)
  adl equipe servir LINK --porta 8700 --fontes decisao,prova [--editaveis decisao] [--memoria] --nome "Responsável"
    Para acesso remoto adicione --host IP --origem https://HOST:PORTA --cert CERT --chave CHAVE
  adl equipe painel
  adl equipe convidar designer|agent|reader "Nome" [--horas 24]
  adl equipe revogar ID-DO-CONVITE
  adl equipe revisar ARQUIVO.json|-  {id,action:"accept"|"reject",version,text?}
No cliente, informe ADL_EQUIPE_ORIGIN e ADL_EQUIPE_TOKEN.
  adl equipe ler
  adl equipe sugerir analysis|accept|rule|document|link|html ARQUIVO.json|-  {id?,targetId?,baseVersion,text}
  adl equipe mcp  (somente via credencial explícita do convite)
Use story.version na versão de origem. Agent só pode analisar. Guarde o link como credencial. Ver docs/equipe.md.`
export async function equipeCli(args) {
  const [action, ...argv] = args
  if (!action || action === '--help' || action === 'ajuda') return help
  const dir = process.env.ADL_EQUIPE_DIR && resolve(process.env.ADL_EQUIPE_DIR)
  const opt = (name, fallback) => {
    const i = argv.indexOf('--' + name)
    if (i === -1) return fallback
    if (!argv[i + 1] || argv[i + 1].startsWith('--'))
      throw Error('Informe --' + name)
    return argv[i + 1]
  }
  if (action === 'recorte') {
    const [origin, journey] = argv
    const { project, objects } = await wikiClient(origin).objects({
      op: 'listar',
    })
    const active = objects.filter(
      (o) => !o.archived && o.kind !== 'Checkpoint' && o.source !== 'databases',
    )
    if (
      journey &&
      !active.some((x) => x.id === journey && x.source === 'journeys')
    )
      throw Error('Jornada ativa não encontrada.')
    const selected = new Set([journey])
    if (journey)
      for (const source of ['steps', 'stories']) {
        for (const x of active)
          if (x.source === source && selected.has(x.parent)) selected.add(x.id)
      }
    return {
      project,
      objects: active
        .filter((x) => !journey || selected.has(x.id))
        .map(({ id, title, source, parent }) => ({
          id,
          title,
          source,
          parent,
        })),
    }
  }
  if (action === 'servir') {
    if (!dir) throw Error('Defina ADL_EQUIPE_DIR para a sala.')
    const session = await serveTeam({
      link: argv[0],
      dir,
      memory: argv.includes('--memoria'),
      ownerName: opt('nome'),
      host: opt('host'),
      port: Number(opt('porta', 0)),
      editableIds: opt('editaveis', '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
      publicOrigin: opt('origem'),
      cert: opt('cert'),
      key: opt('chave'),
      sourceIds: opt('fontes', '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
    })
    const stop = () => session.close()
    process.once('SIGINT', stop)
    process.once('SIGTERM', stop)
    return {
      origin: session.origin,
      owner:
        'Abra adl equipe painel no servidor. Não compartilhe o link administrativo.',
    }
  }
  const remote = {
    origin: process.env.ADL_EQUIPE_ORIGIN,
    token: process.env.ADL_EQUIPE_TOKEN,
  }
  if ((remote.origin || remote.token) && !(remote.origin && remote.token))
    throw Error('Informe origem e credencial do convite.')
  if (!remote.origin && (action === 'mcp' || !dir))
    throw Error('Defina ADL_EQUIPE_ORIGIN e ADL_EQUIPE_TOKEN.')
  const { origin, token } = remote.origin
    ? remote
    : JSON.parse(readFileSync(join(dir, 'owner.json'), 'utf8'))
  const api = (op, body) => equipeRequest(origin, token, '/api/' + op, body)
  const body = (f) => JSON.parse(readFileSync(f === '-' ? 0 : f, 'utf8'))
  switch (action) {
    case 'painel':
      return { link: origin + '/#convite=' + token }
    case 'ler':
      return api('contexto')
    case 'convidar':
      return api('convidar', {
        role: argv[0],
        name: argv[1],
        hours: Number(opt('horas', 24)),
      })
    case 'sugerir': {
      const { id = randomUUID(), text, baseVersion, targetId } = body(argv[1])
      return api('sugestoes', {
        id,
        field: argv[0],
        text,
        baseVersion,
        targetId,
      })
    }
    case 'revogar':
      return api('revogar', { id: argv[0] })
    case 'revisar':
      return api('revisar', body(argv[0]))
    case 'mcp':
      await equipeMcp(origin, token)
      return
    default:
      throw Error(help)
  }
}
