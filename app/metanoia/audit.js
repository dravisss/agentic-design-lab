let auditInspectorOrigin = null;
let auditDrawerOrigin = null;
let auditRecordRoute = null;

function auditCopy(url = location.href) {
  const fallback = () => show("Copiar link", '<input aria-label="Endereço do objeto" readonly value="' + esc(url) + '">');
  if (!navigator.clipboard) return fallback();
  navigator.clipboard.writeText(url).then(() => liveNotice("Link copiado."), fallback);
}

function auditPageIntro(p) {
  const byPage = {
    produto: ["Planeje o produto", "Acompanhe jornadas, regras e releases. Experiência e Arquitetura organizam o trabalho planejado."],
    marca: ["Desenhe as soluções", "Consulte marca, decisões de interface e referências técnicas. Os vínculos levam às jornadas e aos registros do Produto."],
    experiencia: ["Experiência no Produto", "Acompanhe o planejamento da experiência. A página de Design reúne os estudos que fundamentam esse trabalho.", "journeys", "Experiência no Design"],
    journeys: ["Experiência no Design", "Consulte estudos e referências de interface. As jornadas vinculadas continuam no recorte de planejamento do Produto.", "experiencia", "Experiência no Produto"],
    arquitetura: ["Arquitetura no Produto", "Acompanhe dependências e decisões no plano. Em Design, consulte os diagramas e estudos técnicos.", "arch", "Arquitetura no Design"],
    arch: ["Arquitetura no Design", "Consulte diagramas e estudos técnicos. A página do Produto reúne implicações para o planejamento.", "arquitetura", "Arquitetura no Produto"],
    investigacoes: ["Consulte o acervo", "Encontre investigações e seus materiais de referência. Na Mesa, você trabalha uma pergunta e compara materiais lado a lado."],
  };
  const role = byPage[p.id];
  return role ? '<div class="audit-area"><p><strong>' + role[0] + "</strong> " + role[1] + "</p>" +
    (role[2] ? '<a href="#p/' + role[2] + '">' + role[3] + "</a>" : "") + "</div>" : "";
}

function auditSelectBlock(el) {
  if (!el || el.parentElement.querySelector(".audit-selected") === el) return;
  el.parentElement.querySelector(".audit-selected")?.classList.remove("audit-selected");
  el.classList.add("audit-selected");
}
for (const type of ["focusin", "pointerdown"]) {
  document.addEventListener(type, (e) => {
    const block = e.target.closest?.("#kbBlocks > .kbBlock");
    if (block) auditSelectBlock(block);
  });
}

function auditObjectRoute(id) {
  return "#p/" + encodeURIComponent(id);
}

function auditRememberOrigin(el) {
  if (!el) return null;
  return { el, action: el.dataset.a };
}
function auditRestoreOrigin(origin, fallback) {
  const target = origin?.el.isConnected && origin.el.getClientRects().length
    ? origin.el
    : (origin?.action && Array.from(document.querySelectorAll("[data-a]")).find(
        el => el.dataset.a === origin.action && el.getClientRects().length,
      )) || fallback;
  target?.focus({ preventScroll: true });
}

function auditViewURL() {
  return vShare(vSnapshot());
}
function auditSyncView() {
  if (isVista() && !$("#rDrawer") && !document.documentElement.classList.contains("embedded8"))
    history.replaceState(null, "", auditViewURL());
}
function auditFocusStory() {
  const title = $("#inspect .stLead h2");
  if (title) {
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }
}
function auditStoryOpened(id) {
  const el = document.activeElement;
  if (!$("#inspect")?.contains(el)) {
    const fallback = Array.from(document.querySelectorAll("[data-a]")).find(
      node => node.dataset.a === "v:story:" + id && node.getClientRects().length,
    );
    if (el?.dataset.a || !auditInspectorOrigin)
      auditInspectorOrigin = auditRememberOrigin(el?.dataset.a ? el : fallback);
  }
  if ($("#inspect .stTop")) {
    $("#inspect").setAttribute("aria-label", "Ficha da story");
    $("#inspect").setAttribute("role", "region");
  }
  auditSyncView();
  auditFocusStory();
}

