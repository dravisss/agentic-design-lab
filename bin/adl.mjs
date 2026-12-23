#!/usr/bin/env node
import { focusContext } from '../lib/classico/focus.mjs'
import { remember, investigations } from '../lib/classico/investigations.mjs'
import { catalog, counts, sync } from '../lib/classico/catalog.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  join,
  read,
  write,
  inventory,
  initial,
  state,
  project,
  update,
  patch,
  check,
  json,
  str,
  now,
} from '../lib/classico/project.mjs'
import { publish, pack, archived } from '../lib/classico/round.mjs'
import {
  list,
  register,
  unregister,
  resolveProject,
  migrate,
} from '../lib/classico/registry.mjs'
import { library, connect, guide, summary } from '../lib/classico/shared.mjs'
import { serve } from '../lib/classico/server.mjs'
import { objectCommand, wikiCommand } from '../lib/wiki/wiki-cli.mjs'
import { projectCommand } from '../lib/projetos/initial-project-cli.mjs'
const home = fileURLToPath(new URL('../', import.meta.url)),
  args = [],
  o = {}
if (process.env.ADL_DELEGATION !== undefined && process.argv.slice(2).join(' ') !== 'wiki mcp --delegado') {
  console.error('Esta sessão só pode usar wiki mcp --delegado. Se não houver canal, entregue uma proposta sem gravação.')
  process.exit(1)
}
const teamCommand = ['equipe', 'sync'].includes(process.argv[2]) ? process.argv[2] : null
const managerArgs = process.argv[2] === 'manager' ? process.argv.slice(3) : null
const objectArgs = process.argv[2] === 'objetos' ? process.argv.slice(3) : null
const wikiArgs = process.argv[2] === 'wiki' ? process.argv.slice(3) : null
const projectArgs = process.argv[2] === 'projeto' ? process.argv.slice(3) : null
for (let i = 2; !teamCommand && !managerArgs && !objectArgs && !wikiArgs && !projectArgs && i < process.argv.length; i++) {
  const a = process.argv[i]
  if (!a.startsWith('--')) args.push(a)
  else if (
    [
      '--review',
      '--all',
      '--demo',
      '--help',
      '--portable',
      '--version',
    ].includes(a)
  )
    o[a.slice(2)] = true
  else {
    check(
      [
        '--direction',
        '--study',
        '--screen',
        '--part',
        '--parts',
        '--store',
        '--project',
        '--id',
        '--dest',
        '--port',
        '--name',
        '--from',
        '--also-from',
        '--answers',
        '--section',
        '--summary',
        '--src',
        '--html',
      ].includes(a) && process.argv[i + 1],
      'Opção inválida: ' + a,
    )
    o[a.slice(2)] = process.argv[++i]
  }
}
const [cmd, a, b, c] = args,
  print = (v) => console.log(JSON.stringify(v, null, 2))
