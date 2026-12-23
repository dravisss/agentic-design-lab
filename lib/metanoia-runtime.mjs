import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export function metanoiaRuntime() {
  if (process.env.METANOIA_DIR) return resolve(process.env.METANOIA_DIR)
  const bundled = fileURLToPath(new URL('../runtime/metanoiadocs-lab', import.meta.url))
  if (existsSync(resolve(bundled, 'server/package.json'))) return bundled
  return fileURLToPath(new URL('../../metanoiadocs-lab', import.meta.url))
}
