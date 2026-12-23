import { chromium } from 'playwright-core'
import edition from '../app/metanoia/edition.json' with { type: 'json' }
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { createHash } from 'node:crypto'

const projects = JSON.parse(readFileSync((process.env.ADL_HOME || homedir()+'/.agentic-design-lab')+'/metanoia.json'))
const origins = projects.map(p=>'http://127.0.0.1:'+p.port)
const sessions = []
const browser = await chromium.launch({channel:'chrome'})

async function checkPlan(page, base, pages) {
  const active = pages.filter(record => !record.archived)
  const journeys = active.filter(record => record.source === 'journeys')
  const stories = active.filter(record => record.source === 'stories' && !record.simulated)
  const coveredSteps = new Set()
  const coveredStories = new Set()
  for (const mode of ['stories', 'camadas']) {
    for (const journey of journeys) {
      const steps = active.filter(record => record.source === 'steps' && record.parent === journey.id)
      const links = steps.flatMap((step, index) => stories
        .filter(story => story.parent === step.id || story.properties9?.some(
          field => field.type === 'relation' && field.target === step.id,
        ))
        .map(story => [String(index), story.id].join('/')))
      await page.goto(base + '/#' + mode + '?jornada=' + encodeURIComponent(journey.id))
      await page.waitForFunction(({ title, view }) =>
        document.querySelector('#vLab .vJump')?.innerText.trim() === title &&
        document.querySelector('#vHead .vOn')?.innerText.trim() === view,
      { title: journey.title, view: mode === 'stories' ? 'Mapa' : 'Camadas' })
      if (!links.length) continue
      assert.deepEqual(await page.locator('.vAxis .vStep strong').allTextContents(),
        steps.map(step => step.title), mode + ' · ' + journey.title + ' · passos')
      const drawn = await page.locator('.vMark').evaluateAll(items => items.map(item =>
        item.closest('.vCell').dataset.step + '/' + item.dataset.a.slice('v:story:'.length),
      ))
      assert.deepEqual(drawn.sort(), links.toSorted(), mode + ' · ' + journey.title + ' · stories por passo')
      for (const step of steps) coveredSteps.add(step.id)
      for (const link of links) coveredStories.add(link.split('/')[1])
    }
  }
  return { journeys: journeys.length, steps: coveredSteps.size, stories: coveredStories.size }
}

async function checkStoryDrawer(page, base, pages) {
  const active = pages.filter(p => !p.archived && !p.simulated);
  const byId = new Map(active.map(p => [p.id, p]));
  const story = active.findLast(p => p.source === 'stories' &&
    byId.get(p.parent)?.source === 'steps' && byId.get(byId.get(p.parent).parent)?.source === 'journeys');
  if (!story) return;
  const step = byId.get(story.parent);
  const steps = active.filter(p => p.source === "steps" && p.parent === step.parent);
  const stepIndex = steps.findIndex(p => p.id === step.id);
  const query = new URLSearchParams({ jornada: step.parent, passo: step.id, story: story.id });
  const originalViewport = page.viewportSize();
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 800 });
    for (const mode of ['stories', 'camadas']) {
      const route = '#' + mode + '?' + query + (width === 1280 ? '&leitura=1' : '');
      await page.goto(base + '/' + route);
      // A reused Story has a control in each step. Follow the requested occurrence.
      const cell = page.locator('.vCell[data-step="' + stepIndex + '"]');
      const open = cell.locator((mode === 'stories' ? '.vRead' : '.vMark') +
        '[data-a="v:story:' + story.id + '"][aria-pressed="true"]');
      await open.waitFor({ state: 'attached' });
      await page.locator('#vLab').waitFor();
      assert.equal(await page.locator('.planMain, [data-a="v:reading"]').count(), 0);
      const drawer = page.getByRole('complementary', { name: 'Editar registro' });
      const rule = drawer.getByRole('textbox', { name: 'Regra', exact: true });
      const accept = drawer.getByRole('textbox', { name: 'Exemplo de aceite', exact: true });
      const props = drawer.getByText('Propriedades', { exact: true });
      assert.ok((await rule.boundingBox()).y < (await accept.boundingBox()).y);
      assert.ok((await accept.boundingBox()).y < (await props.boundingBox()).y);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'rDrawer');
      for (const label of ['Status', 'Release', 'Passo']) {
        const select = drawer.getByRole('combobox', { name: label, exact: true });
        assert.equal(await select.evaluate(el => el.form?.id), 'rForm');
      }
      assert.equal(await drawer.locator('.rStepPath').textContent(),
        await drawer.getByRole('combobox', { name: 'Passo', exact: true }).evaluate(el => el.selectedOptions[0].textContent));
      if (width === 1280) {
        const selected = await open.boundingBox();
        const pane = await drawer.boundingBox();
        assert.ok(selected && pane && selected.x + selected.width <= pane.x);
        assert.ok(selected.y >= 0 && selected.y + selected.height <= 800);
      } else {
        const path = drawer.getByRole('navigation', { name: 'Passos da jornada' });
        const selected = path.locator('[aria-current="step"]');
        const frame = await path.boundingBox();
        const item = await selected.boundingBox();
        assert.match(await selected.textContent(), new RegExp(step.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
        assert.ok(frame && item && item.x >= frame.x - 2 && item.x + item.width <= frame.x + frame.width + 2);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      }
      await page.keyboard.press('Escape');
      await drawer.waitFor({ state: 'detached' });
      assert.ok(!new URL(page.url()).hash.includes('leitura='));
      assert.equal(await page.locator('#vHead .vOn').innerText(), mode === 'stories' ? 'Mapa' : 'Camadas');
      assert.equal(await open.evaluate(el => el === document.activeElement), true);
    }
  }
  if (originalViewport) await page.setViewportSize(originalViewport);
  console.log('Ficha da Story · Story Map e Camadas em 1280 e 390 px');
}

