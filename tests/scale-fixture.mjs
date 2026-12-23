import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { home, list, resolveProject } from '../lib/registry.mjs'
import { patch, update, state, write } from '../lib/project.mjs'
import { summary } from '../lib/shared.mjs'
import { feedback } from '../lib/server.mjs'
import { publish } from '../lib/round.mjs'

const start = performance.now()
if (!process.env.ADL_HOME?.trim() || !process.argv[2])
  throw Error(
    'Use ADL_HOME=/pasta/isolada node tests/scale-fixture.mjs /destino/novo',
  )
const base = path.resolve(process.argv[2])
if (
  home === path.join(os.homedir(), '.agentic-design-lab') ||
  (fs.existsSync(home) && fs.readdirSync(home).length) ||
  fs.existsSync(base)
)
  throw Error(
    'Use um ADL_HOME exclusivo e vazio e um destino novo para os projetos.',
  )
const names = [
  'Atlas Urbano',
  'Estação Norte',
  'Jardim das Águas',
  'Trilhas do Vale',
  'Rede Cidadã',
  'Ação Cultural',
  'Bairro Vivo',
  'Língua Solta',
  'Escola de Artes',
  'Casa Ipê',
  'Pátio Aberto',
  'Ônibus do Centro',
  'Memória do Rio',
  'Biblioteca Azul',
  'Clube do Cinema',
  'Fórum da Serra',
  'Ouvidoria Popular',
  'Casa da Música',
  'Horta do Sol',
  'Radar Climático',
  'Oficina Gráfica',
  'Mosaico Rural',
  'Museu do Trem',
  'Caminhos de São João',
  'Ponte de Leitura',
  'Buscador Botânico',
  'Jornal da Vila',
  'Pomar Coletivo',
  'Observatório de Praças',
  'Rotas Acessíveis',
  'Vizinhança',
  'Feira de Ciência',
  'Estúdio Vértice',
  'Sabores da Baía',
  'Aldeia Criativa',
  'Rádio Aurora',
  'Acervo das Ilhas',
  'Mercado Central',
  'Lagoa Limpa',
  'Cooperativa do Cerrado',
  'Fábrica de Ideias',
  'Saúde em Rede',
  'Paisagens Sonoras',
  'Agenda Comunitária',
  'Comércio de Rua',
  'Teatro das Estações',
  'Farol do Sul',
  'Café do Sertão',
]
const cli = fileURLToPath(new URL('../bin/adl.mjs', import.meta.url))
const pad = (n) => String(n).padStart(2, '0')
const slug = (s) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ /g, '-')
function section(id, title) {
  return {
    id,
    title,
    task: 'Explorar ' + title + ' e conferir a origem dos registros.',
  }
}
async function round(dir, section, id, title, from) {
  const html = path.join(dir, 'src', 'estudo.html')
  write(
    html,
    '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><style>body{margin:0;padding:7%;background:hsl(' +
      (id.split('').reduce((s, c) => s + c.charCodeAt(0) * 13, 0) % 360) +
      ' 45% 92%);font:18px system-ui;color:#20382b}button{border:1px solid;border-radius:8px;background:white;padding:14px;cursor:pointer}</style><p>Estudo local · ' +
      id +
      '</p><h1>' +
      title +
      '</h1><button data-node="origem" onclick="document.querySelector(\'output\').textContent=\'Registro ' +
      id +
      '\'">Ver origem</button> <output></output></html>',
  )
  await publish(dir, section, id, title, {
    html,
    from,
    summary: 'Exploração de ' + title,
  })
}
function comment(dir, id, text) {
  feedback(dir, {
    action: 'comment',
    round: id,
    text,
    anchor: {
      selector: '[data-node="origem"]',
      node: 'origem',
      tag: 'button',
      quote: 'Ver origem',
      x: 0.5,
      y: 0.5,
    },
  })
}
for (const [i, name] of names.entries()) {
  const id = slug(name)
  const { dir } = JSON.parse(
    execFileSync(
      process.execPath,
      [cli, 'init', path.join(base, id), '--id', id, '--name', name],
      { encoding: 'utf8' },
    ),
  )
  const sections =
    i === 0
      ? [
          section('mapa', 'Mapa de bairros'),
          ...Array.from({ length: 78 }, (_, j) =>
            section('setor-' + pad(j + 2), 'Setor ' + pad(j + 2)),
          ),
          section('memoria', 'Memória comunitária'),
        ]
      : [section('entrada', 'Entrada')]
  update(dir, 'product', 'Estrutura inicial', (d) =>
    patch(d, {
      sections,
      vision: 'Explorar ' + name + ' com a comunidade local.',
    }),
  )
  if (i === 0) continue
  if (i % 6 === 0) continue
  await round(dir, 'entrada', 'inicio', name + ' · Entrada')
  if (i % 5 === 0) comment(dir, 'inicio', 'Conferir a origem em ' + name)
  if (i % 4 === 0) feedback(dir, { action: 'choose', round: 'inicio' })
}
const { dir } = resolveProject('atlas-urbano')
await round(dir, 'memoria', 'memoria-01', 'Arquivo oral')
comment(dir, 'memoria-01', 'Rever a origem do arquivo oral')
for (let i = 1; i <= 48; i++) {
  const id = 'mapa-' + pad(i)
  await round(
    dir,
    'mapa',
    id,
    'Mapa de bairros · ' + pad(i),
    i > 1 ? 'mapa-' + pad(i - 1) : undefined,
  )
  if (i === 3 || i === 47) comment(dir, id, 'Revisar o bairro ' + pad(i))
  if (i === 12) feedback(dir, { action: 'choose', round: id })
}
const generated = performance.now(),
  hub = list().map(summary),
  loaded = performance.now(),
  atlas = state(dir)
console.log(
  JSON.stringify({
    projects: hub.length,
    sections: atlas.product.sections.length,
    rounds: atlas.rounds.length,
    open: hub.reduce((s, p) => s + p.open, 0),
    generationMs: Math.round(generated - start),
    hubLoadMs: Math.round(loaded - generated),
    hubBytes: Buffer.byteLength(JSON.stringify(hub)),
    atlasBytes: Buffer.byteLength(JSON.stringify(atlas)),
  }),
)
