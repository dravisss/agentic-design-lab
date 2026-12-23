import { resolve as absolute } from 'node:path'
import { candidates, originFor, readManager, registeredProjects } from '../manager/manager-registry.mjs'
import { storyLink, wikiClient } from './wiki-client.mjs'
import wikiHelp from '../../app/metanoia/wiki-help.cjs'

export const intents = {
  resume: 'adl-retomar',
  accept: 'adl-stories',
  checkpoint: 'adl-memoria',
  review: 'adl-revisao',
  manage: 'agentic-design-lab',
}

export function method(intent) {
  if (!Object.hasOwn(intents, intent)) throw Error('Intenção desconhecida.')
  return { intent, skill: intents[intent], tool: 'adl_read_skill' }
}

// Same catalog as the service, available before a project is active.
export function localHelp(question = '', skill) {
  if (skill !== undefined && !/^(adl-[a-z-]+|agentic-design-lab)$/.test(skill))
    throw Error('Skill inválida.')
  const url = new URL('http://localhost/api/lab/wiki/skills' + (skill ? '/' + skill : ''))
  url.searchParams.set('q', /^https?:\/\/\S+$/.test(question.trim()) ? 'adl-retomar' : question)
  let result
  wikiHelp(url, {
    setHeader() {},
    writeHead() {
      return this
    },
    end(json) {
      result = JSON.parse(json)
    },
  })
  if (!result || result.error) throw Error('Skill indisponível.')
  return result
}

export function resolveTarget({ story, folder, project }) {
  const config = readManager()
  const link = story && !/^[a-zA-Z0-9_.-]{1,160}$/.test(story) ? storyLink(story) : null
  const id = link?.id ?? story
  if (id === '.' || id === '..') throw Error('Story inválida.')
  const list = registeredProjects()
  const linked =
    link &&
    list.find(
      ({ id }) =>
        link.origin === originFor(config, id) || link.origin === originFor(config, id, true),
    )
  if (link && !linked) throw Error('Informe o link estável de uma Story registrada no Manager.')
  if (project && linked && linked.id !== project) throw Error('O link pertence a outro projeto.')
  const selected = linked?.id ?? project
  if (!folder && !selected) throw Error('Informe o link estável da Story ou uma pasta vinculada.')
  const matches = folder ? candidates(absolute(folder)) : list
  if (matches.length > 1 && !selected)
    throw Error(
      'Pasta ambígua. Confirme o projeto com a pessoa e repita com project entre ' +
        matches.map((p) => p.id).join(', '),
    )
  const target = selected ? matches.find((p) => p.id === selected) : matches[0]
  if (!target || !originFor(config, target.id))
    throw Error('Pasta, link ou projeto sem vínculo correspondente. Confira adl manager status.')
  return { project: target.id, origin: link?.origin ?? originFor(config, target.id), story: id }
}

export function personalClient({
  resolve = resolveTarget,
  connect = wikiClient,
  readOnly = false,
} = {}) {
  let active, connection
  const bind = (args) => {
    const intent = args.intent ?? 'resume'
    const methodInfo = method(intent)
    if (readOnly && intent !== 'resume') throw Error('Sessão somente de leitura.')
    const target = resolve(args)
    if (!target.story && !['resume', 'manage'].includes(intent))
      throw Error('Informe a Story desta tarefa.')
    connection = connect(target.origin)
    active = { ...target, method: methodInfo, readOnly: intent === 'resume' }
    return active
  }
  function target(story, intent) {
    if (story?.startsWith('http://')) {
      const next = resolve({ story })
      if (!active || active.origin !== next.origin || active.story !== next.story) {
        if (intent) throw Error('Escolha esta Story e a intenção em adl_discover antes de alterar.')
        bind({ story })
      }
    }
    if (!active) throw Error('Use adl_discover com link ou pasta antes de continuar.')
    if (story && story !== active.story && !story.startsWith('http://') && active.story)
      throw Error('Abra a nova Story com adl_discover.')
    if (intent && active.method.intent !== intent)
      throw Error(
        'Somente leitura para esta operação. Use adl_discover com a intenção expressa pela pessoa.',
      )
    return {
      client: connection,
      id: story?.startsWith('http://') ? active.story : story,
    }
  }
  async function call(action, story, intent, ...args) {
    const { client, id } = target(story, intent)
    return client[action](id, ...args)
  }
  return {
    discover(args) {
      active = undefined
      return bind(args)
    },
    skills: (question) => localHelp(question),
    skill: (name) => localHelp('', name),
    async context(story, opts) {
      const { client, id } = target(story)
      const snapshot = active
      const context = await client.context(id, opts)
      return { ...context, connection: snapshot }
    },
    source: (story, ...args) => call('source', story, null, ...args),
    updateAcceptance: (story, ...args) => call('updateAcceptance', story, 'accept', ...args),
    save: (story, body) => call('save', story, 'checkpoint', body),
    review: (story, id) => call('review', story, 'review', id),
    objects: (input) =>
      target(null, ['listar', 'ler'].includes(input.op) ? null : 'manage').client.objects(input),
    storyStatus(action, story, ...args) {
      const { client, id } = target(story, action === 'listar' ? null : 'manage')
      return client.storyStatus(action, id, ...args)
    },
  }
}

export function scopedId(client, input) {
  if (
    input === client.story ||
    input === client.origin + '/#p/' + client.story ||
    input === client.origin + '/#story/' + client.story
  )
    return client.story
  throw Error('Story fora do escopo desta sessão.')
}
