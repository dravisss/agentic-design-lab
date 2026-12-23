// A historical conclusion may quote any of its sources. Hide the entire group
// when a source or the decision page falls outside this MCP session's scope.
export function scopedMemory(memory, acceptsSource) {
  if (!memory) return undefined
  const proposals = memory.proposals.filter(p => acceptsSource(p.topic.id) &&
    p.observations.every(o => acceptsSource(o.source.id)))
  const ids = new Set(proposals.map(p => p.id))
  const permitted = row => ids.has(row.proposalId)
  return {
    ...memory,
    canDecide: false,
    proposals,
    history: memory.history.filter(permitted),
    current: memory.current && permitted(memory.current) ? memory.current : null,
    impacts: memory.impacts.filter(p => acceptsSource(p.id)),
    pending: memory.pending.filter(permitted),
  }
}
