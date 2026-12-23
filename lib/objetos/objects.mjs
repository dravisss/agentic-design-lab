import { isDeepStrictEqual } from 'node:util'
import { createHash, randomUUID } from 'node:crypto'

const kinds = {
  roles: 'Papel',
  jobs: 'Job',
  journeys: 'Jornada',
  steps: 'Passo',
  stories: 'Story',
  releases: 'Release',
  screens: 'Interface',
  components: 'Componente',
  tokens: 'Token',
  diagrams: 'Diagrama',
  rounds: 'Rodada',
  studies: 'Estudo',
  brand: 'Marca',
  research: 'Investigação',
  documents: 'Documento',
  history: 'Histórico',
}
const fields = {
  jobs: ['need'],
  journeys: ['trigger', 'outcome', 'slice', 'actor'],
  steps: ['outcome', 'domain', 'rule', 'tech'],
  stories: ['rule', 'accept', 'tech', 'note', 'release'],
  releases: ['description', 'outcome', 'success', 'state', 'color'],
}
const protectedIds = new Set([
  'produto',
  'marca',
  'investigacoes',
  'journeys',
  'visao',
  'necessidades',
])
const validation = (ok, message) => {
  if (!ok) throw Error(message)
}
function string(value, max = 4000, empty = false) {
  validation(
    typeof value === 'string' && (empty || value.trim()) && value.length <= max,
    'Informe texto válido de até ' + max + ' caracteres.',
  )
  return value.trim()
}
function keys(value, allowed) {
  validation(
    value && typeof value === 'object' && !Array.isArray(value),
    'Esperado um objeto JSON.',
  )
  for (const key of Object.keys(value))
    validation(allowed.includes(key), 'Campo desconhecido: ' + key)
}
function identifier(id) {
  validation(
    typeof id === 'string' && /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,159}$/.test(id),
    'ID inválido: ' + id,
  )
  return id
}
const relation = (name, target, id = randomUUID()) => ({
  id,
  type: 'relation',
  name,
  target,
  from: '',
  to: '',
})
const minimum = (f) =>
  f.id.startsWith('first-test-') || f.name === 'Story do primeiro ensaio'
