import { readManager, originFor } from '../manager/manager-registry.mjs'
import { managerFetch } from '../manager/manager-fetch.mjs'
import { objects } from '../objetos/objects.mjs'
import { randomUUID } from 'node:crypto'
import statusModel from '../../app/metanoia/story-status.cjs'

const { buildStoryStatuses, statusLabelKey, checkStatusLabel } = statusModel
const storyId = /^[a-zA-Z0-9_.-]{1,160}$/
const skillId = /^(adl-[a-z-]+|agentic-design-lab)$/
const helpPath = '/api/lab/wiki/skills'
const storyPath = (id) => '/api/lab/wiki/stories/' + id
const pagesPath = '/api/lab/pages'
const checkpointId = /^wiki-[a-f0-9-]{36}$/
const versionPath = /^\/api\/docs\/[a-f0-9-]{36}\/versions\/([a-f0-9-]{36})\/text$/

function destination(value) {
  const url = new URL(value)
  if (url.protocol !== 'http:' || !url.port ||
      url.username || url.password || url.pathname !== '/' || url.search)
    throw Error('Use a origem HTTP local do projeto do Lab.')
  if (url.hostname === '127.0.0.1') return { url }
  const config = readManager()
  const id = Object.keys(config?.projects ?? {}).find(id =>
    url.origin === originFor(config, id) || url.origin === originFor(config, id, true))
  if (!id)
    throw Error('Endereço não registrado neste ADL_HOME. Consulte adl projeto status.')
  return { url, config, id }
}

