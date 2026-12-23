import { readFileSync } from 'node:fs'
import { wikiClient, storyLink } from './wiki-client.mjs'

import { objectHelp } from '../objetos/objects.mjs'

export async function objectCommand([op, link, file, ...rest]) {
  if (!op || ['--help', 'help', '-h', 'ajuda'].includes(op) || link === '--help') return console.log(objectHelp)
  if (!link || rest.length) throw Error(objectHelp)
  const client = wikiClient(link)
  let input
  if (op === 'ler' && !file) input = { op, id: storyLink(link).id }
  else if (op === 'listar' && !new URL(link).hash) input = { op, source: file }
  else if (['aplicar','escrever'].includes(op) && file && !new URL(link).hash) {
    const batch = JSON.parse(readFileSync(file === '-' ? 0 : file, 'utf8'))
    input = { ...batch, op }
  } else throw Error(objectHelp)
  console.log(JSON.stringify(await client.objects(input), null, 2))
}

const help = `Memória da wiki do ADL local
  adl wiki skills ORIGEM [pergunta]
  adl wiki skill ORIGEM NOME
  adl wiki context LINK-DA-STORY
  adl wiki memoria --help    consultar, propor, decidir e exportar
  adl wiki status --help     listar, criar, atribuir e limpar status
  adl wiki aceite LINK-DA-STORY ARQUIVO-TEXTO|- --revisao N
  adl wiki source LINK-DA-STORY ID-DA-FONTE [--checkpoint ID]
  adl wiki checkpoint LINK-DA-STORY ARQUIVO-JSON|-
  adl wiki review LINK-DA-STORY ID-DO-CHECKPOINT
  adl wiki mcp --pessoal     adl_discover por pasta ou link estável, leitura por padrão
  adl wiki mcp --delegado    somente a tarefa autorizada no canal ADL_DELEGATION
  adl wiki mcp ORIGEM
  adl wiki mcp --novo ID Nome PASTA   (com ADL_HOME isolado)

Copie a origem do projeto em adl projeto status, sem /#p/ID. Para o perfil de revisão, use origemRevisao.
O MCP usa stdio e o mesmo ADL_HOME do Manager. Os links diretos em 127.0.0.1 continuam válidos com a base ativa.
Comece por skills e context. Use source para obter a versão de cada evidência antes de gravar.
Para corrigir o aceite pelo terminal, use a revisão de context e informe um arquivo UTF-8 ou - para stdin.
`
const acceptanceUsage = 'adl wiki aceite LINK-DA-STORY ARQUIVO-TEXTO|- --revisao N'
const acceptanceHelp = `${acceptanceUsage}

Leia a ficha com adl wiki context LINK-DA-STORY e use a revisão devolvida.
Informe um arquivo UTF-8 ou passe o texto pela entrada padrão com -.
A saída JSON confirma a Story, o aceite e a revisão. Depois, confira com wiki context.

Exemplo em um terminal sem acesso de escrita ao kit
  printf '%s\\n' "Dado um objeto reservado, quando ele volta a ficar disponível, então recebo o aviso." |
    node adl.mjs wiki aceite "$LINK_DA_STORY" - --revisao "$REVISAO"
`

const statusHelp = `Status das Stories no projeto local
  adl wiki status listar ORIGEM|LINK-DA-STORY
  adl wiki status criar ORIGEM|LINK-DA-STORY "NOME" --revisao N
  adl wiki status atribuir LINK-DA-STORY "NOME OU ID" --revisao N
  adl wiki status limpar LINK-DA-STORY --revisao N

Use a origem de adl projeto status ou o link direto /#p/ID nessa origem.
Comece por listar com o link para ler project, revision, story.status e statuses.
Use a revision devolvida pela operação anterior em cada escrita.
Criar reutiliza nomes existentes. Limpar tira a seleção de uma Story.
Confira o resultado com listar e abra storyMap e camadas quando disponíveis.
`

