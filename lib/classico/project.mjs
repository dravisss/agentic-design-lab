import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
export const join = path.join,
  read = (f) => fs.readFileSync(f, 'utf8'),
  json = (f) => JSON.parse(read(f)),
  now = () => new Date().toISOString(),
  uid = () => randomUUID()
export function check(v, msg) {
  if (!v) throw Error(msg)
}
export const plain = (x) => x && typeof x === 'object' && !Array.isArray(x)
export function str(s, what = 'texto', max = 10000) {
  check(
    typeof s === 'string' && s.trim() && s.length <= max,
    'Valor inválido para ' + what,
  )
  return s.trim()
}
export function slug(s) {
  check(
    typeof s === 'string' &&
      /^[a-z0-9][a-z0-9-]{0,62}$/.test(s) &&
      !['constructor', 'prototype'].includes(s),
    'ID inválido. Use letras minúsculas, números e hífen.',
  )
  return s
}
export function write(f, value) {
  fs.mkdirSync(path.dirname(f), { recursive: true })
  const t = f + '.' + uid() + '.tmp'
  fs.writeFileSync(
    t,
    typeof value === 'string' || Buffer.isBuffer(value)
      ? value
      : JSON.stringify(value, null, 2) + '\n',
    { flag: 'wx' },
  )
  fs.renameSync(t, f)
}
export function files(root, limited = true) {
  const list = []
  let total = 0
  function visit(dir) {
    for (let e of fs.readdirSync(join(root, dir), { withFileTypes: true })) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue
      const rel = path.posix.join(dir, e.name)
      check(
        !e.isSymbolicLink(),
        'Link simbólico ignorado por segurança. Remova do pacote de trabalho: ' +
          rel,
      )
      if (e.isDirectory()) {
        visit(rel)
        continue
      }
      if (!e.isFile()) continue
      if (limited) {
        check(
          /\.(?:tsx?|jsx?|css|json|html|md|webp|jpe?g|png|svg|woff2?)$/i.test(
            e.name,
          ) &&
            !/(?:credential|secret|password|token-key|service.account)/i.test(
              e.name,
            ),
          'Arquivo fora do formato da rodada: ' + rel,
        )
        total += fs.statSync(join(root, rel)).size
        check(
          total < 12e6 && list.length < 350,
          'Use uma fatia menor do frontend.',
        )
      }
      list.push(rel)
    }
  }
  visit('')
  return list
}
export function inventory(root, skip) {
  const result = {
    date: now(),
    manifests: [],
    guides: [],
    screens: [],
    design: [],
    docs: [],
    limited: false,
  }
  let count = 0
  function scan(dir, depth) {
    if (depth > 6 || count > 5000) {
      result.limited = true
      return
    }
    if (
      dir &&
      fs.existsSync(join(root, dir, 'state.json')) &&
      fs.existsSync(join(root, dir, 'adl.mjs'))
    )
      return
    let entries
    try {
      entries = fs.readdirSync(join(root, dir), { withFileTypes: true })
    } catch (err) {
      if (!dir) throw err
      result.limited = true
      return
    }
    for (const e of entries.filter((e) => e.isFile())) {
      const n = e.name,
        rel = path.posix.join(dir, n)
      if (
        n.startsWith('.') ||
        /secret|env\b|credential|private|password|keyfile|customer|backup/i.test(
          n,
        )
      )
        continue
      let group =
        /^(?:AGENTS|CLAUDE|GEMINI|CONTRIBUTING|README)(?:\.[\w-]+)?\.md$/i.test(
          n,
        )
          ? 'guides'
          : /^(?:package.json|Cargo.toml|go.mod|pyproject.toml|composer.json|pom.xml|Gemfile|pubspec.yaml|requirements.txt|build.gradle)$/.test(
                n,
              )
            ? 'manifests'
            : /(?:theme|design.system|brand|tokens|tailwind|globals?\.css|style\.css|palette|typography|colors)/i.test(
                  n,
                )
              ? 'design'
              : /\.html?$/i.test(n) ||
                  (/(?:^|\/)(?:pages|views|screens|routes|templates)\//i.test(
                    rel,
                  ) &&
                    /\.(?:tsx?|jsx?|vue|svelte|html|php|erb)$/.test(n)) ||
                  /^(?:page|layout|app|index|routes)\.(?:tsx?|jsx?|vue|svelte|html|php)$/i.test(
                    n,
                  )
                ? 'screens'
                : /\.(md|mdx|rst|adoc)$/i.test(n)
                  ? 'docs'
                  : null
      if (group) {
        if (result[group].length < 80) result[group].push(rel)
        else result.limited = true
      }
    }
    for (const e of entries.filter((e) => e.isDirectory())) {
      if (++count > 5000) {
        result.limited = true
        break
      }
      if (
        e.name.startsWith('.') ||
        /^(node_modules|dist|build|target|qa|trabalho|envs?|vendor|coverage|logs?|private|secrets?|out|cache|__pycache__|uploads|credentials|backups?)$/i.test(
          e.name,
        ) ||
        join(root, dir, e.name) === skip
      )
        continue
      scan(path.posix.join(dir, e.name), depth + 1)
    }
  }
  scan('', 0)
  return result
}
export function initial(name, inv) {
  return {
    format: 1,
    id: uid(),
    revision: 0,
    product: {
      name,
      vision: '',
      problem: '',
      scope: '',
      brand: '',
      shell: '',
      data: '',
      questions: [],
      principles: [],
      references: [],
      tokens: {},
      sections: [],
    },
    inventory: inv,
    rounds: [],
    comments: [],
    choices: {},
    history: [],
  }
}
export function patch(d, p) {
  check(plain(p) && Object.keys(p).length, 'Envie uma alteração em JSON.')
  const product = d.product
  for (const [k, v] of Object.entries(p)) {
    if (
      ['name', 'vision', 'problem', 'scope', 'brand', 'shell', 'data'].includes(
        k,
      )
    )
      product[k] = str(v, k)
    else if (['questions', 'principles'].includes(k) && Array.isArray(v))
      product[k] = v.map((x) => str(x, k))
    else if (k === 'references' && Array.isArray(v))
      product.references = v.map((r) => ({
        path: str(r.path),
        note: str(r.note),
      }))
    else if (k === 'tokens' && plain(v)) {
      for (const [name, val] of Object.entries(v)) {
        check(
          /^[a-z][a-z0-9-]*$/i.test(name) &&
            !['constructor', 'prototype'].includes(name) &&
            ['string', 'number'].includes(typeof val),
          'Use tokens planos.',
        )
        str(String(val), 'token', 180)
      }
      product.tokens = { ...product.tokens, ...v }
    } else if (k === 'sections' && Array.isArray(v)) {
      for (let s of v) {
        check(
          plain(s) &&
            Object.keys(s).every((k) =>
              [
                'id',
                'title',
                'task',
                'screens',
                'studies',
                'gallery',
                'role',
                'primary',
                'order',
              ].includes(k),
            ),
          'Seção inválida',
        )
        const section = {
          id: slug(s.id),
          title: str(s.title),
          task: str(s.task),
        }
        const i = product.sections.findIndex((x) => x.id === s.id)
        if (s.primary !== undefined) {
          check(
            !s.primary ||
              (s.screens || product.sections[i]?.screens)?.includes(s.primary),
            'Tela principal inválida',
          )
          section.primary = s.primary
        }
        if (s.order !== undefined) {
          check(Number.isSafeInteger(s.order), 'Ordem inválida')
          section.order = s.order
        }
        if (s.role !== undefined) {
          check(
            ['area', 'journey', 'study', 'design'].includes(s.role),
            'Tipo inválido',
          )
          section.role = s.role
        }
        if (s.gallery !== undefined) {
          check(
            ['', 'component', 'token', 'brand', 'pattern', 'screen'].includes(
              s.gallery,
            ),
            'Galeria inválida',
          )
          section.gallery = s.gallery
        }
        for (const group of ['screens', 'studies']) {
          if (s[group] === undefined) continue
          check(
            Array.isArray(s[group]) &&
              s[group].every((id) =>
                d.library?.[group]?.some((row) => row.id === id),
              ),
            'Vínculo inexistente em ' + group,
          )
          section[group] = [...new Set(s[group])]
        }
        if (i === -1) product.sections.push(section)
        else product.sections[i] = { ...product.sections[i], ...section }
      }
    } else throw Error('Campo de produto desconhecido ou inválido: ' + k)
  }
}
export function documents(d) {
  const p = d.product,
    bullets = (a) => a.map((s) => '- ' + s).join('\n') || 'Em aberto'
  const docs = {
    'product-overview.md': [
      '# ' + p.name,
      p.vision,
      p.problem,
      p.scope,
      '## Princípios',
      bullets(p.principles),
      '## Perguntas',
      bullets(p.questions),
    ]
      .filter(Boolean)
      .join('\n\n'),
    'product-roadmap.md': bullets(
      p.sections.map((s) => s.title + ' — ' + s.task),
    ),
    'research.md': bullets(p.references.map((r) => r.path + ' — ' + r.note)),
    'design-system/tokens.json': p.tokens,
    'design-system/brand.md': p.brand || 'Em aberto',
    'shell/spec.md': p.shell || 'Em aberto',
    'data-shape/data-shape.md': p.data || 'Em aberto',
  }
  for (const s of p.sections)
    docs['sections/' + s.id + '/spec.md'] = [
      '# ' + s.title,
      s.task,
      ...(s.gallery ? ['Biblioteca · ' + s.gallery] : []),
      ...(s.screens?.length
        ? ['## Telas de referência', bullets(s.screens)]
        : []),
      ...(s.studies?.length
        ? ['## Estudos de origem', bullets(s.studies)]
        : []),
      Object.entries(d.choices)
        .filter(
          ([k, id]) =>
            k === s.id || d.rounds?.find((r) => r.id === id)?.section === s.id,
        )
        .map(([k, id]) => 'Escolha registrada · ' + id + ' (' + k + ')')
        .join('\n') || 'Em exploração',
    ].join('\n\n')
  return docs
}
export function project(dir, d) {
  for (const [p, v] of Object.entries(documents(d)))
    write(join(dir, 'product', p), v)
}
export function state(dir) {
  const d = json(join(dir, 'state.json'))
  check(d.format === 1, 'Formato incompatível.')
  return d
}
export function update(dir, type, summary, fn) {
  const lock = join(dir, '.writing')
  try {
    fs.mkdirSync(lock)
  } catch {
    throw Error('Gravação em andamento. Tente novamente.')
  }
  try {
    const d = state(dir),
      extra = fn(d) || {}
    d.revision++
    d.history.unshift({
      id: uid(),
      revision: d.revision,
      type,
      summary: str(summary),
      date: now(),
      ...extra,
    })
    if (type === 'product') project(dir, d)
    else if (type === 'choose' || type === 'release') {
      project(dir, d)
    }
    write(join(dir, 'state.json'), d)
    return d
  } finally {
    fs.rmdirSync(lock)
  }
}
