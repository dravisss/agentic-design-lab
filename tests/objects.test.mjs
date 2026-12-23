import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyObjects } from '../lib/objects.mjs'

test('a mesma Story participa de dois recortes e sai apenas do vínculo removido', () => {
  const pages = ['a', 'b'].flatMap((id) => [
    { id, source: 'journeys', area: 'records', properties9: [] },
    { id: 'step-' + id, parent: id, source: 'steps', area: 'records' },
  ])
  const act = (...ops) => applyObjects(pages, ops)
  const link = { op: 'ligar', id: 'story', name: 'Reuso', target: 'step-b' }
  const first = { op: 'recorte', id: 'a', target: 'story', include: true }
  act(
    {
      op: 'criar',
      id: 'story',
      source: 'stories',
      parent: 'step-a',
      data: { title: 'Reservar', accept: 'Reserva visível' },
    },
    link,
    link,
    first,
    { ...first, id: 'b' },
  )
  const story = pages.find((p) => p.id === 'story')
  assert.equal(story.properties9.length, 2)
  assert.equal(pages[2].properties9.length, 1)
  act({ op: 'desligar', id: 'story', field: story.properties9.at(-1).id })
  assert.equal(pages[0].properties9.length, 1)
  assert.equal(pages[2].properties9.length, 0)
  assert.throws(() => act({ ...first, id: 'b' }), /Story da Jornada/)
  assert.throws(
    () => act({ ...link, name: 'Story do primeiro ensaio' }),
    /recorte/,
  )
})
test('não cria ciclos, não arquiva pais em uso e não falsifica checkpoints', () => {
  const pages = [{ id: 'produto', area: 'product', blocks: [] }]
  const create = (id, parent) => ({
    op: 'criar',
    id,
    parent,
    data: { title: id },
  })
  applyObjects(pages, [create('pasta', 'produto'), create('nota', 'pasta')])
  for (const op of [
    { op: 'mover', id: 'pasta', parent: 'nota' },
    { op: 'arquivar', id: 'pasta' },
    { ...create('fake', 'pasta'), kind: 'Checkpoint' },
  ])
    assert.throws(() => applyObjects(pages, [op]))
  assert.equal(pages.length, 3)
  assert.equal(pages[1].parent, 'produto')
})

test('protótipo HTML fica em página, com versão imutável e sem aceitar URL externa como origem', () => {
  const page = { id: 'previa', kind: 'Documento', blocks: [] }
  const action = {
    op: 'html',
    id: page.id,
    block: 'exemplo',
    title: 'Reserva',
    html: '<button>Reservar</button>',
  }
  applyObjects([page], [action])
  assert.match(page.blocks[0].url, /^\/api\/blob\/[a-f0-9]{64}$/)
  applyObjects([page], [action])
  assert.equal(page.blocks.length, 1)
  assert.throws(() => applyObjects([page], [{...action, html:'Outro'}]), /ocupado/)
  assert.throws(
    () =>
      applyObjects(
        [page],
        [{ ...action, block: 'novo', url: 'https:\/\/example.org' }],
      ),
    /desconhecido/,
  )
  assert.throws(
    () =>
      applyObjects(
        [page],
        [{ ...action, block: 'novo', html: 'a'.repeat(500001) }],
      ),
    /500 KB/,
  )
  assert.throws(
    () => applyObjects([{ ...page, source: 'stories' }], [action]),
    /página/,
  )
})