async function statusCommand(action, args) {
  if ([action, ...args].includes('--help') || [undefined, 'help', 'ajuda', '-h'].includes(action)) {
    console.log(statusHelp)
    return
  }
  const [link, ...params] = args
  const read = action === 'listar'
  const requiresStory = action === 'atribuir' || action === 'limpar'
  const value = action === 'criar' || action === 'atribuir' ? params.shift() : null
  if (!link || !(read || requiresStory || action === 'criar') ||
      (value !== null && !value) || (read ? params.length !== 0 :
        params.length !== 2 || params[0] !== '--revisao' || !/^\d+$/.test(params[1])))
    throw Error(statusHelp)
  const client = wikiClient(link)
  const id = requiresStory || new URL(link).hash ? storyLink(link).id : null
  const result = await client.storyStatus(action, id, value, Number(params[1]))
  console.log(JSON.stringify(result, null, 2))
}

export async function wikiCommand([op, link, ...args]) {
  if (!op || op === 'help' || op === '--help') {
    console.log(help)
    return
  }
  if (op === 'memoria') {
    const { memoryCommand } = await import('./wiki-memory.mjs')
    return memoryCommand([link, ...args])
  }
  if (op === 'status') return statusCommand(link, args)
  if (op === 'aceite' && [undefined, 'help', 'ajuda', '--help', '-h'].includes(link)) {
    console.log(acceptanceHelp)
    return
  }
  if ([undefined, 'help', 'ajuda', '--help', '-h'].includes(link)) {
    console.log(help)
    if (op === 'checkpoint') console.log(`Use a revisão de wiki context e o par id/version de wiki source. topicId é o ID da página de memória vinculada à Story. Gere um UUID novo e preserve-o ao reenviar o mesmo conteúdo.
{"requestId":"UUID","revision":1,"topicId":"memoria","result":"Resultado observado","limits":"Limite da prova","next":"Próxima ação","sources":[{"id":"prova","version":"VERSÃO"}]}`)
    if (op === 'source') console.log('Use o ID de uma fonte de wiki context ou o próprio ID do checkpoint. Para recuperar a versão histórica, passe o ID da fonte e --checkpoint ID.')
    return
  }
  if (op === 'mcp') {
    if (process.env.ADL_DELEGATION !== undefined && link !== '--delegado')
      throw Error('Uma sessão com ADL_DELEGATION exige wiki mcp --delegado.')
    const { runWikiMcp } = await import('../mcp/wiki-mcp.mjs')
    if (link === '--novo') return runWikiMcp(null, args)
    if (args.length) throw Error(help)
    if (link === '--delegado' || link === '--pessoal') return runWikiMcp(null, [], link.slice(2))
    await runWikiMcp(wikiClient(link))
    return
  }
  let result
  if (op === 'skills') result = await wikiClient(link).skills(args.join(' '))
  else if (op === 'skill') result = await wikiClient(link).skill(args[0])
  else {
    const { origin, id } = storyLink(link)
    const client = wikiClient(origin)
    switch (op) {
      case 'context':
        result = await client.context(id, { includeStatus: true })
        break
      case 'aceite': {
        const [file, option, revision] = args
        if (args.length !== 3 || !file || option !== '--revisao' || !/^\d+$/.test(revision))
          throw Error('Uso: ' + acceptanceUsage)
        result = await client.updateAcceptance(id, Number(revision), readFileSync(file === '-' ? 0 : file, 'utf8'))
        break
      }
      case 'source': {
        const [source, option, checkpoint] = args
        if (!source || (args.length !== 1 && (args.length !== 3 || option !== '--checkpoint' || !checkpoint)))
          throw Error('Uso: adl wiki source LINK-DA-STORY ID-DA-FONTE [--checkpoint ID]')
        result = await client.source(id, source, checkpoint)
        break
      }
      case 'checkpoint':
        if (!args[0]) throw Error('Informe um arquivo JSON ou - para usar stdin.')
        result = await client.save(id, JSON.parse(readFileSync(args[0] === '-' ? 0 : args[0], 'utf8')))
        break
      case 'review':
        result = await client.review(id, args[0])
        break
      default:
        throw Error('Comando de wiki desconhecido. Use adl wiki help.')
    }
  }
  console.log(JSON.stringify(result, null, 2))
}
