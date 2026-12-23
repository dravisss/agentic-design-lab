import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { initial, patch } from '../lib/project.mjs'
import { focusContext, saveFocus } from '../lib/focus.mjs'
import { slotOf, screenOf, visibleRounds } from '../lib/lens.mjs'

function example() {
  const d = initial('Exemplo', {})
  d.library = {
    screens: [{ id: 'list' }, { id: 'detail' }],
    surfaces: [{ id: 'empty', screen: 'list', images: ['capture'] }],
    studies: [
      { id: 'a', group: 'Marca' },
      { id: 'b', group: 'Site' },
    ],
    baseline: { retired: ['old'] },
  }
  patch(d, {
    sections: [
      {
        id: 'catalog',
        title: 'Catálogo',
        task: 'Buscar',
        screens: ['list', 'detail'],
        primary: 'list',
        role: 'area',
      },
      {
        id: 'flow',
        title: 'Jornada',
        task: 'Concluir',
        role: 'journey',
        screens: ['list'],
      },
    ],
  })
  d.rounds = [
    { id: 'v2', section: 'catalog' },
    { id: 'v1', section: 'catalog', screen: 'list' },
    { id: 'old', section: 'catalog' },
  ]
  return d
}
test('A jornada referencia a tela e cada escolha ocupa seu próprio escopo', () => {
  const d = example(),
    r = d.rounds[0]
  assert.equal(screenOf(d, { section: 'flow' }), '')
  assert.equal(slotOf(d, r), slotOf(d, d.rounds[1]))
  assert.notEqual(slotOf(d, r), slotOf(d, { ...r, screen: 'detail' }))
  assert.notEqual(slotOf(d, r), slotOf(d, { ...r, part: 'header' }))
  assert.notEqual(
    slotOf(d, { section: 'identity', study: 'a' }),
    slotOf(d, { section: 'identity', study: 'b' }),
  )
  assert.equal(visibleRounds(d).length, 2)
})
test('Foco conserva captura e comparação sem modificar a revisão', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adl-focus-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const d = example()
  d.comments = [
    { id: '1', target: { id: 'empty', kind: 'surface' }, intent: 'try' },
    { id: '2', target: { id: 'other' } },
  ]
  saveFocus(dir, d, '?screen=list&state=empty&shot=0&split=v1&unrelated=omit')
  let f = focusContext(dir, d, { dir })
  assert.deepEqual(f.view, {
    screen: 'list',
    state: 'empty',
    shot: '0',
    split: 'v1',
  })
  assert.equal(f.current.id, 'v1')
  assert.deepEqual(
    f.comments.map((c) => c.id),
    ['1'],
  )
  assert.equal(f.fragments[0].intent, 'try')
  assert.throws(() => saveFocus(dir, d, '?screen=missing'))
  saveFocus(dir, d, '?round=v2&compare=v1&themeB=2&lock=1')
  f = focusContext(dir, d, { dir })
  assert.equal(f.compare.id, 'v2')
  assert.equal(f.view.themeB, '2')
  assert.equal(d.revision, 0)
})