export function storyLink(value) {
  const { url } = destination(value)
  const id = /^(?:#p\/|#story\/)([a-zA-Z0-9_.-]+)$/.exec(url.hash)?.[1]
  if (!storyId.test(id || '')) throw Error('Use o link direto da Story, com /#p/ID.')
  return { origin: url.origin, id }
}

export function wikiClient(value) {
  const { url, config, id: expectedProject } = destination(value)
  const origin = url.origin
  let cookie, project, supportsStatus
  async function request(path, body, withSession = true) {
    const blob = Buffer.isBuffer(body)
    if (blob && !/^\/api\/blob\/[a-f0-9]{64}$/.test(path)) throw Error('Destino de anexo inválido.')
    const options = {
      method: blob ? 'PUT' : body ? 'POST' : 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(config && !cookie ? 270000 : 12000),
      headers: {
        Origin: origin,
        ...(config ? { Host: url.host, 'X-ADL-Manager': config.token } : {}),
        ...(body?.labEdit ? { 'X-ADL-Edit': '1' } : {}),
        ...(body ? { 'Content-Type': blob ? 'text/html' : 'application/json' } : {}),
        ...(withSession && cookie ? { Cookie: cookie } : {}),
      },
      ...(body ? { body: blob ? body : JSON.stringify(body) } : {}),
    }
    const response = config
      ? await managerFetch(config, path, options)
      : await fetch(origin + path, options)
    if (response.ok && !body && /^\/api\/blob\/[a-f0-9]{64}$/.test(path))
      return { data: Buffer.from(await response.arrayBuffer()), response }
    const data = await response.json().catch(() => null)
    if (!response.ok || !data) throw Error(data?.error || 'O Lab local respondeu HTTP ' + response.status)
    if (expectedProject && path === '/version' && data.project !== expectedProject)
      throw Error('A instância não corresponde ao projeto cadastrado no Manager.')
    return { data, response }
  }
  async function session() {
    if (cookie) return
    const { data, response: version } = await request('/version', null, false)
    supportsStatus = version.headers.get('ADL-Story-Statuses') === '1'
    if (!data.project || !data.version) throw Error('Instância do ADL indisponível.')
    const { response } = await request('/api/lab/session', {}, false)
    const local = response.headers.getSetCookie()[0]?.split(';', 1)[0]
    if (!local) throw Error('O Lab não abriu a sessão local.')
    project = data.project
    cookie = local
  }
  async function resolveStory(idOrLink) {
    if (storyId.test(idOrLink) && !['.', '..'].includes(idOrLink)) return idOrLink
    const link = storyLink(idOrLink)
    if (link.origin !== origin) {
      const target = destination(link.origin)
      const paired = config
        ? target.id === expectedProject
        : !target.config && (Number(url.port) ^ 1) === Number(target.url.port)
      if (!paired) throw Error('Abra o MCP na origem desta Story.')
      const linkedProject = await wikiClient(link.origin).instance()
      if (linkedProject.project !== project) throw Error('A Story pertence a outro projeto.')
    }
    if (['.', '..'].includes(link.id)) throw Error('Story inválida.')
    return link.id
  }
  function decorate(value) {
    if (Array.isArray(value)) return value.map(decorate)
    if (!value || typeof value !== 'object') return value
    const entries = Object.fromEntries(Object.entries(value).map(([key, item]) => [key, decorate(item)]))
    if (entries.path?.startsWith('/#p/')) entries.url = origin + entries.path
    return entries
  }
  async function onStory(story, suffix = '', body) {
    await session()
    const id = await resolveStory(story)
    return decorate((await request(storyPath(id) + suffix, body && { ...body, project })).data)
  }
  async function updateAcceptance(story, revision, text) {
    if (!Number.isSafeInteger(revision) || revision < 0) throw Error('Informe a revisão lida com wiki context.')
    const accept = text.trim()
    if (!accept || accept.length > 4000) throw Error('Informe um aceite de 1 a 4.000 caracteres.')
    await session()
    const id = await resolveStory(story)
    const { data: state } = await request(pagesPath)
    if (state.revision !== revision) throw Error('A revisão mudou. Reabra a Story com wiki context antes de gravar.')
    const page = state.pages.find((p) => p.id === id && p.source === 'stories' && !p.archived)
    if (!page) throw Error('Story indisponível.')

    const legacyAccept = page.properties9?.find((p) => p.id === 'accept' && p.type === 'text')
    const changed = page.accept !== accept || (legacyAccept != null && legacyAccept.value !== accept)
    if (changed) {
      page.accept = accept
      if (legacyAccept) legacyAccept.value = accept
    }
    const saved = changed ? (await request(pagesPath, { revision, pages: state.pages })).data : state
    const current = saved.pages?.find((p) => p.id === id)
    if (current?.accept !== accept) throw Error('O Lab não confirmou o aceite gravado. Reabra a Story com wiki context.')
    return {
      project, revision: saved.revision, changed,
      story: { id, title: current.title, accept: current.accept, url: origin + '/#p/' + id },
    }
  }
  async function storyStatus(action, story, value, revision) {
    const writing = action !== 'listar'
    if (!['listar', 'criar', 'atribuir', 'limpar'].includes(action)) throw Error('Operação de status inválida.')
    if (writing && (!Number.isSafeInteger(revision) || revision < 0))
      throw Error('Informe a revisão de wiki status listar.')
    await session()
    if (!supportsStatus)
      throw Error('Atualize o projeto ' + project + ' com o kit atual antes de usar status. Consulte docs/comecar-adl.md.')
    const id = story ? await resolveStory(story) : null
    const { data: state } = await request(pagesPath)
    if (writing && state.revision !== revision)
      throw Error('A revisão mudou. Confira o projeto com wiki status listar antes de gravar.')
    const base = state.pages.find(p => p.id === 'db-stories' && !p.archived)
    if (!base) throw Error('Base de Stories indisponível neste projeto.')
    const records = state.pages.filter(p => p.source === 'stories' && !p.archived && !p.simulated)
    const page = records.find(p => p.id === id)
    if (!page && (id || action === 'atribuir' || action === 'limpar')) throw Error('Story indisponível.')
    const { options } = buildStoryStatuses(state)
    let selected
    let changed = false
    if (action === 'criar' || action === 'atribuir') {
      if (typeof value !== 'string' || !value.trim()) throw Error('Informe o nome ou ID do status em value.')
      const label = value.trim()
      const matches = options.filter(item => statusLabelKey(item.label) === statusLabelKey(label))
      if (action === 'atribuir') {
        const exact = options.find(item => item.id === value)
        if (exact && !matches.includes(exact)) matches.push(exact)
      }
      if (matches.length > 1) throw Error('Status ambíguo. Confira os IDs com wiki status listar.')
      selected = matches[0]
      if (action === 'criar') {
        const error = checkStatusLabel(value)
        if (error) throw Error(error)
        if (!selected) {
          selected = { id: 'status-' + randomUUID(), label }
          base.storyStatuses = [...options, selected]
          changed = true
        }
      } else if (!selected) {
        throw Error('Status desconhecido neste projeto. Consulte wiki status listar ou use wiki status criar.')
      }
    }
    if (action === 'atribuir' || action === 'limpar') {
      const next = selected?.id ?? ''
      changed = (page.stage || '') !== next
      if (changed) page.stage = next
    }
    if (changed) await request(pagesPath, { revision, pages: state.pages })
    const current = changed ? (await request(pagesPath)).data : state
    const catalog = buildStoryStatuses(current)
    const result = { project, origin, revision: current.revision }
    if (writing) result.changed = changed
    if (selected) {
      const confirmed = catalog.byId.get(selected.id)
      if (confirmed?.label !== selected.label) throw Error('Status não confirmado. Releia com wiki status listar.')
      result.status = { id: confirmed.id, label: confirmed.label }
    }
    if (id) {
      const record = current.pages.find(p => p.id === id && !p.archived && p.source === 'stories')
      if (!record || (record.stage || '') !== (page.stage || ''))
        throw Error('A Story mudou. Releia com wiki status listar.')
      const status = catalog.byId.get(record.stage || '')
      result.story = { id, title: record.title, url: origin + '/#p/' + id,
        status: { id: status.id, label: status.label } }
      const step = current.pages.find(p => p.id === record.parent && p.source === 'steps' && !p.archived)
      const journey = current.pages.find(p => p.id === step?.parent && p.source === 'journeys' && !p.archived)
      if (journey) {
        const query = new URLSearchParams({ jornada: journey.id, passo: step.id, story: id })
        result.storyMap = origin + '/#stories?' + query
        result.camadas = origin + '/#camadas?' + query
      }
    }
    if (action === 'listar') {
      const counts = new Map()
      for (const record of records) {
        const key = record.stage || ''
        counts.set(key, (counts.get(key) || 0) + 1)
      }
      result.statuses = catalog.options.map(({ id, label }) => ({ id, label, count: counts.get(id) || 0 }))
      result.unassigned = counts.get('') || 0
    }
    return result
  }
  return {
    async readAttachment(hash) {
      if (!/^[0-9a-f]{64}$/.test(hash)) throw Error('Hash de anexo inválido.')
      await session()
      return (await request('/api/blob/' + hash)).data
    },
    async objects(input) {
      await session()
      if (input.op === 'ler') {
        const {source,id,...rest}=input
        if (id && source) throw Error('Informe apenas id para ler um objeto.')
        input={...rest,id:await resolveStory(id || source)}
      }
      if (input.op === 'listar' && input.source?.startsWith('http://')) {
        const { url } = destination(input.source)
        if (url.hash || url.origin!==origin) throw Error('Use a origem desta sessão ou omita source.')
        input={...input,source:undefined}
      }
      return objects({ project, origin, request }, input)
    },
    instance: async () => (await request('/version', null, false)).data,
    skills: async (query = '') => (await request(helpPath + '?' + new URLSearchParams({ q: query }), null, false)).data,
    skill: async (name) => {
      if (!skillId.test(name)) throw Error('Skill inválida.')
      return (await request(helpPath + '/' + name, null, false)).data
    },
    async context(story, { includeStatus = false, at, knownAt } = {}) {
      const filters = new URLSearchParams()
      if (at !== undefined) filters.set('at', at)
      if (knownAt !== undefined) filters.set('knownAt', knownAt)
      const context = await onStory(story, filters.size ? '?' + filters : '')
      if (includeStatus && supportsStatus) {
        const current = await storyStatus('listar', story)
        if (context.revision !== current.revision)
          throw Error('A revisão mudou durante a consulta. Repita wiki context.')
        context.story.status = current.story.status
      }
      return context
    },
    async memory(story, filters = {}) {
      const query = new URLSearchParams(filters).toString()
      return onStory(story, '/memory' + (query ? '?' + query : ''))
    },
    saveMemory: (story, input) => onStory(story, '/memory', input),
    updateAcceptance,
    storyStatus,
    source: async (story, source, checkpoint) => {
      if (!storyId.test(source) || ['.', '..'].includes(source)) throw Error('Fonte inválida.')
      if (checkpoint === undefined || (source === checkpoint && checkpointId.test(source))) return onStory(story, '/sources/' + source)
      if (!checkpointId.test(checkpoint)) throw Error('Checkpoint inválido.')
      const saved = await onStory(story, '/sources/' + checkpoint)
      const entry = saved.checkpoint?.sources.find(({ id }) => id === source)
      const version = versionPath.exec(entry?.versionPath || '')?.[1]
      if (!entry || !version || version !== entry.snapshot) throw Error('Fonte indisponível neste checkpoint.')
      const { data } = await request(entry.versionPath)
      if (typeof data.text !== 'string') throw Error('O Lab não retornou o texto da versão guardada.')
      const { versionPath: _, ...evidence } = entry
      return { ...evidence, checkpoint, text: data.text }
    },
    save: (story, body) => onStory(story, '/checkpoints', body),
    review: (story, checkpoint) => {
      if (!checkpointId.test(checkpoint)) throw Error('Checkpoint inválido.')
      return onStory(story, '/checkpoints/' + checkpoint + '/review', {})
    },
  }
}
