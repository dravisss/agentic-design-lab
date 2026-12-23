import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const base = fileURLToPath(new URL('../../dist/', import.meta.url)),
  require = createRequire(import.meta.url)
export async function compile(dir) {
  const esbuild = require(path.join(base, 'compiler/lib/main.js'))
  const vendor = path.join(base, 'vendor')
  const result = await esbuild.build({
    absWorkingDir: dir,
    entryPoints: ['main.tsx'],
    outfile: 'view.js',
    write: false,
    bundle: true,
    minify: true,
    jsx: 'automatic',
    nodePaths: [vendor],
    define: { 'process.env.NODE_ENV': '"production"' },
    loader: {
      '.jpg': 'dataurl',
      '.jpeg': 'dataurl',
      '.png': 'dataurl',
      '.webp': 'dataurl',
      '.svg': 'dataurl',
      '.woff': 'dataurl',
      '.woff2': 'dataurl',
    },
    plugins: [
      {
        name: 'workspace',
        setup(build) {
          build.onResolve({ filter: /^[^./]/ }, (a) => {
            if (a.kind === 'entry-point') return
            const target = {
              react: 'react/index.js',
              'react/jsx-runtime': 'react/jsx-runtime.js',
              'react-dom/client': 'react-dom/client.js',
              'react-dom': 'react-dom/index.js',
              scheduler: 'scheduler/index.js',
            }[a.path]
            if (typeof target !== 'string')
              throw Error('Dependência indisponível no kit: ' + a.path)
            return { path: path.join(vendor, target) }
          })
          build.onLoad({ filter: /.*/ }, (a) => {
            const f = fs.realpathSync(a.path)
            if (
              ![vendor, dir].some((root) =>
                f.startsWith(fs.realpathSync(root) + path.sep),
              )
            )
              throw Error('Import fora da rodada')
          })
        },
      },
    ],
  })
  const js = result.outputFiles.find((x) => x.path.endsWith('.js')).text,
    css = result.outputFiles.find((x) => x.path.endsWith('.css'))?.text || ''
  return (
    '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
    css.replace(/<\/style/gi, '<\\/style') +
    '</style><body><div id="root"></div><script>' +
    js.replace(/<\/script/gi, '<\\/script') +
    '</script></body></html>'
  )
}
