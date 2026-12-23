import { existsSync } from 'node:fs'

if (process.argv.includes('--prepack') && existsSync(new URL('../apps/lab', import.meta.url))) {
  throw Error('O checkout contém fontes privadas. Gere o ZIP com npm run release. Para preparar um tarball, use a árvore pública materializada.')
}
await import('../tooling/build.mjs')
