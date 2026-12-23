import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { check, write, join, str } from './project.mjs'
export function extract(entry, d, id, out) {
  const a = d.library || {},
    items = [...(a.screens || []), ...(a.components || []), ...(a.tokens || [])]
  const target = items.find((x) => x.id === id)
  check(
    target && entry.root,
    'Identifique uma tela, componente ou token via adl library.',
  )
  const root = fs.realpathSync(entry.root)
  const selection = new Set([target])
  for (const item of selection)
    for (const key of [...(item.components || []), ...(item.tokens || [])]) {
      const child = items.find((x) => x.id === key)
      if (child) selection.add(child)
    }
  const paths = [...new Set([...selection].map((x) => x.path))]
  const files = paths.map((p) => {
    const hash = a.files?.find((f) => f.path === p)?.hash
    check(
      hash && /\.(?:[jt]sx?|[cm][jt]s|css|scss|sass|less|mdx|html)$/i.test(p),
      'Fonte sem hash local. Confira adl inventory ou use checkout para rodadas.',
    )
    const file = path.resolve(root, p)
    check(
      file.startsWith(root + path.sep) &&
        fs.realpathSync(file) === file &&
        fs.statSync(file).isFile(),
      'Origem inválida',
    )
    const content = fs.readFileSync(file)
    check(
      createHash('sha256').update(content).digest('hex') === hash,
      'Código alterado. Atualize adl inventory antes de extrair.',
    )
    return { p, content }
  })
  const dest = path.resolve(str(out, 'pasta nova'))
  check(!fs.existsSync(dest), 'Escolha uma pasta nova.')
  fs.mkdirSync(dest)
  for (const { p, content } of files) write(join(dest, 'source', p), content)
  write(join(dest, 'manifest.json'), {
    revision: d.revision,
    target: id,
    entries: [...selection],
    paths,
    limitations: [
      'Recorte de código para estudo. Dependências, assets e serviços precisam de adaptação antes de executar.',
    ],
  })
  return { dest, target: id, files: files.length }
}
