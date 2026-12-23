import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { inventory } from '../lib/inventory.mjs'

test('Inventário preserva origens, relações transitivas, temas e diferenças incrementais', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'adl inventory '))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const put = (p, source) => {
    fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true })
    fs.writeFileSync(path.join(root, p), source)
  }
  put(
    'app/(workspace)/reports/[id]/page.tsx',
    `import { Panel } from '@/components/Panel'; export default function Report(){return <Panel/>}`,
  )
  put(
    'app/layout.tsx',
    `import { Navbar } from './Navbar'; export default function Layout(){return <Navbar/>}`,
  )
  put(
    'app/Navbar.tsx',
    `export const Navbar=()=> <nav><a href="/reports">Reports</a></nav>`,
  )
  put(
    'components/Panel.tsx',
    `import { Button } from './index'; export function Panel(){return <Button disabled/>}`,
  )
  put('components/index.ts', `export {Button} from './Button'`)
  put('components/helpers.ts', `export const Cache=new Map<string,string>();`)
  put('contexts/AppContext.tsx', `export const AppProvider=()=> <div/>`)
  put(
    'lib/services/creditService.ts',
    `export const Credits=new Map<string,number>();`,
  )
  put(
    'components/Button.tsx',
    `const Button=()=> <button className="hover:bg-[var(--brand)] focus:ring-2"/>; export { Button }`,
  )
  put(
    'app/page.tsx',
    `export default function Home(){return <h1>Bem-vindo</h1>}`,
  )
  put(
    'src/pages/old/index.tsx',
    `export default function Old(){return <main/>}`,
  )
  put(
    'app/globals.css',
    `@tailwind base; :root { --brand: #5500ff; --radius: 4px; } .dark {--brand: #c0a0ff;}`,
  )
  put('documentation/lab-01/index.html', `<h1>Proposta</h1>`)
  put('app/sign-in/dev-login/page.tsx', `throw Error('não executar');`)
  put('.env', 'DO_NOT_READ=secret')
  put('credentials/client.ts', `throw Error('não executar');`)
  put('node_modules/accidental/page.tsx', 'export default()=> <main/>')
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'adl outside '))
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }))
  fs.writeFileSync(path.join(outside, 'page.tsx'), 'export default()=> <main/>')
  fs.symlinkSync(outside, path.join(root, 'external'))
  const before = inventory(root)
  assert.equal(before.screens.length, 3)
  assert.equal(before.components.length, 3)
  assert.equal(before.tokens.length, 3)
  assert.equal(before.experiments.length, 1)
  assert(before.excluded.some((e) => e.reason === 'development-only'))
  assert(before.excluded.some((e) => e.reason === 'symlink'))
  assert(
    !before.files.some((f) =>
      /env|credentials|node_modules|external/.test(f.path),
    ),
  )
  const report = before.screens.find((s) => s.route === '/reports/[id]')
  const button = before.components.find((c) => c.title === 'Button')
  assert(report.components.includes(button.id))
  assert(
    report.components.includes(
      before.components.find((c) => c.title === 'Navbar').id,
    ),
  )
  assert.equal(button.tokens.length, 2)
  assert.deepEqual(
    before.tokens.filter((t) => t.title === '--brand').map((t) => t.selector),
    [':root', '.dark'],
  )
  assert.deepEqual(inventory(root, before).changes, {
    added: [],
    changed: [],
    removed: [],
  })
  put(
    'components/Button.tsx',
    `export const Button=()=> <button>Salvar</button>`,
  )
  fs.unlinkSync(path.join(root, 'src/pages/old/index.tsx'))
  put('app/new/page.tsx', `export default function New(){return <h1>Novo</h1>}`)
  const after = inventory(root, before)
  assert.equal(
    after.components.find((c) => c.path === 'components/Button.tsx').id,
    button.id,
  )
  assert.deepEqual(after.changes, {
    added: ['app/new/page.tsx'],
    changed: ['components/Button.tsx'],
    removed: ['src/pages/old/index.tsx'],
  })
  assert(after.screens.every((s) => !path.isAbsolute(s.path)))
})
