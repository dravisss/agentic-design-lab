import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { test } from 'node:test'
import wikiHelp from '../app/metanoia/wiki-help.cjs'

function discover(question, skill = '') {
  const url = new URL('/api/lab/wiki/skills' + (skill ? '/' + skill : ''), 'http://localhost')
  if (question) url.searchParams.set('q', question)
  let result
  wikiHelp(url, {
    setHeader() {},
    end(body) { result = JSON.parse(body) },
  })
  return result
}

test('workflow publishes every method and each recommendation opens the intended skill', () => {
  const available = readdirSync(new URL('../skills/', import.meta.url)).filter(name => name.startsWith('adl-'))
  const { catalog, start } = discover()
  assert.deepEqual(catalog.map(item => item.skill).sort(), available.sort())
  for (const { skill } of [start, ...catalog]) {
    const { markdown } = discover('', skill)
    assert.ok(markdown.includes('name: ' + skill + '\n'), skill)
    if (skill !== start.skill) assert.equal(discover(skill).recommended[0]?.skill, skill)
  }
  assert.deepEqual(discover('xylophone zzz').recommended, [])
  assert.equal(discover('xylophone zzz').catalog.length, available.length)
})

// Intents for a different product, independent of the Story titles in the release audit.
const requests = {
  'novo-projeto': 'Recebi um brief e vou começar do zero',
  adotar: 'Quero trazer um produto legado para o Lab',
  retomar: 'Onde a equipe parou? Quero recuperar o contexto da aprovação',
  produto: 'Delimitar o público e o escopo do portal de bolsas',
  necessidades: 'Separar hipóteses sobre as dificuldades dos alunos por papel',
  pesquisa: 'Que evidências de uso temos para investigar o abandono da matrícula?',
  jornadas: 'Qual o gatilho e o desfecho do percurso de inscrição?',
  stories: 'Dividir a inscrição em passos com critérios de aceite',
  releases: 'Planejar o lançamento da próxima versão do portal',
  dominio: 'Esclarecer a regra de elegibilidade e o vocabulário de bolsas',
  arquitetura: 'Escolher o backend sob restrições de infraestrutura',
  dados: 'Criar dados fictícios para o formulário de candidatura',
  divergir: 'Explorar opções de navegação para quem perdeu o prazo',
  marca: 'Definir o tom de voz e a identidade do instituto',
  design: 'Desenhar o layout e a navegação do portal',
  prototipo: 'Experimentar um protótipo interativo do calendário',
  inventariar: 'Levantar as rotas e capturas disponíveis no repositório',
  extrair: 'Isolar o seletor de datas com as dependências dele',
  relacionar: 'Conectar o componente de busca à tela de vagas',
  catalogar: 'Organizar o catálogo de padrões para reuso',
  reestilizar: 'Experimentar outro tema visual no painel',
  auditar: 'Auditar inconsistências no formulário',
  sincronizar: 'Reconciliar o catálogo desatualizado com a implementação',
  revisao: 'Anotar o feedback e as observações de cada rodada',
  memoria: 'Guardar um checkpoint da decisão com sua justificativa',
  entrega: 'Exportar um pacote reproduzível para outro time',
}

test('natural requests find the method among the three suggested by the public catalog', () => {
  const misses = []
  for (const [method, question] of Object.entries(requests)) {
    const { recommended } = discover(question)
    assert.ok(recommended.length <= 3)
    if (!recommended.some(item => item.skill === 'adl-' + method)) misses.push({ method, question })
  }
  assert.deepEqual(misses, [])
})

test('handoff, research and routine Story maintenance preserve distinct starting points', () => {
  for (const [question, expected] of [
    ['continuar uma story', 'adl-retomar'],
    ['como documentar uma evidência na wiki', 'adl-memoria'],
    ['ATrIBUIR STATUS', 'adl-stories'],
    ['corrigir aceite', 'adl-stories'],
    ['buscar evidências de uso', 'adl-pesquisa'],
  ]) assert.equal(discover(question).recommended[0]?.skill, expected, question)
})
