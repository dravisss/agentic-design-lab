import fs from 'node:fs'
import os from 'node:os'
import { check, join, slug, str, read, write, json } from './project.mjs'
import { publish } from './round.mjs'
export async function restyle(dir, d, from, id, title, opts) {
  const r = d.rounds.find((x) => x.id === from)
  const direction = d.library?.directions?.find((x) => x.id === opts.direction)
  check(
    r && direction,
    'Informe a rodada de origem e --direction ID já catalogado.',
  )
  const base = join(dir, 'rounds', slug(from))
  const source = join(base, 'src')
  const tokens = direction.tokens
  check(Object.keys(tokens).length, 'Faltam tokens para esta direção.')
  const product = json(join(base, 'product.json'))
  const options = {
    from,
    answers: opts.answers,
    summary: opts.summary || 'Variação de tokens · ' + direction.title,
    direction: direction.id,
    theme: { ...product.tokens, ...tokens },
  }
  if (r.kind === 'react') {
    const root = read(join(source, 'main.tsx'))
    check(
      /tokens\.json/.test(root),
      'Esta tela precisa de um adaptador para tokens.json.',
    )
    check(
      Object.keys(tokens).some((k) => Object.hasOwn(product.tokens, k)),
      'Sem tokens compartilhados.',
    )
    return publish(dir, r.section, id, title, { ...options, src: source })
  }
  let html = read(join(source, 'index.html')),
    count = 0
  const css = []
  for (const [name, value] of Object.entries(tokens)) {
    check(
      /^[a-zA-Z0-9_-]+$/.test(name) &&
        /^[ #.%(),\w-]+$/.test(str(value)) &&
        !/url\s*\(/i.test(value),
      'Token incompatível com CSS local.',
    )
    const key = name.startsWith('--') ? name : '--' + name
    if (
      html.includes('var(' + key + ')') ||
      html.includes('var(' + key + ',')
    ) {
      css.push(key + ':' + value + ' !important')
      count++
    }
  }
  check(count, 'HTML sem variáveis compatíveis. Faça uma rodada estrutural.')
  const temp = fs.mkdtempSync(join(os.tmpdir(), 'adl-theme-'))
  try {
    const file = join(temp, 'index.html')
    const style = '<style>:root{' + css.join(';') + '}</style>'
    write(
      file,
      /<\/head>/i.test(html)
        ? html.replace(/<\/head>/i, style + '</head>')
        : html + style,
    )
    return await publish(dir, r.section, id, title, { ...options, html: file })
  } finally {
    fs.rmSync(temp, { recursive: true, force: true })
  }
}
