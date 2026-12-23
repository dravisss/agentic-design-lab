import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export function metanoiaRuntime() {
  if (process.env.METANOIA_DIR) return resolve(process.env.METANOIA_DIR)
  return fileURLToPath(new URL('../../runtime/metanoiadocs-lab', import.meta.url))
}
