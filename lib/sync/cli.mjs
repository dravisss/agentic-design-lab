import { readFileSync } from 'node:fs'
import { equipeOrigin, equipeRequest } from '../equipe/client.mjs'
import { openCopies } from './store.mjs'

export const syncHelp = `Cópia local de um recorte autorizado do Design Lab

  adl sync preparar NOME ORIGEM
  adl sync listar
  adl sync ler NOME
  adl sync sugerir NOME accept|rule|analysis "TEXTO" [--agente NOME]
  adl sync atualizar NOME
  adl sync enviar NOME
  adl sync sugerir NOME document|link|html|accept|rule TEXTO|- --alvo ID
  adl sync mcp NOME
  adl sync abrir NOME
  adl sync excluir NOME --confirmar

Preparar, atualizar e enviar usam ADL_EQUIPE_TOKEN ou recebem o convite pelo stdin.
ORIGEM é o endereço HTTPS da equipe sem fragmento. Em ensaios locais use http://127.0.0.1:PORTA.
A cópia em ADL_HOME é privada deste usuário local. Não guarde nem compartilhe o convite no projeto.
Ler, sugerir e abrir funcionam sem rede. Use "-" para escrever a sugestão pelo stdin.
Para um agente com identidade própria, prepare outra cópia com o convite do agente.
--agente só identifica a origem de uma análise local, enviada como contribuição do titular.
Para document envie Markdown completo. Para link envie {"name":"Prova","target":"ID"}.
Para html envie {"title":"Protótipo","html":"<p>Exemplo</p>"}. Use uma página comum.
Atualizar verifica o acesso e traz o estado da equipe sem enviar o trabalho local.
Enviar revalida o convite e envia as sugestões pendentes para revisão. Só a responsável aprova.
Ao abrir a interface, mantenha o terminal aberto. Use Ctrl+C para parar. Veja docs/sync.md.`

export function credential(value, origin) {
  if (!value) throw Error('Informe o convite pelo stdin ou use ADL_EQUIPE_TOKEN.')
  if (/^[a-zA-Z0-9_-]{43}$/.test(value)) return value
  let url
  try {
    url = new URL(value)
  } catch {
    throw Error('Convite inválido.')
  }
  if (url.origin !== origin || url.username || url.password || url.search || url.pathname !== '/')
    throw Error('O convite não corresponde à origem da equipe.')
  const token = /^#convite=([A-Za-z0-9_-]{43})$/.exec(url.hash)?.[1]
  if (!token) throw Error('Convite inválido.')
  return token
}

function readToken(origin) {
  return credential(
    process.env.ADL_EQUIPE_TOKEN || (!process.stdin.isTTY && readFileSync(0, 'utf8').trim()),
    origin,
  )
}
function compact(state) {
  return {
    ...state,
    context: {
      ...state.context,
      attachments: (state.context.attachments || []).map(({ base64, ...meta }) => meta),
    },
  }
}
export async function syncCli([action, name, arg, text, flag, agent, ...rest]) {
  if (!action || ['--help', '-h', 'help', 'ajuda'].includes(action)) return syncHelp
  const store = openCopies()
  if (action === 'listar' && !name) return store.list()
  if (!name || rest.length) throw Error(syncHelp)
  if (action === 'preparar' && arg && !text) {
    const origin = equipeOrigin(arg),
      token = readToken(origin)
    return compact(
      store.prepare(name, origin, token, await equipeRequest(origin, token, '/api/contexto')),
    )
  }
  if (action === 'ler' && !arg) return compact(store.read(name))
  if (action === 'sugerir' && text && (!flag || (['--agente', '--alvo'].includes(flag) && agent))) {
    const s = store.draft(name, {
      field: arg,
      text: text === '-' ? readFileSync(0, 'utf8').trim() : text,
      ...(flag === '--alvo' ? { targetId: agent } : { agent }),
    })
    return {
      name,
      project: s.context.project,
      story: s.context.story.id,
      contribution: s.queue.at(-1),
    }
  }
  if (['atualizar', 'enviar'].includes(action) && !arg) {
    const { origin } = store.read(name)
    return compact(await store.refresh(name, readToken(origin), equipeRequest, action === 'enviar'))
  }
  if (action === 'mcp' && !arg) {
    const { syncMcp } = await import('./mcp.mjs')
    await syncMcp(store, name)
    return
  }
  if (action === 'abrir' && !arg) {
    const { openLocal } = await import('./local.mjs')
    const { url } = await openLocal(store, name, process.env.ADL_EQUIPE_TOKEN)
    return { name, url }
  }
  if (action === 'excluir' && arg === '--confirmar' && !text) return store.discard(name)
  throw Error(syncHelp)
}
