import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { localHelp } from '../lib/wiki/wiki-discovery.mjs'
import { registerMethods } from '../lib/mcp/methods.mjs'

test('Todos os métodos publicados apontam para o mesmo protocolo, inclusive sem servidor', () => {
  const { start, catalog } = localHelp()
  const skills = [start, ...catalog].map(x => x.skill).sort()
  const folder = new URL('../skills/', import.meta.url)
  assert.deepEqual(skills, readdirSync(folder, { withFileTypes: true }).filter(f => f.isDirectory()).map(f => f.name).sort())
  const protocol = readFileSync(new URL('../docs/protocolo-agentes.md', import.meta.url), 'utf8')
  for (const name of skills) {
    const result = localHelp('', name)
    assert.equal(result.protocol, protocol)
    assert.match(result.markdown, /\.\.\/\.\.\/docs\/protocolo-agentes\.md/)
    assert.equal(result.markdown, readFileSync(new URL(name + '/SKILL.md', folder), 'utf8'))
  }
  for (const [q, name] of [
    ['convidar a equipe', 'adl-colaborar'], ['trabalhar sem rede', 'adl-offline'],
    ['sincronizar biblioteca', 'adl-sincronizar'], ['vigência da decisão', 'adl-memoria'],
  ]) assert.equal(localHelp(q).recommended[0].skill, name)
})

test('A orientação do canal continua explícita mesmo quando a pergunta aponta para outro método', () => {
  for (const name of ['adl-colaborar', 'adl-offline']) {
    const tools = {}
    const schema = { string: () => schema, max: () => schema, optional: () => schema }
    registerMethods({ registerTool: (key, _, fn) => { tools[key] = fn } }, schema, f => f, name)
    assert.equal(tools.adl_skills({}).recommended[0].skill, name)
    assert.equal(tools.adl_skills({question: 'jornadas'}).channelSkill, name)
    assert.throws(() => tools.adl_read_skill({skill: '../private'}))
    assert.throws(() => tools.adl_read_skill({skill: 'adl-inexistente'}))
  }
})