async function checkReleaseFilter(page, base, pages) {
  const releases = pages.filter(p => p.source === 'releases' && !p.archived && p.sourceKey !== 'none').slice(-2)
  if (!releases.length) return
  const original = page.viewportSize()
  const journey = pages.find(p => p.source === 'journeys' && !p.archived).id
  const trigger = page.locator('#vHead [data-a="v:release"]')
  for (const layers of [true, false]) {
    for (let count = 1; count <= releases.length; count++) {
      const selected = releases.slice(0, count)
      const recorte = {journey, layers, level: 2, group: 'release', releases: selected.map(p => p.sourceKey || p.id)}
      await page.goto(base + '/#recorte=' + encodeURIComponent(JSON.stringify(recorte)))
      const label = count === 1 ? selected[0].title : count + ' releases'
      await page.waitForFunction(expected => document.querySelector('#vHead [data-a="v:release"]')?.textContent.trim() === expected, label)
      for (const release of selected) assert.ok((await trigger.getAttribute('title')).includes(release.title))
      for (const width of [320, 390, 615, 950, 1280]) {
        await page.setViewportSize({width, height: 768})
        const controls = await page.locator('#vHead .vViews, #vHead .vOptions button:visible').evaluateAll(items =>
          items.map(el => el.getBoundingClientRect().toJSON()))
        for (const [i, rect] of controls.entries()) {
          assert.ok(rect.x >= 0 && rect.right <= width + 1, 'Controle fora da tela em ' + width)
          for (const other of controls.slice(0, i))
            assert.ok(rect.left >= other.right || other.left >= rect.right || rect.top >= other.bottom || other.top >= rect.bottom, 'Controles sobrepostos em ' + width)
        }
      }
      await trigger.click()
      for (const release of selected)
        await page.locator('dialog[open] [data-a="v:toggle:' + (release.sourceKey || release.id) + '"]').getByText(release.title, {exact:true}).first().waitFor()
      await page.keyboard.press('Escape')
    }
  }
  await page.setViewportSize(original)
}

async function checkStoryStatus(page, base, pages) {
  const journey = pages.find(p => p.source === 'journeys' && !p.archived);
  if (!journey) return;
  const labels = new Map([
    ['status-todo', 'A fazer'], ['status-doing', 'Em andamento'],
    ['status-review', 'Em revisão'], ['status-done', 'Concluída'],
    ...(pages.find(p => p.id === 'db-stories')?.storyStatuses || []).map(status => [status.id, status.label]),
  ]);
  const byId = new Map(pages.map(p => [p.id, p]));
  for (const mode of ['stories', 'camadas']) {
    await page.goto(base + '/#' + mode + '?jornada=' + encodeURIComponent(journey.id));
    const trigger = page.getByRole('button', { name: 'Filtrar por status', exact: true });
    await trigger.waitFor();
    const ids = new Set(await page.locator('.vMark').evaluateAll(items =>
      items.map(item => item.dataset.a.slice('v:story:'.length))));
    const expected = new Map([['Todos os status', ids.size]]);
    for (const id of ids) {
      const stage = byId.get(id).stage || '';
      const label = stage ? labels.get(stage) || stage : 'Sem status';
      expected.set(label, (expected.get(label) || 0) + 1);
    }
    await trigger.click();
    const filter = page.locator('dialog[open] .mapStatusFilters');
    const actual = await filter.locator('.row').evaluateAll(rows => rows.map(row =>
      [row.querySelector('b').textContent, parseInt(row.querySelector('small').textContent)]));
    assert.deepEqual(actual.toSorted(), [...expected].toSorted(), mode + ' · status do recorte');
    await page.locator('dialog[open]').getByRole('button', { name: 'Fechar', exact: true }).click();
  }
  console.log('Story Map e Camadas · filtro de status do projeto conferido');
}

