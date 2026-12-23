import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

const hash = (text) => createHash('sha256').update(text).digest('hex')
const id = (kind, key) =>
  kind +
  '-' +
  key
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(-32) +
  '-' +
  hash(key).slice(0, 10)
const uniq = (xs) => [...new Set(xs)]
const title = (s) =>
  s
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (s) => s.toUpperCase())
const skip =
  /^(?:node_modules|dist|build|coverage|out|vendor|captures|rounds|functions(?:-js|-python)?|envs|credentials|secrets)$/i
const sensitive =
  /(?:service[-_.]?account|credentials?|secrets?|private[-_.]?key|password|\.min\.)/i
const exploratory =
  /(?:^|\/)(?:documentation|docs|prototipos|prototypes|experiments|explorations|work|laboratorios|lab-[^/]+|__tests__|tests|stories)(?:\/|$)|\.(?:stories|test|spec)\./i
const statesFor = (source) =>
  [
    ['loading', /\b(?:isLoading|loading|Suspense|isPending)\b/i],
    ['error', /\b(?:isError|errorMessage|error|onError)\b/],
    [
      'empty',
      /(?:\bisEmpty\b|emptyState|length\s*===?\s*0|nenhum|nenhuma|sem resultados)/i,
    ],
    ['disabled', /\bdisabled\b/],
    ['focus', /(?:focus-visible|focus:|onFocus)/],
    ['hover', /(?:hover:|onMouseEnter|:hover)/],
    ['responsive', /(?:\b(?:sm|md|lg|xl):|@media|useMediaQuery)/],
    ['dialog', /\b(?:Dialog|Modal|Sheet)\b/],
  ]
    .filter(([, re]) => re.test(source))
    .map(([name]) => name)

