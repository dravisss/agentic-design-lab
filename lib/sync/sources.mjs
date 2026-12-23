// Read only explicit, server-controlled grants through the same client as "objetos ler".
// Never follow a relation to expand access. HTML is returned as data, not executable markup.
import { createHash } from 'node:crypto'
import { wikiClient } from '../wiki/wiki-client.mjs'

const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const idPattern = /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,159}$/
const maxBytes = 4 * 1024 * 1024

export async function authorizedSources(
  { origin, project, story, sourceIds = [] },
  client = wikiClient(origin),
) {
  const sources = [],
    links = [],
    attachments = []
  const granted = new Map([[story.id, story]])
  let remaining = maxBytes
  for (const id of new Set(sourceIds)) {
    if (!idPattern.test(id)) throw Error('ID de fonte inválido.')
    if (id === story.id) continue
    const { project: actual, object } = await client.objects({ op: 'ler', id })
    if (actual !== project || object.id !== id)
      throw Error('A fonte não pertence ao projeto da equipe.')
    if (object.archived) continue
    const item = {
      id,
      title: object.title,
      source: object.source || null,
      kind: object.kind || 'Documento',
      markdown: object.markdown || '',
      version: object.version,
    }
    if (object.source === 'stories')
      Object.assign(item, { rule: object.rule, accept: object.accept })
    if (object.summary) item.summary = object.summary
    remaining -= Buffer.byteLength(JSON.stringify(item))
    if (remaining < 0) throw Error('Fontes acima de 4 MiB. Selecione um recorte menor.')
    sources.push(item)
    granted.set(id, object)
  }
  for (const [from, object] of granted) {
    function link(to, name) {
      if (
        to &&
        granted.has(to) &&
        !links.some((l) => l.from === from && l.to === to && l.name === name)
      )
        links.push({ from, to, name })
    }
    link(object.parent, 'Pertence a')
    for (const prop of object.properties9 || []) {
      if (prop.type === 'relation') link(prop.target, prop.name || 'Relacionada')
    }
    for (const block of object.blocks || []) {
      link(block.target, block.title || 'Referência')
      if (from === story.id || !['html', 'file', 'image', 'audio', 'video'].includes(block.type))
        continue
      const hash = /^\/api\/blob\/([a-f0-9]{64})$/.exec(block.url)?.[1]
      const meta = {
        source: from,
        id: block.id,
        name: block.filename || block.title || 'Anexo',
        version: hash || null,
      }
      if (!hash || !remaining) {
        attachments.push({ ...meta, available: false })
        continue
      }
      const bytes = await client.readAttachment(hash).catch(() => null)
      if (!bytes || bytes.length > remaining || digest(bytes) !== hash) {
        attachments.push({ ...meta, available: false })
        continue
      }
      remaining -= bytes.length
      attachments.push({ ...meta, available: true, base64: bytes.toString('base64') })
    }
  }
  // Version the authorized projection only. Never send docId, hidden references
  // or the database revision. A transient download failure is not an edit.
  for (const source of sources) {
    const edges = links.filter((x) => x.from === source.id || x.to === source.id)
    const files = attachments
      .filter((x) => x.source === source.id)
      .map(({ id, name, version }) => ({ id, name, version }))
    source.version = digest(JSON.stringify({ source, edges, files }))
  }
  return { sources, links, attachments }
}