async function checkProperties(page, base, pages) {
  const groups = new Map()
  for (const record of pages.filter(record => !record.archived)) {
    const fields = new Map()
    for (const field of record.properties9 || []) {
      const key = field.name.trim().replace(/\s+/g, ' ').normalize('NFC').toLocaleLowerCase('pt-BR')
      if (!fields.has(key)) fields.set(key, [])
      fields.get(key).push(field)
    }
    const ordered = [...fields.values()]
    if (ordered.some(items => items.length > 1)) {
      const kind = record.source || record.kind
      if (!groups.has(kind)) groups.set(kind, [record, ordered])
    }
  }
  for (const [record, expected] of groups.values()) {
    await page.goto(base + '/#p/' + encodeURIComponent(record.id))
    const host = page.locator('[data-object9=' + JSON.stringify(record.id) + ']')
    await host.locator('.o9field').first().waitFor({state:'attached'})
    const actual = await host.locator('.o9field').evaluateAll(fields => fields.map(field => [
      field.querySelector('.o9label').value,
      field.querySelectorAll('.o9valueList > .o9item').length,
    ]))
    assert.deepEqual(actual, expected.map(fields => [fields[0].name, fields.length]), record.title)
  }
  return groups.size
}

try {
  let reference
  for (const [i,base] of origins.entries()) {
    const proj = projects[i]
    const session = await fetch(base+'/api/lab/session',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:'{}'})
    assert.ok(session.ok)
    const cookie = session.headers.getSetCookie()[0].split(';')[0]
    const get = async (path,token=cookie)=>fetch(base+path,{headers:{Cookie:token,Origin:base}})
    assert.equal((await fetch(base+'/api/lab/pages')).status,401)
    assert.equal((await fetch(base+'/api/lab/session',{method:'POST',headers:{Origin:'http://127.0.0.1:1'}})).status,403)
    const state = await (await get('/api/lab/pages')).json()
    const doc = state.pages.find(p=>p.id==='produto').docId
    assert.ok(doc)
    sessions.push({cookie,doc,get})
    const version = await (await get('/version')).json()
    assert.equal(version.project,proj.id)
    const digest = createHash('sha256')
    const html = await (await get('/')).text()
    digest.update(html)
    for(const [,src] of html.matchAll(/(?:src|href)="\/?([^"]+\.(?:js|css))"/g)){
      const r=await get('/'+src)
      assert.ok(r.ok,src)
      // Only the per-database namespace varies. Compare the whole script apart from that literal.
      if (src === 'workspace-storage.js') {
        const code=await r.text()
        assert.match(code,/localStorage.getItem\("(?:adl\.[0-9a-f]{24}\.)?" \+ key\)/)
        digest.update(code.replaceAll(/"adl\.[0-9a-f]{24}\."/g,'""'))
      } else digest.update(await r.bytes())
    }
    digest.update(await (await get('/lab-editor.html')).bytes())
    const signature=[version.version,digest.digest('hex')]
    reference ??=signature
    assert.deepEqual(signature,reference)
    const p=await browser.newPage()
    const errors=[]
    p.on('pageerror',e=>{errors.push(e.message);console.log(proj.id,e.stack?.slice(0,460))})
    p.on('response',r=>{if(r.status()>=400)console.log('HTTP',r.status(),r.url().split('?')[0])})
    p.setDefaultTimeout(8000)
    for(const hash of ['p/produto','p/visao','stories','camadas','p/marca','p/investigacoes','mesa']) {
      if (hash==='p/visao' && !state.pages.some(x=>x.id==='visao')) continue
      await p.goto(base+'/index.html?check='+hash.split('/').pop()+'#'+hash)
      await p.waitForFunction(()=>document.querySelector('header nav') && document.querySelector('main')?.innerText.trim().length>5)
      if(hash==='p/visao') await p.frameLocator('iframe.kbEditor').first().locator('[contenteditable=true]').first().waitFor({state:'attached'})
      if (['stories','camadas'].includes(hash) &&
          state.pages.some(x=>x.source==='journeys' && !x.archived)) {
        await p.locator('#vLab .vJump').waitFor()
        const mode=await p.locator('#vHead .vOn').innerText()
        assert.equal(mode.trim(),hash==='stories'?'Mapa':'Camadas')
        const name=(await p.locator('#vLab .vJump').innerText()).trim()
        assert.ok(state.pages.some(x=>x.source==='journeys' && x.title===name && !x.archived),
          'A jornada exibida deve vir da base ativa do projeto')
      }
      const text=await p.locator('main').innerText()
      if (proj.id !== edition.legacyId) assert.doesNotMatch(text,new RegExp(edition.isolationLabel + '|Da fala ao relatório|Pesquisa essencial', 'i'),hash+' exibe dados indevidos')
      assert.deepEqual(errors,[])
    }
    if (state.pages.some(x=>x.source==='journeys' && !x.archived)) {
      const counts = await checkPlan(p, base, state.pages)
      console.log(proj.id, 'Mapa e Camadas', counts)
      await checkReleaseFilter(p, base, state.pages)
      await checkStoryStatus(p, base, state.pages)
      await checkStoryDrawer(p, base, state.pages)
    }
    const flowPage = state.pages.find(x => x.kind === 'Fluxo de jornadas' && !x.archived)
    if (flowPage) {
      await p.goto(base + '/#p/' + flowPage.id)
      await p.locator('.wsStudio').waitFor()
      await p.locator('.wsNavigator select').selectOption('')
      await p.locator('[data-ws-view=flow]').click()
      await p.locator('.wsFlowCanvas .exStage').waitFor()
      const active = state.pages.filter(x => !x.archived)
      const journeys = active.filter(x => x.area === 'records' && x.source === 'journeys')
      const journeyIds = new Set(journeys.map(x => x.id))
      assert.equal(await p.locator('.exLane').count(), journeys.length)
      assert.equal(await p.locator('.exStep').count(),
        active.filter(x => x.source === 'steps' && journeyIds.has(x.parent)).length)
      await p.locator('[data-ws-view=preview]').click()
      assert.equal(await p.locator('.wsList [data-ws-screen]').count(),
        active.filter(x => x.source === 'screens').length)
    }
    await p.goto(base + '/#mesa')
    await p.locator('.exMesa [data-mesa-mode=gallery]').waitFor()
    const mesaKeys = () => p.locator('.exMesa [data-ex-pin]').evaluateAll(
      elements => elements.map(el => el.dataset.exPin).sort())
    const galleryKeys = await mesaKeys()
    await p.locator('.exMesa [data-mesa-mode=canvas]').click()
    assert.deepEqual(await mesaKeys(), galleryKeys)
    const screensWithDesign = state.pages.filter(x => x.source === 'screens' && !x.archived &&
      x.properties9?.some(field => field.id === 'redesign-current' && field.type === 'relation'))
    if (screensWithDesign.length) {
      const screen = screensWithDesign[0]
      const comparison = '/#interface/' + screen.id + '/comparar'
      await p.goto(base + comparison)
      await p.locator('.wsCompareGrid img').nth(1).waitFor()
      await p.locator('[data-ws-zoom=in]').click()
      assert.deepEqual(await p.locator('.wsCompareGrid [data-zoom-frame]').evaluateAll(items =>
        items.map(el => Number(el.dataset.zoom))), [1.25, 1.25])
      await p.locator('[data-ws-view=tree]').click()
      await p.locator('.ivTree .exStage').waitFor()
      assert.ok(await p.locator('.ivGraph [data-version-node]').count() >= 3)
      assert.ok(await p.locator('.ivNodeActive').evaluate(node => {
        const item = node.getBoundingClientRect(), stage = node.closest('.exStage').getBoundingClientRect()
        return item.left >= stage.left && item.right <= stage.right && item.top >= stage.top && item.bottom <= stage.bottom
      }))
      await p.locator('[data-ws-view=preview]').click()
      const properties = p.locator('.wsProperties')
      assert.equal(await properties.evaluate(el => el.open), false)
      await properties.locator(':scope > summary').click()
      assert.equal(await properties.evaluate(el => el.open), true)
      console.log(proj.id, screensWithDesign.length, 'interfaces com redesign vinculado')
    }
    const propertySurfaces = await checkProperties(p, base, state.pages)
    console.log(proj.id, propertySurfaces, 'tipos de ficha com propriedades agrupadas')
    assert.deepEqual(errors,[])
    await p.close()
    console.log(proj.id,signature[0],state.pages.length,'registros · UI e editor conferidos')
  }
  for(const a of sessions) for(const b of sessions) if(a!==b){
    const wrong=a.cookie.split('=')[0]+'='+b.cookie.split('=').slice(1).join('=')
    assert.equal((await a.get('/api/lab/pages',wrong)).status,401)
    assert.ok([403,404].includes((await a.get('/api/docs/'+b.doc+'/markdown')).status))
  }
  console.log('Mesmos arquivos e versão. Sessões e documentos isolados.')
} finally { await browser.close() }