function projectPicker() {
  const current = esc(D.runtime.label);
  const review = location.hostname.endsWith("-rev.localhost") || Number(location.port) === D.runtime.port + 1;
  const links = D.runtime.projects.map(({id,label,port,origin}) =>
    id === D.runtime.id ? '<span aria-current="true">' + esc(label) + ic("Check") + '</span>' :
    '<a href="' + esc(origin || "http://127.0.0.1:" + (port + Number(review))) + '/#p/produto">' + esc(label) + ic("ArrowRight") + '</a>'
  ).join("");
  return '<button class="projectPick" popovertarget="projectList" aria-label="Trocar projeto · ' + current +
    '" title="Trocar projeto"><strong>' + current + '</strong>' + ic("ChevronDown") +
    '</button><div popover id="projectList"><small>Projetos</small>' + links + '</div>';
}
function auditLayers() {
  const steps = paths[M.focus][5];
  const stories = scopedStories();
  const ts = stories.filter(t => t.j === M.focus);
  if (!ts.length) {
    const otherJourneys = nativePlanEnabled() && rlScope.stage !== "all" && stories.length;
    return '<section class="audit-layers">' +
      h(otherJourneys ? "Nenhuma story com esse status nesta jornada" : "Nenhuma story neste recorte") +
      (otherJourneys ? b("v:l:0", "Ver em outras jornadas", "solid") : b("v:clear", "Limpar filtros", "solid")) +
      "</section>";
  }
  return '<section class="audit-layers" aria-label="Camadas" style="--cols:' + steps.length + '"><div class="layerCanvas"><div class="layerSteps">' +
    steps.map((u,s)=>b("v:step:"+s,esc(u[1]),s===V.s?"isStep":"")).join("") + '</div>' +
    vGroups().map(r=>{
      const slice=ts.filter(t=>vKey(t)===r.id);
      const name=(!nativePlanEnabled() && V.group==="release" && r.id!=="none" ? rlName(r.id)+" · ":"")+r.title;
      return '<div class="layerRow" style="--tone:'+esc(r.color)+'">' +
        b("v:row:"+r.id,esc(name)+"<small>"+mapCount(slice)+"</small>","layerName") +
        '<div class="layerPlate">'+steps.map((u,s)=>{
          const n=slice.filter(t=>t.s===s).length;
          return b("v:cell:"+r.id+":"+s,'<i aria-hidden="true">'+ '<em></em>'.repeat(Math.min(10,n))+
            '</i><span>'+(n||"–")+'</span>',s===V.s?"isStep":"",name+" · "+u[1]+" · "+rlCount(n));
        }).join("")+"</div></div>";
    }).join("")+"</div></section>";
}

function auditActivitySlot() {
  return '<div class="audit-activity" aria-live="polite"><p>Carregando atividade…</p></div>';
}

function auditOpenActivity(p) {
  if (!p?.docId) return;
  panel9("Autoria e atividade", auditActivitySlot());
  auditActivities($("dialog"), p);
}

function auditActivities(root, p) {
  const slot = root.querySelector(".audit-activity");
  if (!slot || !p?.docId || slot.dataset.key === p.id + ":" + KB.revision) return;
  slot.dataset.key = p.id + ":" + KB.revision;
  const humanType = "Alteração aplicada";
  fetch("/api/lab/activity/" + encodeURIComponent(p.id))
    .then(r => { if (!r.ok) throw Error(); return r.json(); })
    .then(({ entries }) => {
      if (!slot.isConnected) return;
      const rows = [...entries];
      const choice = p.source === "rounds" && Object.values(D.choices).includes(p.sourceKey);
      if (choice) rows.push({ type: "Escolha registrada", author: "Acervo Projeto" });
      if (p.id === LIVE_ID) {
        for (const event of (live?.history || []).slice(0, 4)) {
          const type = event.action === "Exemplo de aceite sugerido" ? "Proposta de agente" :
            /^Sugestão (aceita|rejeitada)$/.test(event.action) ? "Escolha registrada" : humanType;
          rows.push({ type, author: event.author, at: event.at, detail: event.action });
        }
      }
      rows.sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
      slot.innerHTML = rows.length ?
        "<ul>" + rows.map(row => '<li><strong>' + esc(row.type || humanType) +
          "</strong><span>" + esc(row.author || "Autoria indisponível") +
          (row.detail ? " · " + esc(row.detail) : "") +
          (row.at ? " · " + esc(new Date(row.at).toLocaleString("pt-BR")) : "") +
          "</span></li>").join("") + "</ul>" :
        "<p>Nenhuma alteração registrada neste objeto.</p>";
    })
    .catch(() => { if (slot.isConnected) slot.innerHTML = "<p>Atividade indisponível.</p>"; });
}

document.addEventListener("pointerdown", () => {
  document.documentElement.setAttribute("data-pointer", "");
}, true);
document.addEventListener("keydown", () => {
  document.documentElement.removeAttribute("data-pointer");
}, true);
