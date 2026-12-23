// Loaded on demand so opening a Story never waits on the memory index.
const field = (name, label, kind = 'textarea', required = true) =>
  '<label>' + label + (kind === 'textarea' ? '<textarea rows="2"' : '<input type="' + kind + '"') +
  ' name="' + name + '"' + (required ? ' required' : '') + (kind === 'textarea' ? '></textarea>' : '>') + '</label>'
const e = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c])
const date = value => new Date(value).toLocaleString('pt-BR', { dateStyle:'short', timeStyle:'short' })
const link = page => '<a href="#p/' + encodeURIComponent(page.id) + '">' + e(page.title) + '</a>'
const options = pages => pages.map(x => '<option value="' + e(x.id) + '">' + e(x.title) + '</option>').join('')
const status = {accepted:'Aceita', rejected:'Recusada', returned:'Devolvida', pending:'Aguardando revisão'}

async function api(url, body) {
  const r = await fetch(url, body ? {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)} : {})
  const data = await r.json()
  if (!r.ok) throw Error(data.error || 'Não foi possível abrir a memória.')
  return data
}
function observations(p) {
  return p.observations.map(x =>
    '<details><summary>' + e(x.observed) + '</summary><small>' + e(x.author) + ' · ' + date(x.at) +
    ' · ' + e(x.commit) + '</small><p>' + link(x.source) + ' · versão ' + e(x.source.version.slice(0,8)) +
    '</p>' + (x.excerpt ? '<blockquote>'+e(x.excerpt)+'</blockquote>' : '') +
    '<pre>' + e(x.source.markdown) + '</pre></details>').join('')
}
function review(p) {
  return '<details><summary>Responder à proposta</summary><form data-id="'+e(p.id)+'">' +
    '<label>Resposta<select name="action"><option value="accepted">Aceitar</option><option value="returned">Devolver</option><option value="rejected">Recusar</option></select></label>' +
    field('decision','Decisão') + field('reason','Justificativa') + field('validFrom','Válida desde','datetime-local') +
    field('next','Próxima ação (opcional)','textarea',false) + '<small>A decisão fica registrada sem alterar a regra ou o aceite automaticamente.</small><button>Registrar resposta</button></form></details>'
}
function proposal(context) {
  if (!context.topics.some(t=>context.sources.some(s=>s.id!==t.id)))
    return '<p>Para propor uma mudança, conecte à Story uma página de decisão e uma prova distinta.</p>'
  return '<details><summary>Registrar uma divergência</summary><form data-id="new"><label>Decisão a revisar<select name="topicId">' +
    options(context.topics) + '</select></label><label>Prova a compartilhar<select name="proof"></select></label>' +
    '<details><summary>Conferir a cópia integral da prova</summary><pre data-proof></pre></details>' +
    field('observed','O que aconteceu?') + field('commit','Versão ou execução','text') +
    field('proposal','Mudança proposta') +
    '<details><summary>Extrair trecho de uma nota privada</summary>' +
    '<label>Rascunho só nesta aba<textarea data-local rows="4" autocomplete="off" spellcheck="false"></textarea></label>' +
    '<button type="button" data-select>Usar seleção</button><small data-hint>Selecione somente a frase a compartilhar.</small></details>' +
    field('excerpt','Trecho que será enviado (opcional)','textarea',false) +
    '<small>Use apenas informações públicas. A equipe receberá a prova completa e o trecho informado. Mantenha notas privadas fora deste formulário.</small><button>Enviar para revisão</button></form></details>'
}
class StoryMemory extends HTMLElement {
  connectedCallback() {
    const id = this.closest('#rDrawer').dataset.id
    this.url = '/api/lab/wiki/stories/' + encodeURIComponent(id)
    this.innerHTML = '<details><summary>Decisões e evidências</summary><div></div><p role="status"></p></details>'
    this.main = this.querySelector('div')
    this.feedback = this.querySelector('[role=status]')
    this.firstChild.ontoggle = () => { if(this.firstChild.open && !this.main.childElementCount) this.load() }
    this.onsubmit = ev => {
      ev.preventDefault()
      const form = ev.target
      const data = Object.fromEntries(new FormData(form))
      if (!form.dataset.id) return this.load(data)
      this.submitMemory(form, data)
    }
  }
  async load(filter = {}) {
    this.feedback.textContent = 'Consultando…'
    const query = new URLSearchParams()
    for (const [key,value] of Object.entries(filter)) if(value) query.set(key,new Date(value).toISOString())
    try {
      const context = await api(this.url)
      const m = query.size ? await api(this.url+'/memory?'+query) : context.memory
      this.model = m
      const byId = new Map(m.proposals.map(p=>[p.id,p]))
      const current = m.current
      this.main.innerHTML =
        '<form class="memoryDates"><details '+(query.size?'open':'')+'><summary>Consultar outra data</summary>' +
        field('at','O que valia em','datetime-local',false)+field('knownAt','Com registros até','datetime-local',false)+
        '<button>Consultar</button> <button type="reset">Hoje</button></details></form>' +
        (current ? '<article><small>Em vigor desde '+date(current.validFrom)+'</small><strong>'+e(current.decision)+'</strong><p>'+e(current.reason)+'</p>' +
        (current.next ? '<p>Próxima ação · '+e(current.next)+'</p>' : '') + '</article>' : '<p>Sem decisão em vigor nesta consulta.</p>') +
        m.proposals.filter(p=>p.status==='pending').map(p=>'<article><small>Em revisão · '+link(p.topic)+'</small><strong>'+e(p.proposal)+'</strong>'+observations(p)+(m.canDecide&&!query.size?review(p):'')+'</article>').join('') +
        (m.history.length ? '<details><summary>Histórico ('+m.history.length+')</summary>'+[...m.history].reverse().map(h=>{
          const p=byId.get(h.proposalId)
          return '<article><small>'+status[h.action]+' · '+date(h.recordedAt)+' · '+e(h.author)+'</small><strong>'+e(h.decision)+'</strong><p>'+e(h.reason)+'</p><p>'+link(p.topic)+' · '+e(p.proposal)+'</p>'+observations(p)+'</article>'
        }).join('')+'</details>':'') +
        (m.impacts.length ? '<details><summary>Revisar possíveis impactos</summary>'+m.impacts.map(p=>'<p>'+link(p)+'</p>').join('')+'</details>' : '') +
        (query.size ? '' : proposal(context))
      const dates=this.querySelector('.memoryDates')
      for(const k of ['at','knownAt']) dates.elements[k].value=filter[k]||''
      dates.onreset=()=>this.load()
      this.feedback.textContent=''
      const f=this.querySelector('[data-id="new"]')
      if (!f) return
      const {topicId,proof,excerpt}=f.elements
      excerpt.maxLength=800
      const note=f.querySelector('[data-local]')
      f.querySelector('[data-select]').onclick=()=>{
        const selected=note.value.slice(note.selectionStart,note.selectionEnd).trim()
        const hint=f.querySelector('[data-hint]')
        if (!selected || selected.length>800) {
          hint.textContent='Selecione de 1 a 800 caracteres.'
          return
        }
        excerpt.value=selected
        hint.textContent='Revise o trecho abaixo antes de enviar. O rascunho permanece nesta aba.'
        excerpt.focus()
      }
      const audience=document.createElement('small')
      audience.textContent='Destino · memória da Story “'+m.story.title+'” no projeto '+m.project+'. Acesso para quem pode consultar a Story e as fontes.'
      excerpt.after(audience)
      proof.onchange=async()=>{
        const key=proof.value
        this.source=null
        const pre=f.querySelector('[data-proof]')
        pre.textContent='Carregando…'
        try {
          const s=await api(this.url+'/sources/'+encodeURIComponent(key))
          if(proof.value!==key) return
          pre.textContent=s.truncated?'A prova excede o limite. Escolha uma fonte menor.':s.markdown
          if(!s.truncated)this.source={id:key,version:s.version}
        }catch(err){pre.textContent=err.message}
      }
      topicId.onchange=()=>{
        proof.innerHTML=options(context.sources.filter(s=>s.id!==topicId.value))
        if(proof.value)proof.onchange()
      }
      topicId.onchange()
    }catch(err){this.feedback.textContent=err.message}
  }
  async submitMemory(form,data) {
    const button=form.querySelector('button')
    if(button.disabled)return
    button.disabled=true
    try{
      if(form.dataset.id==='new'){
        if(!this.source || this.source.id!==data.proof)throw Error('Confira uma prova válida antes de enviar.')
        delete data.proof
        Object.assign(data,{action:'propose',source:this.source})
      }else{
        data.proposalId=form.dataset.id
        data.validFrom=new Date(data.validFrom).toISOString()
      }
      const {project,revision}=this.model
      const key=JSON.stringify({...data,revision})
      if(this.lastKey!==key){this.lastKey=key;this.requestId=crypto.randomUUID()}
      const result=await api(this.url+'/memory',{project,revision,requestId:this.requestId,...data})
      if(KB.revision===revision && result.revision===revision+1) KB.revision=result.revision
      await this.load()
    }catch(err){this.feedback.textContent=err.message;button.disabled=false}
  }
}
customElements.define('adl-story-memory',StoryMemory)
