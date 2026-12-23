import { scopedMemory } from '../mcp/wiki-memory.mjs'

// Only approved decisions and their granted evidence cross the team boundary.
// Never infer a current decision from the visible subset or disclose a snapshot body.
export function teamMemory(input, sources) {
  const allowed = new Set(sources.map((x) => x.id))
  const authorized = scopedMemory(input, (id) => allowed.has(id))
  const accepted = new Set(
    authorized.proposals
      .filter((p) => p.status === 'accepted' && p.observations.length > 0)
      .map((p) => p.id),
  )
  const history = authorized.history
    .filter((h) => h.action === 'accepted' && accepted.has(h.proposalId))
    .map(
      ({
        id,
        proposalId,
        action,
        decision,
        reason,
        next,
        validFrom,
        recordedAt,
      }) => ({
        id,
        proposalId,
        action,
        decision,
        reason,
        next,
        validFrom,
        recordedAt,
      }),
    )
  const current = history.find((h) => h.id === authorized.current?.id) ?? null
  const reference = ({ id, title, version }) => ({ id, title, version })
  const proposals = authorized.proposals
    .filter((p) => accepted.has(p.id))
    .map((p) => ({
      id: p.id,
      topic: reference(p.topic),
      observations: p.observations.map(({ id, at, observed, source }) => ({
        id,
        at,
        observed,
        source: reference(source),
      })),
    }))
  return { current, history, proposals }
}
