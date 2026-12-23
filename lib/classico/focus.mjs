import fs from 'node:fs'
import { join, write, json, check, now } from './project.mjs'
import { linked, screenOf, visibleRounds } from './lens.mjs'
export function readFocus(dir) {
  const file = join(dir, '.focus.json')
  return fs.existsSync(file) ? json(file) : null
}
export function saveFocus(dir, d, raw) {
  check(
    typeof raw === 'string' && raw.length < 1800 && raw.startsWith('?'),
    'Foco inválido',
  )
  const q = new URLSearchParams(raw),
    safe = new URLSearchParams()
  for (const key of [
    'screen',
    'section',
    'round',
    'compare',
    'shot',
    'state',
    'tab',
    'theme',
    'themeB',
    'lock',
    'mobile',
    'investigation',
    'item',
    'kind',
    'archive',
    'study',
    'comment',
    'studies',
    'split',
  ])
    if (q.has(key)) safe.set(key, q.get(key).slice(0, 160))
  const find = (k) => d.rounds.find((r) => r.id === safe.get(k)),
    r = find('round')
  if (safe.has('round')) check(r, 'Versão inexistente')
  if (safe.has('compare'))
    check(r && find('compare')?.section === r.section, 'Comparação inválida')
  if (safe.has('screen'))
    check(
      d.library?.screens?.some((x) => x.id === safe.get('screen')),
      'Tela inexistente',
    )
  if (safe.has('section'))
    check(
      d.product.sections.some((x) => x.id === safe.get('section')),
      'Seção inexistente',
    )
  check(safe.size, 'Indique o recorte')
  const v = { query: '?' + safe.toString(), at: now() }
  write(join(dir, '.focus.json'), v)
  return v
}
export function focusContext(dir, d, entry) {
  const focus = readFocus(dir),
    q = new URLSearchParams(focus?.query || ''),
    lib = d.library || {}
  const find = (id) => d.rounds.find((x) => x.id === id)
  const a = find(q.get('round') || q.get('split')),
    b = find(q.get('compare'))
  const note = d.investigations?.find((x) => x.id === q.get('investigation'))
  const surface = lib.surfaces?.find(
    (x) => x.id === (q.get('state') || q.get('item')),
  )
  const screen = lib.screens?.find(
    (x) =>
      x.id ===
      (q.get('screen') ||
        surface?.screen ||
        (q.get('kind') === 'screen' && q.get('item')) ||
        (a && screenOf(d, a))),
  )
  const areas = screen ? linked(d, screen.id) : []
  const area =
    d.product.sections.find(
      (s) => s.id === (a?.section || q.get('section') || note?.section),
    ) ||
    areas.find(
      (s) =>
        (!s.role || s.role === 'area') &&
        (!s.primary || s.primary === screen?.id),
    ) ||
    areas[0] ||
    d.product.sections.find((s) => s.studies?.includes(q.get('study')))
  const sections = new Set([...areas, area].filter(Boolean).map((s) => s.id))
  const ids = new Set(
    d.product.sections
      .filter((s) => sections.has(s.id))
      .flatMap((s) => s.studies || []),
  )
  const shots =
    lib.surfaces?.filter((x) => screen && x.screen === screen.id) || []
  const seen = new Set()
  const comments = d.comments.filter(
    (c) =>
      !c.closed &&
      (sections.has(c.section) ||
        c.id === q.get('comment') ||
        (c.target?.id === screen?.id && screen) ||
        shots.some((x) => x.id === c.target?.id) ||
        ids.has(c.target?.id) ||
        c.target?.id === q.get('study') ||
        c.target?.id === q.get('item') ||
        screen?.components?.includes(c.target?.id)),
  )
  const rows = visibleRounds(d).filter(
    (r) => sections.has(r.section) || (screen && screenOf(d, r) === screen.id),
  )
  const describe = (r) => r && { ...r, source: 'rounds/' + r.id + '/src' }
  return {
    workspace: entry,
    skills: [
      'adl-retomar',
      ...(comments.length ? ['adl-revisao'] : []),
      'adl-prototipo',
      'adl-memoria',
    ],
    revision: d.revision,
    vision: d.product.vision,
    focus,
    view: Object.fromEntries(q),
    section: area,
    screen,
    related: areas.map((s) => s.id),
    states: shots.map(({ id, title, evidence, images }) => ({
      id,
      title,
      evidence,
      images,
    })),
    current: describe(a),
    compare: describe(q.has('lock') ? a : b),
    decisions: Object.entries(d.choices).filter(([, id]) =>
      rows.some((x) => x.id === id),
    ),
    fragments: (d.comments || []).filter(
      (c) =>
        (c.keep || c.intent) &&
        (sections.has(c.section) ||
          shots.some((x) => x.id === c.target?.id) ||
          ids.has(c.target?.id) ||
          comments.includes(c)),
    ),
    comments,
    studies: (lib.studies || [])
      .filter((x) => ids.has(x.id) || x.id === q.get('study'))
      .map(({ id, title, group, url }) => ({ id, title, group, url })),
    investigations: (d.investigations || [])
      .filter(
        (x) =>
          (x === note || sections.has(x.section)) &&
          !seen.has(x.id) &&
          seen.add(x.id),
      )
      .map(({ id, question, next, limits }) => ({
        id,
        question,
        next,
        limits,
      })),
    rounds: rows.map(({ id, section, title, study, screen, part, from }) => ({
      id,
      section,
      title,
      study,
      screen,
      part,
      from,
    })),
  }
}
