import { kit } from './shared.mjs'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import Zip from '../../dist/zip.cjs'
import { compile } from './compile.mjs'
import {
  check,
  slug,
  read,
  write,
  files,
  update,
  state,
  join,
  now,
  uid,
  str,
  documents,
  json,
} from './project.mjs'
export async function publish(dir, section, id, title, opts) {
  const s = state(dir)
  check(
    s.product.sections.some((x) => x.id === slug(section)),
    'Documente a seção primeiro.',
  )
  slug(id)
  str(title, 'título', 150)
  const dest = join(dir, 'rounds', id),
    stage = join(dir, '.build-' + uid()),
    source = join(stage, 'src')
  check(!fs.existsSync(dest), 'Rodada existente. Escolha outro ID.')
  const from = opts.from || '',
    answers = opts.answers?.split(',') || []
  if (from)
    check(
      s.rounds.some((r) => r.id === from && r.section === section),
      'Origem de outra seção ou ausente.',
    )
  const alsoFrom = opts['also-from']
  if (alsoFrom)
    check(
      from &&
        from !== alsoFrom &&
        s.rounds.some((r) => r.section === section && r.id === alsoFrom),
      'A combinação exige duas origens distintas da mesma seção.',
    )
  for (let key of answers)
    check(
      s.comments.some(
        (c) => c.id === key && (c.target || c.section === section),
      ),
      'Comentário desconhecido nesta seção.',
    )
  const study =
    opts.study && s.library?.studies?.find((x) => x.id === opts.study)
  if (opts.study)
    check(
      study &&
        s.product.sections
          .find((x) => x.id === section)
          .studies?.includes(study.id),
      'Vincule o estudo à seção antes de importar.',
    )
  const prior = s.rounds.find((x) => x.id === from)
  const screen = opts.screen || prior?.screen
  const part =
    opts.part ||
    prior?.part ||
    (!study &&
    prior?.study &&
    !prior.screen &&
    !s.product.sections.find((x) => x.id === section)?.primary &&
    s.product.sections.find((x) => x.id === section)?.screens?.length !== 1
      ? s.library?.studies?.find((x) => x.id === prior.study)?.group
      : undefined)
  if (screen)
    check(
      s.product.sections
        .find((x) => x.id === section)
        .screens?.includes(screen),
      'Vincule a tela à seção.',
    )
  let parts
  if (opts.parts) {
    const rows = json(opts.parts)
    check(
      Array.isArray(rows) && rows.length > 0 && rows.length <= 60,
      'Use uma lista de origens',
    )
    parts = rows.map((x) => {
      check(
        x &&
          ((!!x.round && !x.study && s.rounds.some((y) => y.id === x.round)) ||
            (!x.round &&
              !!x.study &&
              s.library?.studies?.some((y) => y.id === x.study))),
        'Origem ausente',
      )
      return {
        round: x.round,
        study: x.study,
        aspect: str(x.aspect, 'aspecto', 120),
        note: str(x.note, 'motivo', 700),
      }
    })
  }
  const r = {
    ...(screen ? { screen } : {}),
    ...(part ? { part: str(part, 'parte', 120) } : {}),
    ...(parts ? { parts } : {}),
    ...(study ? { study: study.id, origin: study.url } : {}),
    id,
    section,
    title,
    summary: opts.summary || title,
    from,
    ...(alsoFrom ? { alsoFrom } : {}),
    answers,
    kind: opts.html ? 'html' : 'react',
    date: now(),
    ...(opts.direction
      ? {
          direction: opts.direction,
          baseProduct: createHash('sha256')
            .update(JSON.stringify(s.product))
            .digest('hex'),
        }
      : {}),
    revision: s.revision,
  }
  fs.mkdirSync(source, { recursive: true })
  try {
    if (opts.html) {
      check(
        fs.lstatSync(opts.html).isFile() &&
          /\.html?$/i.test(opts.html) &&
          fs.statSync(opts.html).size < 12e6,
        'Use um único HTML autocontido.',
      )
      const html = read(opts.html)
      const theme = html.match(/<meta name="adl-theme" content="(\d+)"/i)?.[1]
      if (theme && s.library?.studies?.some((x) => x.theme === Number(theme)))
        r.previewTheme = Number(theme)
      write(join(source, 'index.html'), html)
    } else {
      const src = opts.src || join(dir, 'src')
      check(
        !fs.lstatSync(src).isSymbolicLink(),
        'Escolha uma pasta de trabalho real.',
      )
      for (const name of files(src))
        write(join(source, name), fs.readFileSync(join(src, name)))
      check(fs.existsSync(join(source, 'main.tsx')), 'Falta main.tsx.')
      write(join(source, 'tokens.json'), opts.theme || s.product.tokens)
      const area = s.product.sections.find((x) => x.id === section)
      write(join(source, 'brief.json'), {
        name: s.product.name,
        vision: s.product.vision,
        ...area,
      })
    }
    write(
      join(stage, 'index.html'),
      opts.html ? read(join(source, 'index.html')) : await compile(source),
    )
    write(
      join(stage, 'product.json'),
      opts.theme ? { ...s.product, tokens: opts.theme } : s.product,
    )
    write(join(stage, 'round.json'), r)
    fs.mkdirSync(join(dir, 'rounds'), { recursive: true })
    update(dir, 'round', r.summary, (d) => {
      check(
        s.revision === d.revision,
        'O contexto mudou durante a compilação. Confira context e repita.',
      )
      fs.renameSync(stage, dest)
      d.rounds.unshift(r)
      return { round: id, section }
    })
    return r
  } finally {
    fs.rmSync(stage, { recursive: true, force: true })
  }
}
export function archived(dir, id) {
  const p = join(dir, 'rounds', slug(id))
  check(fs.existsSync(join(p, 'round.json')), 'Rodada ausente.')
  return p
}
export async function pack(dir, id, file, review = false) {
  const d = state(dir),
    root = archived(dir, id),
    r = json(join(root, 'round.json')),
    product = json(join(root, 'product.json'))
  const z = new Zip()
  function add(folder, prefix) {
    for (const f of files(folder, false))
      z.file(prefix + f, fs.readFileSync(join(folder, f)))
  }
  add(root, '')
  const choices = Object.values(d.choices).includes(id)
    ? { [r.section]: id }
    : {}
  for (const [p, v] of Object.entries(documents({ product, choices })))
    z.file(
      'product/' + p,
      typeof v === 'string' ? v : JSON.stringify(v, null, 2),
    )
  z.file(
    'decision.json',
    JSON.stringify(
      {
        selected: !!choices[r.section],
        contextChanged: r.baseProduct
          ? r.baseProduct !==
            createHash('sha256').update(JSON.stringify(d.product)).digest('hex')
          : JSON.stringify(product) !== JSON.stringify(d.product),
      },
      null,
      2,
    ),
  )
  if (r.kind === 'react') {
    add(join(kit, 'dist/compiler'), 'dist/compiler/')
    add(join(kit, 'dist/vendor'), 'dist/vendor/')
    z.file('lib/classico/compile.mjs', read(join(kit, 'lib/classico/compile.mjs')))
    z.file('lib/compile.mjs', "export * from './classico/compile.mjs'\n")
    z.file(
      'build.mjs',
      `import {compile} from './lib/compile.mjs'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
fs.writeFileSync(new URL('index.html',import.meta.url),await compile(fileURLToPath(new URL('./src',import.meta.url))))
`,
    )
  }
  add(join(kit, 'dist/licenses'), 'licenses/')
  if (review) {
    const notes = d.comments.filter(
      (c) => c.round === id || r.answers.includes(c.id),
    )
    z.file('review.json', JSON.stringify(notes, null, 2))
    for (let c of notes)
      if (c.shot)
        z.file(
          'captures/' + c.id + '.jpg',
          fs.readFileSync(join(dir, 'captures', c.id + '.jpg')),
        )
  }
  z.file(
    'README.md',
    '# ' +
      r.title +
      '\n\n' +
      r.summary +
      '\n\nAbra index.html em um navegador local de confiança. ' +
      (r.kind === 'react'
        ? 'Edite src e rode node build.mjs com Node 22 ou mais recente.'
        : 'O original está em src/index.html.') +
      '\n\nproduct.json registra a visão da época. Consulte decision.json antes de implementar. Confira o fluxo em tela pequena e a tarefa descrita em product/sections/' +
      r.section +
      '/spec.md. Revise conteúdo e direitos antes de compartilhar.',
  )
  const data = await z.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 3 },
  })
  fs.writeFileSync(file, data, { flag: 'wx' })
}
