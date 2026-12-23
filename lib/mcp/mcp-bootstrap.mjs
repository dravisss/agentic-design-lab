import edition from '../../app/metanoia/edition.json' with { type: 'json' }
import { execFile } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { model, validatePlan } from '../projetos/initial-plan.mjs'
import { wikiClient } from '../wiki/wiki-client.mjs'

const cli = fileURLToPath(new URL('../../adl.mjs', import.meta.url))
const execute = promisify(execFile)

export function projectBootstrap(args) {
  const [id, name, directory] = args
  const home = process.env.ADL_HOME
  if (process.env.ADL_WIKI_STORY || process.env.ADL_WIKI_SOURCES)
    throw Error(
      'A criação de projeto exige uma sessão sem escopo de Story ou de fontes.',
    )
  if (
    args.length !== 3 ||
    !/^[a-z][a-z0-9-]{0,38}$/.test(id) ||
    [edition.legacyId, edition.methodId].includes(id) ||
    !name.trim() ||
    name.length > 90 ||
    !isAbsolute(directory) ||
    !statSync(directory).isDirectory()
  )
    throw Error('Use wiki mcp --novo ID "Nome" PASTA-ABSOLUTA-EXISTENTE.')
  if (
    !home ||
    !isAbsolute(home) ||
    resolve(home) === join(homedir(), '.agentic-design-lab')
  )
    throw Error(
      'Defina ADL_HOME em um diretório absoluto, vazio e isolado do registro padrão.',
    )
  const folder = realpathSync(directory)
  mkdirSync(home, { recursive: true, mode: 0o700 })
  const storage = realpathSync(home)
  const standard = join(homedir(), '.agentic-design-lab')
  // A newly installed Manager already has a private identity and log.
  const entries = () =>
    readdirSync(storage).filter(
      (name) => !['manager.json', 'manager.log'].includes(name),
    )
  function checkDestination() {
    if (
      storage === (existsSync(standard) ? realpathSync(standard) : standard) ||
      storage === folder ||
      entries().length ||
      readdirSync(folder).includes('metanoia-local')
    )
      throw Error(
        'Escolha ADL_HOME vazio e isolado e uma pasta sem lançador. Para retomar, use wiki mcp ORIGEM.',
      )
  }
  checkDestination()
  let creating = false
  async function create(plan) {
    if (creating)
      throw Error('A criação já está em andamento. Aguarde o recibo.')
    checkDestination()
    const input = JSON.stringify(validatePlan(plan))
    if (Buffer.byteLength(input) > 500_000)
      throw Error('O plano pode ter até 500 KB.')
    // Uma única sessão pode reservar o registro vazio.
    const temp = join(storage, '.adl-create')
    mkdirSync(temp, { mode: 0o700 })
    creating = true
    try {
      if (entries().length !== 1)
        throw Error('Registro ocupado. Consulte projeto status.')
      const file = join(temp, 'plano.json')
      writeFileSync(file, input, { mode: 0o600, flag: 'wx' })
      const { stdout } = await execute(
        process.execPath,
        [cli, 'projeto', 'novo', id, name, folder, file],
        { env: { ...process.env, ADL_HOME: storage } },
      )
      const receipt = JSON.parse(stdout)
      const client = wikiClient(receipt.projeto)
      if (receipt.id !== id || (await client.instance()).project !== id)
        throw Error(
          'A instância retornada não corresponde ao projeto autorizado.',
        )
      return { receipt, client }
    } finally {
      creating = false
      rmSync(temp, { recursive: true, force: true })
    }
  }
  return { id, name, model, create }
}