function setProperty(p, id, name, value) {
  const props = (p.properties9 ??= [])
  const old = props.find((f) => f.id === id)
  validation(
    !old || old.type === 'text',
    'O identificador pertence a uma relação.',
  )
  if (old) Object.assign(old, { name, value })
  else props.push({ id, type: 'text', name, value })
}
function edit(p, data, get) {
  keys(data, ['title', 'summary', ...(fields[p.source] || [])])
  for (const [key, raw] of Object.entries(data)) {
    const value = string(
      raw,
      key === 'title' ? 360 : 4000,
      !['title', 'accept', 'need'].includes(key),
    )
    if (key === 'need') setProperty(p, key, 'Necessidade', value)
    else if (key === 'release') {
      const release = value && value !== 'none' ? get(value) : null
      validation(
        !release || release.source === 'releases',
        'Use o ID da ficha de Release.',
      )
      p.release = release?.sourceKey || release?.id || 'none'
      p.properties9 = (p.properties9 || []).filter(
        (f) => !f.target || get(f.target, true).source !== 'releases',
      )
    } else {
      if (key === 'color')
        validation(/^#[0-9a-f]{6}$/i.test(value), 'Cor inválida.')
      p[key] = value
      const mirror = p.properties9?.find(
        (f) => f.type === 'text' && f.id === key,
      )
      if (mirror) mirror.value = value
    }
  }
}

export function applyObjects(pages, actions) {
  validation(
    Array.isArray(actions) && actions.length && actions.length <= 200,
    'Use de 1 a 200 operações.',
  )
  const index = new Map(pages.map((p) => [p.id, p]))
  function get(id, archived = false) {
    const p = index.get(identifier(id))
    validation(p && (archived || !p.archived), 'Objeto indisponível: ' + id)
    return p
  }
  function belongs(story, journey, primary = story.parent) {
    return [
      primary,
      ...(story.properties9 || [])
        .filter((f) => f.type === 'relation')
        .map((f) => f.target),
    ].some((id) => {
      const step = index.get(id)
      return (
        step?.source === 'steps' && !step.archived && step.parent === journey
      )
    })
  }
  function parentFor(source, parent) {
    const owner = get(parent || (source ? 'db-' + source : 'produto'))
    const expected = { steps: 'journeys', stories: 'steps' }[source]
    validation(
      expected
        ? owner.source === expected
        : source
          ? owner.id === 'db-' + source
          : owner.area !== 'records' && owner.kind !== 'Checkpoint',
      'Pai incompatível: ' + owner.id,
    )
    return owner
  }
  function place(p, owner, before) {
    validation(owner.area === p.area, 'Escolha um destino da mesma área.')
    for (let q = owner; q; q = q.parent && get(q.parent))
      validation(q !== p, 'A mudança criaria um ciclo.')
    const next = before && get(before)
    validation(
      !next || (next !== p && next.parent === owner.id),
      'Use um irmão válido em before.',
    )
    if (p.source === 'stories' && p.parent !== owner.id) {
      const journey = get(owner.parent)
      const oldStep = index.get(p.parent)
      if (oldStep?.parent !== owner.parent) {
        const old = index.get(oldStep?.parent)
        if (old?.properties9 && !belongs(p, old.id, owner.id))
          old.properties9 = old.properties9.filter(
            (f) => !(minimum(f) && f.target === p.id),
          )
        const origin = p.properties9?.find((f) => f.id === 'jornada-origem')
        if (origin) origin.target = journey.id
      }
    }
    if (p.source === 'steps' && p.parent !== owner.id)
      validation(
        !pages.some(
          (q) =>
            q.parent === p.id ||
            (q.source === 'stories' &&
              q.properties9?.some((f) => f.target === p.id)),
        ),
        'Mova as Stories antes de transferir o Passo entre jornadas.',
      )
    p.parent = owner.id
    const i = pages.indexOf(p)
    if (i >= 0) pages.splice(i, 1)
    pages.splice(next ? pages.indexOf(next) : pages.length, 0, p)
    if (
      p.area !== 'records' &&
      !owner.blocks.some((b) => b.type === 'children')
    )
      owner.blocks.push({
        id: randomUUID(),
        type: 'children',
        title: 'Páginas',
      })
  }
  for (const a of actions) {
    validation(a && typeof a === 'object', 'Operação inválida.')
    const id = identifier(a.id)
    const check = (...args) => keys(a, ['op', 'id', ...args])
    if (a.op === 'criar') {
      check('source', 'parent', 'before', 'kind', 'markdown', 'data')
      validation(
        !index.has(id) && !id.startsWith('wiki-') && !id.startsWith('db-'),
        'ID ocupado ou reservado: ' + id,
      )
      const source = a.source || ''
      validation(
        !source || Object.hasOwn(kinds, source),
        'Fonte desconhecida: ' + source,
      )
      const owner = parentFor(source, a.parent)
      const p = {
        id,
        area: owner.area,
        parent: owner.id,
        title: string(a.data?.title, 360),
        summary: '',
        kind: source ? kinds[source] : string(a.kind || 'Documento', 80),
        icon: 'FileText',
        blocks: [{ id: randomUUID(), type: 'body', title: '' }],
        properties9: [],
        markdown: string(a.markdown ?? '', 100000, true),
      }
      validation(
        p.kind !== 'Checkpoint',
        'Use wiki checkpoint para registrar um checkpoint.',
      )
      if (source) Object.assign(p, { source, sourceKey: id })
      if (source === 'releases') {
        validation(
          /^release-[a-z0-9_-]+$/.test(id),
          'Use release-SLUG para a Release.',
        )
        p.sourceKey = id.slice(8)
        validation(
          !['all', 'none'].includes(p.sourceKey) &&
            !pages.some(
              (q) => q.source === 'releases' && q.sourceKey === p.sourceKey,
            ),
          'Chave de Release reservada ou existente.',
        )
      }
      if (source === 'stories')
        p.properties9.push(
          relation('Jornada de origem', owner.parent, 'jornada-origem'),
        )
      edit(p, a.data, get)
      if (source === 'stories')
        validation(p.accept, 'Inclua data.accept na Story.')
      if (source === 'jobs') validation(a.data.need, 'Inclua data.need no Job.')
      place(p, owner, a.before)
      index.set(id, p)
      continue
    }
    const p = get(id, a.op === 'restaurar')
    validation(
      p.kind !== 'Checkpoint' && p.source !== 'databases' && !p.simulated,
      'Registro protegido.',
    )
    switch (a.op) {
      case 'editar':
        check('data')
        edit(p, a.data, get)
        break
      case 'mover':
        check('parent', 'before')
        validation(p.parent && !protectedIds.has(id), 'Raiz protegida.')
        place(
          p,
          parentFor(p.area === 'records' ? p.source : '', a.parent || p.parent),
          a.before,
        )
        break
      case 'arquivar':
      case 'restaurar':
        check()
        validation(p.parent && !protectedIds.has(id), 'Raiz protegida.')
        if (a.op === 'arquivar') {
          validation(
            !pages.some((q) => !q.archived && q.parent === id),
            'Mova ou arquive os filhos primeiro.',
          )
          if (p.source === 'releases')
            validation(
              !pages.some(
                (q) =>
                  !q.archived &&
                  q.source === 'stories' &&
                  q.release === p.sourceKey,
              ),
              'Release em uso.',
            )
        } else get(p.parent)
        p.archived = a.op === 'arquivar'
        break
      case 'ligar': {
        check('target', 'name')
        const target = get(a.target)
        const name = string(a.name, 100)
        validation(
          name !== 'Story do primeiro ensaio',
          'Use recorte para incluir a Story.',
        )
        if (p.source === 'stories' && target.source === 'releases') {
          edit(p, { release: target.id }, get)
          break
        }
        validation(target !== p, 'Escolha outro objeto.')
        const props = (p.properties9 ??= [])
        if (
          !props.some(
            (f) =>
              f.type === 'relation' &&
              f.name === name &&
              f.target === target.id,
          )
        )
          props.push(relation(name, target.id))
        break
      }
      case 'desligar': {
        check('field')
        const f = p.properties9?.find((f) => f.id === a.field)
        validation(
          f?.type === 'relation' &&
            !f.id.startsWith('wiki-') &&
            f.id !== 'jornada-origem',
          'Relação inexistente ou protegida.',
        )
        p.properties9.splice(p.properties9.indexOf(f), 1)
        const step = index.get(f.target)
        if (
          p.source === 'stories' &&
          step?.source === 'steps' &&
          !belongs(p, step.parent)
        ) {
          const old = index.get(step.parent)
          if (old?.properties9)
            old.properties9 = old.properties9.filter(
              (x) => !(minimum(x) && x.target === id),
            )
        }
        break
      }
      case 'propriedade':
        check('field', 'name', 'value')
        validation(
          /^[a-z0-9_-]{1,100}$/i.test(identifier(a.field)) &&
            !a.field.startsWith('wiki-') &&
            !['title', 'summary', ...(fields[p.source] || [])].includes(
              a.field,
            ),
          'Propriedade reservada. Use editar para campos nativos.',
        )
        setProperty(
          p,
          a.field,
          string(a.name, 100),
          string(a.value, 4000, true),
        )
        break
      case 'recorte': {
        check('target', 'include')
        const story = get(a.target)
        validation(
          p.source === 'journeys' &&
            story.source === 'stories' &&
            belongs(story, id) &&
            typeof a.include === 'boolean',
          'Use uma Story da Jornada e include booleano.',
        )
        const props = (p.properties9 ??= [])
        const found = props.some((f) => minimum(f) && f.target === story.id)
        if (a.include && !found)
          props.push(
            relation(
              'Story do primeiro ensaio',
              story.id,
              'first-test-' + randomUUID(),
            ),
          )
        if (!a.include && found)
          p.properties9 = props.filter(
            (f) => !(minimum(f) && f.target === story.id),
          )
        break
      }
      case 'html': {
        check('block', 'title', 'html')
        const key = identifier(a.block)
        validation(!p.source, 'Use uma página de prévia vinculada à ficha.')

        validation(
          typeof a.html === 'string' &&
            a.html.trim() &&
            Buffer.byteLength(a.html) <= 500000,
          'Envie HTML de até 500 KB.',
        )
        const hash = createHash('sha256').update(a.html).digest('hex')
        const block = {
          id: key,
          title: string(a.title, 360),
          type: 'html',
          filename: key + '.html',
          url: '/api/blob/' + hash,
        }
        const old = p.blocks.find((b) => b.id === key)
        validation(
          !old || isDeepStrictEqual(old, block),
          'Bloco ocupado. A versão existente foi preservada. Para mudar o conteúdo use um novo block.',
        )
        if (!old) p.blocks.push(block)
        break
      }
      case 'bloco': {
        check('block', 'title', 'text', 'target', 'before')
        const key = identifier(a.block)
        const old = p.blocks.find((b) => b.id === key)
        validation(
          !old || ['text', 'ref'].includes(old.type),
          'Bloco protegido.',
        )
        const block = { id: key, title: string(a.title ?? '', 360, true) }
        if (a.target)
          Object.assign(block, { type: 'ref', target: get(a.target).id })
        else Object.assign(block, { type: 'text', text: string(a.text, 12000) })
        const pos = old ? p.blocks.indexOf(old) : p.blocks.length
        if (old) p.blocks.splice(pos, 1)
        const at = a.before ? p.blocks.findIndex((b) => b.id === a.before) : pos
        validation(at >= 0, 'Bloco de destino inválido.')
        p.blocks.splice(at, 0, block)
        break
      }
      default:
        throw Error('Operação inválida. Consulte objetos --help.')
    }
  }
}

export const objectHelp = `Objetos e wiki do ADL · base ativa
  adl objetos listar ORIGEM [FONTE]
  adl objetos ler LINK-DO-OBJETO
  adl objetos aplicar ORIGEM ARQUIVO.json|-
  adl objetos escrever ORIGEM ARQUIVO.json|-  (project, revision, id, version do objeto, mode append ou replace, markdown)

MCP já está ligado ao projeto. Para listar tudo use {"op":"listar"}. Para filtrar use {"op":"listar","source":"stories"}. Para ler use {"op":"ler","id":"ID-ou-link"}. Para aplicar acrescente "op":"aplicar" ao lote.
Para escrever via MCP, use op ler antes de cada gravação. Copie project e revision da raiz da resposta e version de object. Inclua os três campos em cada op escrever. Releia após cada mudança.
Na CLI, copie ORIGEM de adl projeto status sem o fragmento. ler usa ORIGEM/#p/ID.
Leia project e revision com listar. Aplique um lote JSON por arquivo ou stdin.
Exemplo (substitua project e revision pelos valores lidos)
{"project":"oficina","revision":1,"actions":[
 {"op":"criar","id":"memoria","parent":"investigacoes","data":{"title":"Memória"},"markdown":"Primeiro ensaio"},
 {"op":"ligar","id":"story-exemplo","target":"memoria","name":"Memória"}
]}
Em cada ação id identifica o objeto. Crie os pais antes dos filhos.
criar: id novo, data.title, data.summary opcional, parent, markdown inicial, kind livre para páginas.
Para registros use source: ${Object.keys(kinds).join(', ')}. Base automática, exceto steps (parent Jornada) e stories (parent Passo).
editar: data com os campos alterados. Campos extras por fonte: ${JSON.stringify(fields)}.
Use release-SLUG como ID da Release e data.release com esse ID na Story. "none" desassocia.
mover: parent e/ou before (ID de irmão). arquivar e restaurar: id.
ligar: name, target. desligar: field (ID da relação). propriedade: field, name, value.
recorte: id da Jornada, target da Story, include booleano.
bloco: block (ID), title opcional, text ou target, before opcional. Repita block para editar.
html: id de página sem source, block novo, title, html autocontido até 500 KB. Ligue a página à Story.
Para status e aceite use wiki status e wiki aceite. Consulte docs/objetos.md.`

export async function objects({ project, origin, request }, input) {
  keys(input, [
    'op',
    'source',
    'id',
    'project',
    'revision',
    'actions',
    'version',
    'mode',
    'markdown',
  ])
  const { data: state } = await request('/api/lab/pages')
  const summary = (p) => ({
    id: p.id,
    title: p.title,
    parent: p.parent,
    source: p.source,
    kind: p.kind,
    area: p.area,
    archived: !!p.archived,
    url: origin + '/#p/' + p.id,
  })
  const base = { project, origin, revision: state.revision }
  if (input.op === 'listar') {
    keys(input, ['op', 'source'])
    return {
      ...base,
      objects: state.pages
        .filter((p) => !input.source || p.source === input.source)
        .map(summary),
    }
  }
  if (input.op === 'escrever') {
    keys(input, [
      'op',
      'project',
      'revision',
      'id',
      'version',
      'mode',
      'markdown',
    ])
    validation(
      input.project === project,
      'Confira project na resposta de ler para esta ficha.',
    )
    validation(
      input.revision === state.revision,
      (input.revision == null ? 'Falta revision.' : 'A revisão mudou.') +
        ' Releia a ficha com op ler. Confira as mudanças e envie project e revision da raiz da resposta e version de object na próxima escrita.',
    )
    const page = state.pages.find(
      (p) => p.id === identifier(input.id) && !p.archived,
    )
    validation(
      page && page.kind !== 'Checkpoint' && page.source !== 'databases',
      'Página indisponível ou protegida.',
    )
    validation(
      ['append', 'replace'].includes(input.mode) &&
        /^[a-f0-9]{64}$/.test(input.version),
      'Use mode append ou replace e version de objetos ler.',
    )
    const path = '/api/docs/' + encodeURIComponent(page.docId)
    const { data: doc } = await request(path + '/markdown')
    validation(
      doc.contentVersion === input.version,
      'O documento mudou. Reabra o objeto com o kit atualizado.',
    )
    const markdown = string(input.markdown, 100000)
    const { data: receipt } = await request(path + '/content', {
      mode: input.mode,
      markdown,
      labEdit: {
        project,
        revision: state.revision,
        id: page.id,
        version: input.version,
      },
    })
    validation(
      receipt.ok,
      'Consulte a página para conferir a revisão proposta.',
    )
    const { data: current } = await request(path + '/markdown')
    return {
      ...base,
      object: summary(page),
      version: current.contentVersion,
      markdown: current.markdown,
      unresolvedLinks: receipt.unresolvedLinks || [],
    }
  }
  if (input.op === 'ler') {
    validation(
      !input.version,
      'Para a versão histórica use adl_read_source com story, source e checkpoint. objetos ler mostra a ficha atual.',
    )
    keys(input, ['op', 'id'])
    const page = state.pages.find((p) => p.id === identifier(input.id))
    validation(page, 'Objeto indisponível.')
    const { data: doc } = await request(
      '/api/docs/' + encodeURIComponent(page.docId) + '/markdown',
    )
    const incoming = state.pages.filter(
      (q) =>
        q.parent === page.id ||
        q.properties9?.some((f) => f.target === page.id) ||
        q.blocks.some((b) => b.target === page.id) ||
        (page.source === 'releases' &&
          q.source === 'stories' &&
          q.release === page.sourceKey),
    )
    return {
      ...base,
      object: {
        ...page,
        ...summary(page),
        version: doc.contentVersion,
        markdown: doc.markdown,
      },
      incoming: incoming.map(summary),
    }
  }
  validation(input.op === 'aplicar', 'Use listar, ler, aplicar ou escrever.')
  keys(input, ['op', 'project', 'revision', 'actions'])
  validation(
    input.project === project,
    'Projeto divergente. Confira objetos listar.',
  )
  validation(
    input.revision === state.revision,
    'A revisão mudou. Releia os objetos antes de aplicar.',
  )
  const pages = structuredClone(state.pages)
  applyObjects(pages, input.actions)
  for (const action of input.actions.filter((a) => a.op === 'html')) {
    const bytes = Buffer.from(action.html)
    const hash = createHash('sha256').update(bytes).digest('hex')
    const { data } = await request('/api/blob/' + hash, bytes)
    validation(data.ok && data.key === hash, 'O Lab não confirmou o anexo.')
  }
  const changed = !isDeepStrictEqual(pages, state.pages)
  const saved = changed
    ? (await request('/api/lab/pages', { revision: state.revision, pages }))
        .data
    : state
  const ids = new Set(input.actions.map((a) => a.id))
  return {
    ...base,
    revision: saved.revision,
    changed,
    ...(!input.actions.some((a) => a.op === 'html')
      ? {}
      : {
          previews: input.actions
            .filter((a) => a.op === 'html')
            .map((a) => {
              const block = saved.pages
                .find((p) => p.id === a.id)
                ?.blocks.find((b) => b.id === a.block)
              validation(
                block?.type === 'html',
                'O Lab não confirmou o bloco HTML.',
              )
              return {
                id: a.id,
                block: a.block,
                sha256: block.url.split('/').pop(),
                url: origin + '/#p/' + a.id,
                status: 'HTML gravado. Abra a página para testar a interação.',
              }
            }),
        }),
    objects: saved.pages.filter((p) => ids.has(p.id)).map(summary),
  }
}
