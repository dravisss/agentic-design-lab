import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { state, check, read, join, slug } from './project.mjs'
export const kit = fileURLToPath(new URL('../../', import.meta.url))
export function summary({ id, dir }) {
  try {
    const d = state(dir)
    const baseline = d.library?.baseline
    const counts = new Map()
    for (const c of d.comments)
      if (!c.closed) counts.set(c.section, (counts.get(c.section) || 0) + 1)
    return {
      id,
      name: d.product.name,
      vision: d.product.vision,
      updated: d.history[0]?.date || d.inventory.date,
      revision: d.revision,
      latest: d.rounds.find((r) => !baseline?.retired?.includes(r.id)) || null,
      cover: baseline
        ? d.library.surfaces.find((x) => x.id === baseline.cover)?.images[0]
        : undefined,
      open: d.comments.filter((c) => !c.closed).length,
      activity: d.history[0]?.summary || 'Inventário inicial',
      sections: d.product.sections.length,
      sectionIndex: [
        ...d.product.sections.map(({ id, title }) => ({
          id,
          title,
          open: counts.get(id) || 0,
        })),
        ...(d.library?.screens || []).map((x) => ({
          id: x.id,
          title: d.library.labels?.[x.id] || x.title,
          screen: true,
          open: d.comments.filter(
            (n) =>
              !n.closed && n.target?.kind === 'screen' && n.target.id === x.id,
          ).length,
        })),
      ],
      available: true,
    }
  } catch {
    return {
      id,
      name: id,
      vision: '',
      updated: new Date(0).toISOString(),
      revision: 0,
      latest: null,
      open: 0,
      activity: 'Verifique a pasta local',
      sections: 0,
      sectionIndex: [],
      available: false,
    }
  }
}
export function library(dir) {
  const index = new Map()
  for (const root of [
    join(kit, 'skills'),
    ...(dir ? [join(dir, 'skills-local')] : []),
  ]) {
    if (!fs.existsSync(root)) continue
    for (const name of fs.readdirSync(root)) {
      const file = join(root, name, 'SKILL.md')
      if (!/^[a-z0-9-]+$/.test(name) || !fs.existsSync(file)) continue
      index.set(name, file)
    }
  }
  return index
}
export function guide(entry) {
  const dir = entry?.dir,
    skills = library(dir)
  return {
    project: entry || null,
    kit,
    method: read(skills.get('agentic-design-lab')),
    workflow: read(join(kit, 'docs/workflow.md')),
    protocol: join(kit, 'docs/protocol.md'),
    skills: Object.fromEntries(skills),
  }
}
export function connect(action, target, override) {
  const map = {
    codex: '.codex/skills',
    claude: '.claude/skills',
    hermes: '.hermes/skills',
    antigravity: '.gemini/antigravity/skills',
    gemini: '.gemini/skills',
  }
  check(
    ['link', 'unlink', 'status'].includes(action) && Object.hasOwn(map, target),
    'Use adl skills link|status|unlink codex|claude|hermes|antigravity|gemini [--dest pasta]',
  )
  const dir = override
    ? path.resolve(override)
    : join(os.homedir(), map[target])
  if (action === 'link') fs.mkdirSync(dir, { recursive: true })
  const result = {}
  for (const [name, file] of library()) {
    const src = path.dirname(file),
      dest = join(dir, name)
    const stat = fs.lstatSync(dest, { throwIfNoEntry: false })
    const owned =
      stat?.isSymbolicLink() && path.resolve(dir, fs.readlinkSync(dest)) === src
    if (action === 'link' && !stat) {
      fs.symlinkSync(src, dest, 'dir')
      result[name] = 'linked'
    } else if (action === 'unlink' && owned) {
      fs.unlinkSync(dest)
      result[name] = 'removed'
    } else result[name] = owned ? 'linked' : stat ? 'preserved' : 'absent'
  }
  return { dir, result }
}
