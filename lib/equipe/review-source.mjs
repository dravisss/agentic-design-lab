import { createHash } from 'node:crypto'
import { wikiClient } from '../wiki/wiki-client.mjs'

export const limits = {
  accept: 4000,
  rule: 4000,
  analysis: 4000,
  document: 100000,
  link: 1000,
  html: 1001000,
}
const digest = (s) => createHash('sha256').update(s).digest('hex')
const deny = (message, status = 400) => {
  throw Object.assign(Error(message), { status })
}

export function validateProposal({ field, text, targetId }, target, granted) {
  if (!target || !Object.hasOwn(limits, field))
    deny('Escolha o objeto e o tipo da sugestão.')
  if (typeof text !== 'string' || !text.trim() || text.length > limits[field])
    deny(
      'Proposta vazia ou acima do limite de ' + limits[field] + ' caracteres.',
    )
  if (
    ['rule', 'accept'].includes(field) &&
    targetId !== granted[0].id &&
    target.source !== 'stories'
  )
    deny('Apenas Stories têm regra e aceite.')
  if (
    ['document', 'html'].includes(field) &&
    (targetId === granted[0].id ||
      target.source ||
      target.kind === 'Checkpoint')
  )
    deny('Escolha uma página de documento disponível para edição.')
  if (!['link', 'html'].includes(field)) return
  let value
  try {
    value = JSON.parse(text)
  } catch {
    deny('Formato inválido da proposta.')
  }
  if (field === 'link') {
    const dest = granted.find((t) => t.id === value?.target)
    if (!dest || dest.id === targetId || dest.source === 'releases')
      deny('O vínculo deve apontar para outro objeto autorizado.', 403)
    if (
      typeof value.name !== 'string' ||
      !value.name.trim() ||
      value.name.length > 100 ||
      value.name.trim() === 'Story do primeiro ensaio'
    )
      deny('Nome do vínculo inválido.')
    return {
      op: 'ligar',
      id: targetId,
      target: dest.id,
      name: value.name.trim(),
    }
  }
  if (
    typeof value?.title !== 'string' ||
    !value.title.trim() ||
    value.title.length > 360 ||
    typeof value.html !== 'string' ||
    !value.html.trim() ||
    Buffer.byteLength(value.html) > 500000
  )
    deny('Confira título e HTML de até 500 KB.')
  return {
    op: 'html',
    id: targetId,
    title: value.title.trim(),
    html: value.html,
  }
}

export async function applyReview({
  origin,
  project,
  revision,
  review,
  target,
  granted,
}) {
  const { targetId: id, field, resolution: text } = review
  const action = validateProposal(
    { field, targetId: id, text },
    target,
    granted,
  )
  const client = wikiClient(origin)
  const object = await client.objects({ op: 'ler', id })
  if (
    object.project !== project ||
    object.revision !== revision ||
    object.object.archived
  )
    deny('Reabra o recorte da equipe.', 409)
  const key = digest(review.id)
  try {
    // The document editor has its own content version, independent of the tree revision.
    if (field === 'document') {
      if (object.object.markdown !== target.markdown)
        deny('O conteúdo mudou. Reabra a página.', 409)
      return await client.objects({
        op: 'escrever',
        project,
        revision,
        id,
        version: object.object.version,
        mode: 'replace',
        markdown: text,
      })
    }
    if (field === 'html') action.block = 'equipe-' + key
    const receipt = [
      review.actor.name,
      review.id,
      review.reviewer.name,
      review.reviewedAt,
    ].join(' · ')
    return await client.objects({
      op: 'aplicar',
      project,
      revision,
      actions: [
        action || { op: 'editar', id, data: { [field]: text } },
        {
          op: 'propriedade',
          id,
          field: 'equipe-' + key,
          name: 'Contribuição aprovada',
          value: receipt,
        },
      ],
    })
  } catch {
    deny('Gravação não confirmada. Reabra a sala e confira a revisão.', 409)
  }
}