/** Read-only discovery. Source evidence does not establish runtime coverage. */
export function inventory(root, previous = null) {
  root = fs.realpathSync(root)
  if (!fs.statSync(root).isDirectory())
    throw Error('A raiz deve ser um diretório.')
  const sources = new Map(),
    excluded = [],
    experiments = [],
    files = [],
    audit = []
  let bytes = 0
  function visit(dir = '', depth = 0) {
    if (depth > 20) {
      excluded.push({ path: dir, reason: 'depth-limit' })
      return
    }
    for (const e of fs
      .readdirSync(path.join(root, dir), { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name))) {
      const rel = path.posix.join(dir, e.name)
      if (e.name.startsWith('.') || sensitive.test(rel)) continue
      if (e.isSymbolicLink()) {
        excluded.push({ path: rel, reason: 'symlink' })
        continue
      }
      if (e.isDirectory()) {
        if (!skip.test(e.name)) visit(rel, depth + 1)
        continue
      }
      if (
        !e.isFile() ||
        !/\.(?:[cm]?[jt]sx?|mdx|css|scss|sass|less|html)$/i.test(e.name)
      )
        continue
      if (/(?:^|\/)(?:dev-login|dev-tools|sandbox)(?:\/|$)/i.test(rel)) {
        excluded.push({ path: rel, reason: 'development-only' })
        continue
      }
      if (exploratory.test(rel)) {
        if (/\.(?:html|tsx|jsx|mdx)$/.test(rel))
          experiments.push({
            id: id('experiment', rel),
            title: title(path.basename(rel, path.extname(rel))),
            path: rel,
            evidence: 'static',
            kind: 'experiment',
          })
        continue
      }
      const stat = fs.statSync(path.join(root, rel))
      if (
        files.length >= 10000 ||
        stat.size > 2_000_000 ||
        bytes + stat.size > 40_000_000
      ) {
        excluded.push({ path: rel, reason: 'size-limit' })
        continue
      }
      const source = fs.readFileSync(path.join(root, rel), 'utf8')
      bytes += stat.size
      sources.set(rel, source)
      files.push({ path: rel, hash: hash(source) })
    }
  }
  visit()
  const allPaths = new Set(sources.keys())
  const resolveBase = (base) =>
    [
      base,
      ...[
        '.tsx',
        '.ts',
        '.jsx',
        '.js',
        '.mjs',
        '.css',
        '.scss',
        '/index.tsx',
        '/index.ts',
        '/index.jsx',
        '/index.js',
      ].map((ext) => base + ext),
    ].find((p) => allPaths.has(p)) || null
  function resolve(from, spec) {
    if (spec.startsWith('.'))
      return resolveBase(
        path.posix.normalize(path.posix.join(path.posix.dirname(from), spec)),
      )
    if (spec.startsWith('@/') || spec.startsWith('~/'))
      return resolveBase(spec.slice(2)) || resolveBase('src/' + spec.slice(2))
    return null
  }
  const graph = new Map()
  for (const [file, source] of sources) {
    const specs = [
      ...source.matchAll(
        /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s*)["']([^"']+)["']/g,
      ),
    ].map((m) => m[1])
    graph.set(file, uniq(specs.map((s) => resolve(file, s)).filter(Boolean)))
  }
  const closure = (starts) => {
    const result = new Set(),
      queue = [...starts]
    while (queue.length) {
      const file = queue.pop()
      if (result.has(file)) continue
      result.add(file)
      queue.push(...(graph.get(file) || []))
    }
    return result
  }
  const screens = [],
    components = [],
    tokens = []
  for (const [file, source] of sources) {
    const app = file.match(/^(?:src\/)?app\/(?:(.*?)\/)?page\.(?:[jt]sx?|mdx)$/)
    const page = file.match(/^(?:src\/)?pages\/(.*?)\.(?:[jt]sx?|mdx)$/)
    if (app || (page && !/^(_|api(?:\/|$))/.test(page[1]))) {
      const parts = (app ? app[1] || '' : page[1].replace(/(?:^|\/)index$/, ''))
        .split('/')
        .filter((s) => s && !/^\(.*\)$/.test(s) && !s.startsWith('@'))
      const route = '/' + parts.join('/')
      const label = source
        .match(/<h1[^>]*>\s*([^<{}\n]{2,90})\s*<\/h1>/)?.[1]
        ?.trim()
      screens.push({
        id: id('screen', file),
        title: label || title(parts.at(-1) || 'Início'),
        path: file,
        route,
        section: parts.find((p) => !p.startsWith('[')) || 'inicio',
        components: [],
        states: statesFor(source),
        links: uniq(
          [...source.matchAll(/\bhref\s*=\s*["'](\/[^"']*)["']/g)].map(
            (m) => m[1],
          ),
        ),
        evidence: 'static',
        kind: 'implemented',
        inference: label ? [] : ['Título derivado da rota.'],
      })
    }
    const isScreen = app || page || /(?:^|\/)layout\.[jt]sx?$/.test(file)
    if (
      (/\.[jt]sx$/.test(file) ||
        (/\.[cm]?[jt]s$/.test(file) &&
          /\b(?:React\.)?createElement\s*\(/.test(source))) &&
      !/(?:^|\/)(?:contexts|hooks|services|api)(?:\/|$)/.test(file) &&
      !isScreen &&
      (/(?:^|\/)components\//.test(file) ||
        /export\s+(?:default\s+)?(?:function|const|class)\s+[A-Z]/.test(
          source,
        )) &&
      /(?:<[A-Za-z][\w.:-]*(?:\s|\/?>)|\b(?:React\.)?createElement\s*\()/.test(
        source,
      )
    ) {
      const names = uniq([
        ...[
          ...source.matchAll(
            /export\s+(?:default\s+)?(?:async\s+)?(?:function|const|class)\s+([A-Z]\w*)/g,
          ),
        ].map((m) => m[1]),
        ...[...source.matchAll(/export\s*\{([^}]+)\}/g)].flatMap((m) =>
          m[1]
            .split(',')
            .map((v) =>
              v
                .trim()
                .split(/\s+as\s+/)
                .at(-1),
            )
            .filter((v) => /^[A-Z]\w*$/.test(v)),
        ),
      ])
      const base = path.basename(file, path.extname(file))
      const variantBlock = source.match(
        /variants\s*:\s*\{([\s\S]*?)defaultVariants/,
      )
      const variants = variantBlock
        ? uniq(
            [...variantBlock[1].matchAll(/\b([\w-]+)\s*:\s*["']/g)].map(
              (m) => m[1],
            ),
          )
        : []
      const group =
        /(?:^|\/)components\/([^/]+)\//.exec(file)?.[1] ||
        (/Modal|Dialog|Sheet/i.test(base) ? 'overlays' : 'product')
      components.push({
        id: id('component', file),
        title: names[0] || title(base),
        exports: names,
        path: file,
        group,
        variants,
        states: statesFor(source),
        tokens: [],
        components: [],
        evidence: 'static',
        kind: 'implemented',
      })
    }
    if (/\.(?:css|scss|sass|less)$/.test(file)) {
      let selector = ':root'
      const seen = new Set()
      for (const piece of source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .split(/([{}])/)) {
        if (piece === '{' || piece === '}') continue
        const declarations = [
          ...piece.matchAll(/(--[\w-]+)\s*:\s*([^;{}]+)(?:;|$)/g),
        ]
        if (!declarations.length) {
          selector = piece.split(';').at(-1).trim() || selector
          continue
        }
        for (const m of declarations) {
          const key = file + ':' + selector + ':' + m[1]
          if (seen.has(key)) continue
          seen.add(key)
          tokens.push({
            id: id('token', key),
            title: m[1],
            value: m[2].trim(),
            group: /color|rgb|bg|foreground|background|gradient|fill/i.test(
              m[1],
            )
              ? 'color'
              : /font|type|text-size/i.test(m[1])
                ? 'typography'
                : /space|gap|padding|margin|width|height/i.test(m[1])
                  ? 'spacing'
                  : /radius|border/i.test(m[1])
                    ? 'border'
                    : /shadow/i.test(m[1])
                      ? 'shadow'
                      : 'other',
            path: file,
            selector,
            evidence: 'static',
            kind: 'declared',
          })
        }
      }
    }
  }
  const componentByPath = new Map(components.map((c) => [c.path, c]))
  const tokenNames = new Map()
  for (const token of tokens) {
    const xs = tokenNames.get(token.title) || []
    xs.push(token.id)
    tokenNames.set(token.title, xs)
  }
  for (const c of components) {
    c.tokens = uniq(
      [...sources.get(c.path).matchAll(/var\(\s*(--[\w-]+)/g)].flatMap(
        (m) => tokenNames.get(m[1]) || [],
      ),
    )
    c.components = [...closure(graph.get(c.path) || [])]
      .map((p) => componentByPath.get(p)?.id)
      .filter((x) => x && x !== c.id)
  }
  for (const screen of screens) {
    const layouts = [...sources.keys()].filter(
      (p) =>
        /(?:^|\/)layout\.[jt]sx?$/.test(p) &&
        screen.path.startsWith(path.posix.dirname(p) + '/'),
    )
    screen.components = [...closure([screen.path, ...layouts])]
      .map((p) => componentByPath.get(p)?.id)
      .filter(Boolean)
  }
  const old = new Map((previous?.files || []).map((f) => [f.path, f.hash]))
  const changes = {
    added: files.filter((f) => !old.has(f.path)).map((f) => f.path),
    changed: files
      .filter((f) => old.has(f.path) && old.get(f.path) !== f.hash)
      .map((f) => f.path),
    removed: [...old.keys()].filter((p) => !allPaths.has(p)),
  }
  const colors = new Map()
  for (const c of components) {
    const raw = sources.get(c.path)
    for (const m of raw.matchAll(/#[0-9a-fA-F]{6}\b/g)) {
      const color = m[0].toLowerCase()
      const paths = colors.get(color) || new Set()
      paths.add(c.path)
      colors.set(color, paths)
    }
  }
  for (const [color, paths] of [...colors].sort(
    (a, b) => b[1].size - a[1].size,
  )) {
    if (paths.size < 2) continue
    const match = tokens.find((t) => t.value.toLowerCase() === color)
    audit.push(
      color +
        ' literal em ' +
        paths.size +
        ' componentes · ' +
        [...paths].slice(0, 3).join(', ') +
        (match
          ? '. Compare com ' + match.title + ' em ' + match.selector + '.'
          : '. Confira se é uma exceção intencional.'),
    )
  }
  const groups = new Map()
  for (const t of tokens) {
    const key = t.selector + ' ' + t.title
    const values = groups.get(key) || new Set()
    values.add(t.value)
    groups.set(key, values)
  }
  for (const [key, values] of groups)
    if (values.size > 1)
      audit.push(key + ' tem declarações divergentes. Confira a cascata.')
  const orphans = components.filter(
    (c) => !screens.some((s) => s.components.includes(c.id)),
  )
  if (screens.length && orphans.length)
    audit.push(
      orphans.length +
        ' arquivos sem ligação detectada a uma rota. Confira imports dinâmicos antes de remover qualquer item. Exemplos · ' +
        orphans
          .slice(0, 4)
          .map((x) => x.path)
          .join(', '),
    )
  if (excluded.some((e) => /limit/.test(e.reason)))
    audit.push(
      'A descoberta atingiu limites. Consulte excluded antes de considerar a cobertura completa.',
    )
  if (!screens.length)
    audit.push(
      'Nenhuma rota Next app/pages encontrada. Outras stacks precisam de mapeamento pelo agente.',
    )
  if (!tokens.length)
    audit.push(
      'Nenhum token CSS declarado encontrado. Classes utilitárias e estilos locais precisam de interpretação pelo agente.',
    )
  return {
    schemaVersion: 3,
    evidence: 'static',
    screens,
    components,
    tokens,
    experiments,
    audit,
    files,
    changes,
    excluded,
    counts: {
      screens: screens.length,
      components: components.length,
      tokens: tokens.length,
      experiments: experiments.length,
      files: files.length,
    },
    limitations: [
      'Análise estática sem executar o projeto ou verificar autenticação, dados e comportamento no navegador.',
      'Estados, variantes e relações são candidatos derivados do código e precisam de revisão. Imports locais relativos e aliases @/ e ~/ são resolvidos. Outros aliases, composição dinâmica e CSS computado podem faltar.',
      'Componentes são catalogados por arquivo. Exports distintos do mesmo arquivo aparecem no campo exports.',
      'Tokens declarados são extraídos de CSS. Tailwind, Sass e valores avulsos exigem curadoria adicional. A cascata não é avaliada.',
      'Arquivos experimentais são identificados pelo caminho. A classificação entre produto e exploração deve ser conferida pelo agente.',
    ],
  }
}
