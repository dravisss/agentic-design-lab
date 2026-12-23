// Shared by the local server and React. A journey links screens without owning them.
export function screenOf(d, r) {
  const s = d.product.sections.find((x) => x.id === r.section)
  return (
    r.screen ||
    s?.primary ||
    (s?.screens?.length === 1 && (!s.role || s.role === 'area')
      ? s.screens[0]
      : '')
  )
}
export function slotOf(d, r) {
  const screen = screenOf(d, r)
  const study = d.library?.studies?.find((x) => x.id === r.study)
  const part = r.part || (!screen && study?.group) || ''
  return (screen ? 'screen:' + screen : r.section) + (part ? '::' + part : '')
}
export function visibleRounds(d) {
  const hidden = new Set(d.library?.baseline?.retired || [])
  return d.rounds.filter((r) => !hidden.has(r.id))
}
export function linked(d, id) {
  return d.product.sections.filter((s) => s.screens?.includes(id))
}
export function selection(d, r) {
  return Object.values(d.choices).includes(r.id)
}