const portable = fs.existsSync(join(home, 'state.json'))
const { version } = json(join(home, 'package.json'))
function locate(id) {
  if (o.store) {
    check(!id, 'Use --store ou o ID do projeto.')
    return { dir: path.resolve(o.store) }
  }
  if (portable && !id) return { dir: home, root: path.dirname(home) }
  return resolveProject(id)
}
const help = `Agentic Design Lab ${version ?? 'portátil sem versão registrada'} · Node 22.13+
 adl equipe ajuda                  Colaborar por convite em um projeto compartilhado
 adl sync ajuda                    Trabalhar offline e sincronizar alterações
 adl manager ajuda                       links estáveis, vínculos, início no login e parada segura
 adl projeto ajuda                       criar o projeto atual e gravar as primeiras fichas
 adl objetos --help                      consultar e evoluir fichas, páginas, blocos e vínculos
 adl wiki status --help                  listar, criar e atribuir status de Stories por projeto
 adl wiki help                           contexto, aceite de Stories e memória no Lab atual
 adl wiki mcp ORIGEM                     ferramentas locais (ADL_WIKI_READ_ONLY=1 para consulta)
 adl wiki mcp --novo ID Nome PASTA       criação autorizada com ADL_HOME vazio

Acervo histórico e utilitários do kit. Para criar no Lab atual, use projeto novo.
 adl project add [raiz] [--id slug] [--store pasta] [--name nome] [--demo]
 adl project migrate raiz --from pasta-0.1 [--store pasta-nova] [--id slug]
 adl project list | remove id
 adl init pasta [--demo] [--portable]      cria um projeto (ou kit completo portátil)
 adl inspect [raiz] | scan [raiz]
 adl inventory [id] | library [id] [--section grupo] | catalog arquivo.json|- [--project id]
 adl guide [id] | skills [link|status|unlink harness] | skill nome
 adl resume [id] [--section slug] [--id investigação] [--all]
 adl remember arquivo.json|- [--project id]
 adl focus [id]
 adl context [id] | review [id] [--all] [--section slug]
 adl document arquivo.json|- "Resumo"
 adl extract ID-DO-ITEM pasta-nova\n adl restyle origem nova-rodada "Título" --direction ID
 adl round seção slug "Título" [--from origem [--also-from outra]] [--src pasta | --html arquivo] [--study id] [--screen id] [--part nome] [--parts arquivo.json] [--answers id,id] [--summary texto]
 adl checkout rodada pasta-nova | reply comentário "Resposta"
 adl compare [id] rodada-a rodada-b
 adl export [id] rodada arquivo.zip [--review]
 adl serve [--port 4890] [--project id | --store pasta]
Dentro de um projeto registrado, omita o ID. Para indicar explicitamente o projeto use --project id.
A CLI lê e escreve os arquivos mesmo com o servidor desligado.`
async function main() {
  if (teamCommand) {
    const run = teamCommand === 'equipe'
      ? (await import('../lib/equipe/cli.mjs')).equipeCli
      : (await import('../lib/sync/cli.mjs')).syncCli
    const result = await run(process.argv.slice(3))
    if (typeof result === 'string') console.log(result)
    else if (result !== undefined) print(result)
    return
  }
  if (managerArgs) return (await import('../lib/manager/manager.mjs')).managerCommand(managerArgs)
  if (objectArgs) return objectCommand(objectArgs)
  if (wikiArgs) return wikiCommand(wikiArgs)
  if (projectArgs) return projectCommand(projectArgs)
  if (o.version) {
    console.log(version ?? 'portátil sem versão registrada')
    return
  }
  if (!cmd || cmd === 'help' || o.help) {
    console.log(help)
    return
  }
  if (cmd === 'project' && a === 'list') {
    print(
      list().map((e) => ({
        ...summary(e),
        sectionIndex: undefined,
        root: e.root,
        dir: e.dir,
      })),
    )
    return
  }
  if (cmd === 'project' && a === 'remove') {
    print(unregister(b))
    return
  }
  if (cmd === 'serve') {
    const port = Number(o.port || 4890)
    check(
      Number.isInteger(port) && port >= 1024 && port <= 65535,
      'Porta inválida.',
    )
    serve(portable || o.project || o.store ? locate(o.project).dir : null, port)
    return
  }
  if (cmd === 'skills' && a) {
    print(connect(a, b, o.dest))
    return
  }
  if (['skills', 'skill', 'guide'].includes(cmd)) {
    let entry
    const id = o.project || (cmd === 'guide' ? a : undefined)
    if (id || o.store || portable) entry = locate(id)
    else {
      try {
        entry = locate()
      } catch {}
    }
    const index = library(entry?.dir)
    if (cmd === 'guide') print(guide(entry))
    else if (cmd === 'skill') {
      check(index.has(a), 'Skill ausente. Execute adl skills.')
      console.log(read(index.get(a)))
    } else print([...index.keys()])
    return
  }
  if (cmd === 'inspect') {
    print(inventory(fs.realpathSync(a || '.')))
    return
  }
  if (cmd === 'project')
    check(
      ['add', 'migrate'].includes(a),
      'Use project add, migrate, list ou remove.',
    )
  if (cmd === 'project' || cmd === 'init') {
    const adding = cmd === 'project',
      source = adding ? b : a
    if (adding)
      check(!o.portable, 'Use init --portable para copiar o kit inteiro.')
    const root = path.resolve(source || '.'),
      dir = path.resolve(o.store || join(root, '.design-lab'))
    if (adding && a === 'migrate') {
      check(
        o.from && source && fs.existsSync(root),
        'Indique a raiz existente e --from apontando para o Lab anterior.',
      )
      check(
        !list().some(
          (e) => e.root === fs.realpathSync(root) || (o.id && o.id === e.id),
        ),
        'Projeto já cadastrado.',
      )
      const dst = migrate(o.from, dir)
      print(register(root, dst, o.id))
      return
    }
    if (adding && fs.existsSync(join(dir, 'state.json'))) {
      check(fs.existsSync(root), 'A raiz informada não existe.')
      print(register(root, dir, o.id))
      return
    }
    if (!o.portable)
      check(
        !list().some(
          (e) =>
            (fs.existsSync(root) && e.root === fs.realpathSync(root)) ||
            (o.id && o.id === e.id),
        ),
        'Projeto ou ID já cadastrado. Veja adl project list.',
      )
    check(
      !fs.existsSync(dir),
      'Destino já existe. Reutilize o Lab com context ou escolha --store em uma pasta nova.',
    )
    check(
      !dir.startsWith(path.resolve(home, 'dist') + path.sep),
      'Escolha outra pasta.',
    )
    fs.mkdirSync(root, { recursive: true })
    const inv = inventory(root, dir),
      d = initial(o.name || path.basename(root), inv)
    fs.mkdirSync(path.dirname(dir), { recursive: true })
    fs.mkdirSync(dir)
    try {
      if (o.portable) {
        for (const f of [
          'AGENTS.md',
          'skills',
          'docs',
          'lib',
          'app/metanoia/story-status.cjs',
          'bin',
          'dist',
          'templates',
          'NOTICE.md',
          'README.md',
        ])
          fs.cpSync(join(home, f), join(dir, f), { recursive: true, verbatimSymlinks: true })
        write(join(dir, 'adl.mjs'), "import './bin/adl.mjs'\n")
        write(join(dir, 'package.json'), { type: 'module', private: true, version })
        write(join(dir, '.gitignore'), '*\n')
        for (const n of ['CLAUDE.md', 'GEMINI.md'])
          write(
            join(dir, n),
            'Leia AGENTS.md nesta pasta e siga as instruções do projeto hospedeiro. Comece com node adl.mjs context nesta pasta.\n',
          )
      } else {
        write(join(dir, '.gitignore'), '*\n')
      }
      fs.cpSync(
        join(home, o.demo ? 'templates/react' : 'templates/starter'),
        join(dir, 'src'),
        { recursive: true },
      )
      if (o.demo) {
        patch(d, json(join(home, 'templates/demo.json')))
        d.library = json(join(home, 'templates/brandbook.json'))
      }
      write(join(dir, 'state.json'), d)
      project(dir, d)
      if (o.demo) {
        await publish(dir, 'acervo', 'indice', 'Índice de obras', {
          summary: 'Percorrer o acervo por uma lista.',
        })
        write(join(dir, 'src/layout.json'), { mode: 'gallery' })
        await publish(dir, 'acervo', 'galeria', 'Galeria comentada', {
          from: 'indice',
          summary: 'Comparar composições sem abrir a ficha.',
        })
      }
      if (!o.portable) {
        const e = register(root, dir, o.id)
        print({ ...e, guide: 'adl guide ' + e.id })
        return
      }
      print({
        installed: dir,
        entry: 'AGENTS.md',
        run: 'node ' + JSON.stringify(join(dir, 'adl.mjs')) + ' serve',
        inventory: inv,
      })
    } catch (e) {
      fs.rmSync(dir, { recursive: true, force: true })
      throw e
    }
    return
  }
  const hasId = [
    'inventory',
    'library',
    'focus',
    'context',
    'review',
    'resume',
  ].includes(cmd)
    ? a
    : ['compare', 'export'].includes(cmd) && c
      ? a
      : undefined
  check(!hasId || !o.project, 'Use apenas um ID do projeto.')
  const entry = locate(o.project || hasId),
    dir = entry.dir
  check(
    fs.existsSync(join(dir, 'state.json')),
    'Lab ausente. Use init ou --store.',
  )
  const d = state(dir)
  const area = o.section && d.product.sections.find((s) => s.id === o.section)
  const linkedScreens = new Set(area?.screens || [])
  const linkedComponents = new Set(
    (d.library?.screens || [])
      .filter((s) => linkedScreens.has(s.id))
      .flatMap((s) => s.components || []),
  )
  function relevant(c) {
    if (!o.section || o.section === c.section) return true
    const t = c.target
    if (!t) return false
    if (t.kind === 'study') return area?.studies?.includes(t.id)
    if (t.kind === 'screen') return linkedScreens.has(t.id)
    if (t.kind === 'component') return linkedComponents.has(t.id)
    if (t.kind === 'surface')
      return linkedScreens.has(
        d.library?.surfaces?.find((s) => s.id === t.id)?.screen,
      )
    return false
  }
  switch (cmd) {
    case 'focus':
      print(focusContext(dir, d, entry))
      return
    case 'resume':
      print(investigations(d, o))
      return
    case 'remember':
      print(
        remember(
          entry,
          JSON.parse(fs.readFileSync(a === '-' ? 0 : a, 'utf8')),
          a === '-' ? process.cwd() : path.dirname(path.resolve(a)),
        ),
      )
      return
    case 'compare': {
      const pair = hasId ? [b, c] : [a, b]
      const r = pair.map((k) => d.rounds.find((x) => x.id === k))
      check(
        r[0] && r[1] && r[0] !== r[1] && r[0].section === r[1].section,
        'Compare duas rodadas distintas da mesma seção.',
      )
      const linked = d.comments.find(
        (c) => c.round === pair[0] && r[1].answers.includes(c.id),
      )
      print({
        url:
          'http://127.0.0.1:' +
          (o.port || 4890) +
          (entry.id ? '/p/' + entry.id + '/' : '/') +
          '?round=' +
          pair[0] +
          '&compare=' +
          pair[1] +
          (linked ? '&comment=' + encodeURIComponent(linked.id) : ''),
        rounds: r,
      })
      return
    }
    case 'scan': {
      check(
        a || entry.root || path.basename(dir) === '.design-lab',
        'Indique a pasta de origem para um Lab externo.',
      )
      const inv = inventory(
        fs.realpathSync(a || entry.root || path.dirname(dir)),
        dir,
      )
      update(dir, 'inventory', 'Inventário atualizado', (s) => {
        s.inventory = inv
      })
      print(inv)
      return
    }
    case 'inventory': {
      check(entry.root, 'Execute a partir de um projeto vinculado.')
      const { inventory: extract } = await import('../lib/classico/inventory.mjs')
      print(sync(dir, d, extract(entry.root, d.library || null)))
      return
    }
    case 'library': {
      const lib = d.library || {}
      if (o.section) check(Object.hasOwn(lib, o.section), 'Grupo ausente')
      print(o.section ? lib[o.section] : lib)
      return
    }
    case 'catalog':
      print(
        catalog(dir, d, JSON.parse(fs.readFileSync(a === '-' ? 0 : a, 'utf8'))),
      )
      return
    case 'context':
      if (o.section)
        check(
          d.product.sections.some((s) => s.id === o.section) ||
            d.investigations?.some((x) => x.section === o.section),
          'Seção desconhecida',
        )

      print({
        ...d,
        investigations: investigations(d, { section: o.section }),
        library: counts(d),
        baseline: d.library?.baseline,
        product: {
          ...d.product,
          sections: d.product.sections.filter(
            (x) => !o.section || x.id === o.section,
          ),
          ...(d.library?.screens?.length || d.library?.studies?.length
            ? {
                screens: (d.library.screens || [])
                  .filter(
                    (x) =>
                      !o.section ||
                      d.product.sections.some(
                        (s) => s.id === o.section && s.screens?.includes(x.id),
                      ),
                  )
                  .map((x) => ({
                    id: x.id,
                    title: d.library.labels?.[x.id] || x.title,
                    route: x.route,
                  })),
                studies: [
                  ...new Set(
                    (d.library.studies || [])
                      .filter(
                        (x) =>
                          !o.section ||
                          d.product.sections.some(
                            (s) =>
                              s.id === o.section && s.studies?.includes(x.id),
                          ),
                      )
                      .map((x) => x.group),
                  ),
                ],
              }
            : {}),
        },
        rounds: d.rounds.filter(
          (r) =>
            (o.all || !d.library?.baseline?.retired.includes(r.id)) &&
            (!o.section || r.section === o.section),
        ),
        history: d.history
          .filter(
            (h) => o.all || !d.library?.baseline?.retired.includes(h.round),
          )
          .filter(
            (h) =>
              !o.section ||
              h.section === o.section ||
              d.rounds.some((r) => r.id === h.round && r.section === o.section),
          )
          .slice(0, 15),
        comments: d.comments.filter((c) => !c.closed && relevant(c)),
        workspace: entry,
        skills: library(dir).get('agentic-design-lab'),
      })
      return
    case 'review':
      print(
        d.comments
          .filter((c) => relevant(c) && (o.all || !c.closed))
          .map((c) => ({
            ...c,
            source: c.target || 'rounds/' + c.round + '/src',
            capture: c.shot ? 'captures/' + c.id + '.jpg' : null,
            responses: d.rounds
              .filter((r) => r.answers.includes(c.id))
              .map((r) => r.id),
          })),
      )
      return
    case 'document': {
      const changes = JSON.parse(fs.readFileSync(a === '-' ? 0 : a, 'utf8'))
      print(
        update(dir, 'product', str(b, 'resumo'), (s) => {
          patch(s, changes)
          return { changes }
        }).product,
      )
      return
    }
    case 'extract': {
      const { extract } = await import('../lib/classico/extract.mjs')
      print(extract(entry, d, a, b))
      return
    }
    case 'restyle': {
      const { restyle } = await import('../lib/classico/restyle.mjs')
      print(await restyle(dir, d, a, b, c, o))
      return
    }
    case 'round':
      if (o.direction) {
        const style = d.library?.directions?.find((x) => x.id === o.direction)
        check(style, 'Direção não encontrada')
        o.theme = { ...d.product.tokens, ...style.tokens }
      }
      print(await publish(dir, a, b, c, o))
      return
    case 'checkout': {
      const src = join(archived(dir, a), 'src')
      check(b && !fs.existsSync(b), 'Use uma pasta nova.')
      fs.cpSync(src, b, { recursive: true })
      print({ source: b })
      return
    }
    case 'reply': {
      update(dir, 'reply', 'Resposta do agente', (s) => {
        const comment = s.comments.find((x) => x.id === a)
        check(comment, 'Comentário ausente.')
        comment.replies.push({ text: str(b), date: now(), author: 'agent' })
        return { comment: a }
      })
      print({ replied: a })
      return
    }
    case 'export': {
      const id = hasId ? b : a,
        file = hasId ? c : b
      check(file && file.endsWith('.zip'), 'Indique arquivo .zip novo.')
      await pack(dir, id, file, o.review)
      print({ file })
      return
    }
    default:
      throw Error(help)
  }
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
