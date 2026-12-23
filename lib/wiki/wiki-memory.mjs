import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { storyLink, wikiClient } from './wiki-client.mjs'

const help = `Memória temporal de uma Story
  adl wiki memoria LINK [--em ISO] [--conhecido-em ISO]
  adl wiki memoria propor LINK ARQUIVO-JSON|-
  adl wiki memoria decidir LINK ARQUIVO-JSON|-
  adl wiki memoria exportar LINK PASTA-NOVA

As datas exigem fuso. --em seleciona a vigência e --conhecido-em limita os registros conhecidos.
Use revision de wiki context e id/version de wiki source. Um UUID por execução. Preserve-o na repetição.
Propor pela origem de revisão, declarando o agente quando houver
{"requestId":"UUID","revision":1,"topicId":"decisao","source":{"id":"prova","version":"VERSÃO"},"observed":"O teste aceitou duas reservas","commit":"código avaliado","proposal":"Verificar o intervalo inteiro","agent":"agente executor"}
Opcionalmente envie excerpt com o trecho autorizado. Nunca envie a nota privada inteira.
Decidir pela origem da pessoa responsável. Escolha accepted, rejected ou returned
{"requestId":"UUID","revision":2,"proposalId":"UUID","action":"accepted","decision":"Verificar o intervalo inteiro","reason":"Uma reserva de 45 min ocupa mais de um horário","validFrom":"2026-01-10T14:00:00Z","next":"Rever a tela"}
A decisão registra orientação e pendência. Não altera o aceite da Story.`

const secret = /(?:-----BEGIN [\w ]*PRIVATE KEY-----|\b(?:bearer\s+\S+|sk-[\w-]{12,}|gh[pousr]_[\w-]{12,}|(?:password|senha|token|api[_-]?key|secret)["']?\s*[:=]\s*\S+)|https?:\/\/[^\s/]*:[^\s/]*@)/i;
// Keep source Markdown inert when opened in a reader with remote images enabled.
const quoted = value => '\n' + String(value ?? '').replace(/\r\n?/g, '\n').split('\n').map(line => '        ' + line).join('\n') + '\n'

// Export filenames come only from the server's UUIDs, never from document titles.
export function exportMemory(memory, directory) {
  const folder = resolve(directory)
  const files = new Map()
  const lines = ['# Story', quoted(memory.story.title), '', '## Regra atual', quoted(memory.story.rule),
    '', '## Aceite atual', quoted(memory.story.accept), '', '## Decisão vigente',
    quoted(memory.current?.decision ?? 'Nenhuma decisão aprovada para este instante.'), '', '## Revisões']
  const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
  for (const item of memory.history) {
    lines.push('', `- [${item.action} · ${item.recordedAt}](./proposta-${item.proposalId}.md)`, quoted(item.decision))
  }
  lines.push('', '## Propostas')
  for (const p of memory.proposals) {
    if (!uuid.test(p.id)) throw Error('ID de proposta inválido.')
    const name = 'proposta-' + p.id + '.md'
    lines.push('', `- [${p.status} · ${p.id}](./${name})`, quoted(p.proposal))
    const page = ['[Story](./README.md)', '', '# Proposta', quoted(p.proposal),
      '', '## Página de origem', quoted(p.topic.title + ' · ' + p.topic.id)]
    for (const review of memory.history.filter(e => e.proposalId === p.id)) {
      page.push('', '## ' + review.action, quoted(review.decision), quoted(review.reason),
        quoted(review.author + ' · vigente desde ' + review.validFrom + ' · registrada em ' + review.recordedAt),
        quoted(review.next))
    }
    for (const item of p.observations) {
      if (!uuid.test(item.id)) throw Error('ID de evidência inválido.')
      const proof = 'prova-' + item.id + '.md'
      page.push('', `[Prova · ${item.at}](./${proof})`, quoted(item.observed))
      files.set(proof, [`[Proposta](./${name})`, '', '# Evidência', quoted(item.source.title),
        quoted(item.source.id + ' · ' + item.source.version), quoted(item.author + ' · ' + item.commit),
        quoted(item.agent), quoted(item.excerpt), '', quoted(item.source.markdown)].join('\n'))
    }
    files.set(name, page.join('\n'))
  }
  files.set('README.md', lines.join('\n'))
  const manifest = { format: 'adl.memory.v1', files: [...files.keys()], ...memory }
  const json = JSON.stringify(manifest, (key, value) => {
    if (['path', 'url', 'canDecide'].includes(key)) return undefined
    if (typeof value === 'string' && secret.test(value))
      throw Error('Possível credencial. Revise o recorte antes de exportar.')
    return value
  }, 2)
  mkdirSync(folder, { mode: 0o700 })
  files.set('manifest.json', json)
  for (const [name, content] of files)
    writeFileSync(join(folder, name), content + '\n', { flag: 'wx', mode: 0o600 })
  return { folder, project: memory.project, story: memory.story.id, revision: memory.revision, files: [...files.keys()] }
}

export async function memoryCommand([op, ...args]) {
  if (!op || ['--help', '-h', 'help', 'ajuda'].includes(op) || args.includes('--help')) return console.log(help)
  const read = !['propor', 'decidir', 'exportar'].includes(op)
  const { origin, id } = storyLink(read ? op : args.shift())
  const client = wikiClient(origin)
  let result
  if (read) {
    const filters = {}
    while (args.length) {
      const flag = args.shift()
      if (!['--em', '--conhecido-em'].includes(flag) || !args[0]) throw Error(help)
      filters[flag === '--em' ? 'at' : 'knownAt'] = args.shift()
    }
    result = await client.memory(id, filters)
  } else {
    if (args.length !== 1) throw Error(help)
    if (op === 'exportar') result = exportMemory(await client.memory(id), args[0])
    else {
      const input = JSON.parse(readFileSync(args[0] === '-' ? 0 : args[0], 'utf8'))
      if (op === 'propor') input.action = 'propose'
      else if (!['accepted', 'rejected', 'returned'].includes(input.action)) throw Error(help)
      result = await client.saveMemory(id, input)
    }
  }
  console.log(JSON.stringify(result, null, 2))
}
