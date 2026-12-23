// Keep the record ids in the document. Numeric coordinates only exist during layout.
const mapBlock = new URLSearchParams(location.search).has("block");
const mapSlices = [
  {id:"first", title:"Primeiro ensaio", color:"#3269bc"},
  {id:"later", title:"Complementos", color:"#137866"},
];
const mapHasMinimum = () => nativePlanEnabled() && linkedJourneys.some(item => item.minimum.size);
const mapUsesSlices = () => mapHasMinimum() && !rl.list.length;
let linkedJourneys = [];
function indexCanvas() {
  const oldJourney = linkedJourneys[M.focus]?.record.id;
  const oldStep = linkedJourneys[M.focus]?.steps[V.s]?.record.id;
  linkedJourneys = nativePlanData().journeys;
  paths.length = stepIntent.length = 0;
  rl.list = KB.pages.filter(p=>!p.archived && p.source==="releases" && p.sourceKey!=="none")
    .map((p,i)=>({id:p.sourceKey || p.id, title:p.title, recordId:p.id,
      description:p.summary, outcome:p.outcome, success:p.success, state:p.state,
      color:/^#[0-9a-f]{6}$/i.test(p.color) ? p.color : ["#3269bc","#137866","#b25b19","#854c9b"][i%4]}));
  for (const [j,item] of linkedJourneys.entries()) {
    const { record:r, steps, roles } = item;
    paths.push([r.title,r.summary || "",r.actor || roles[0]?.title || "Jornada",
      r.trigger,r.outcome,steps.map(({record:s})=>[null,s.title,"","",s.domain || "",s.rule,s.accept,s.tech])]);
    stepIntent.push(steps.map(({record:s})=>s.summary || ""));
    for (const [s,step] of steps.entries()) {
      for (const {record:t,minimum,primary} of step.stories) {
        const release = rl.list.find(row=>row.id===t.release || row.recordId===t.release ||
          nativePlanLinks(t).some(f=>f.target===row.recordId));
        stories8.push({...t,j,s,description:t.summary || "",minimum,primary,release:release?.id || "none"});
      }
    }
  }
  M.focus = Math.max(0,linkedJourneys.findIndex(x=>x.record.id===oldJourney));
  V.s = Math.max(0,linkedJourneys[M.focus]?.steps.findIndex(x=>x.record.id===oldStep) ?? 0);
}
function mapJourney(j=M.focus) {
  return !nativePlanEnabled() ? 'journey-'+j : linkedJourneys[j]?.record.id;
}
function mapRoute(route,params) {
  const journey = params.get('jornada');
  const index = paths.findIndex((_,i)=>mapJourney(i)===journey);
  const j = index>=0 ? index : 0;
  const item = linkedJourneys[j];
  const step = params.get("passo");
  const story = params.get("story") || "";
  const matches = item?.steps.findIndex(x => x.record.id === step &&
    (!story || x.stories.some(entry => entry.record.id === story))) ?? -1;
  const s = matches >= 0 ? matches : item?.steps.findIndex(x => x.stories.some(entry => entry.record.id === story)) ?? -1;
  const only = params.get("recorte")==="minimo";
  const selected = s >= 0 ? story : "";
  vApply({j,s:Math.max(0,s),layers:route==="camadas",level:2,selected,
    ids:only && item ? [...item.minimum] : null,label:only?"Primeiro ensaio":""});
  if (V.selected) {
    const control = [...document.querySelectorAll(V.layers ? ".vMark" : ".vRead")]
      .find(el => el.dataset.a === "v:story:" + V.selected && el.closest(".vCell")?.dataset.step === String(V.s));
    control?.focus({preventScroll:true});
    rlOpen(V.selected);
  }
  return true;
}
function mapNotify() {
  if (!isVista() || !paths.length) return;
  const journey = mapJourney();
  if (nativePlanEnabled()) Object.assign(nativePlanSelection,{journey,step:"",story:"",only:V.label==="Primeiro ensaio"});
  if (mapBlock && window.parent !== window)
    window.parent.postMessage({type:"adl:map-view",mode:V.layers?"camadas":"stories",journey},location.origin);
}
function mapBand(t) {
  return mapUsesSlices() ? mapSlices[t.minimum ? 0 : 1] : rlBy(t.release);
}
function mapLabel(t) {
  return !nativePlanEnabled() ? rlName(t.release) : mapBand(t)?.title || "Sem release";
}
function mapToggleMinimum() {
  const only = V.label === "Primeiro ensaio";
  V.ids = only ? null : [...new Set(stories8.filter(t => t.minimum).map(t => t.id))];
  V.label = only ? "" : "Primeiro ensaio";
  if (mapUsesSlices()) V.group = "release";
  vReset();
  return render();
}
function mapFilter() {
  if (mapUsesSlices()) return mapToggleMinimum();
  if (!rl.list.length) return record8("db-releases");
  return show("Releases",releases().map(r=>row("v:toggle:"+r.id,r.title,
    [r.state, mapCount(stories8.filter(t=>t.release===r.id))].filter(Boolean).join(" · "),
    V.rs.includes(r.id)?"CircleCheck":"CircleDot")).join("")+
    b("rec:db-releases",ic("Database")+"Base de Releases")+b("v:clear","Limpar filtros"));
}

function mapStatus() {
  const stories = scopedStories("all").filter(t => V.level === 0 || t.j === M.focus);
  const count = new Map();
  for (const t of new Map(stories.map(t => [t.id, t])).values()) {
    const stage = storyStage(t);
    count.set(stage, (count.get(stage) || 0) + 1);
  }
  const rows = [["all", "Todos os status", mapCount(stories)], ...storyStatusOptions()
    .filter(([id]) => count.has(id) || id === rlScope.stage)
    .map(([id, label]) => [id, label, rlCount(count.get(id) || 0)])];
  return show("Status das stories",
    '<div class="mapStatusFilters">' + rows.map(([id, label, description]) =>
      row("v:status:set:" + encodeURIComponent(id), label, description,
        id === rlScope.stage ? "CircleCheck" : "CircleDot")).join("") +
    '</div>' + (kbFind("db-stories")
      ? b("v:status:editar", ic("SlidersHorizontal") + "Editar status do projeto", "mapStatusEdit")
      : ""));
}

function mapStatusLabel(stage) {
  return '<small class="vStoryStatus" style="--story-status:' +
    storyStatusColor(stage) + '">' + esc(storyStatusName(stage)) + '</small>';
}

function mapStatusSettings() {
  const base = kbFind("db-stories");
  if (!base) return;
  const { options, counts } = storyStatusCatalog();
  const field = ({ id, label }) => {
    const used = counts.get(id);
    return '<div class="mapStatusField" data-status="' + esc(id) + '">' +
      '<input type="text" aria-label="Nome do status" required maxlength="48" value="' + esc(label) + '">' +
      (used ? '<small title="Em uso · inclui Stories arquivadas">' + rlCount(used) + '</small>' :
        '<button type="button" class="mapStatusRemove" title="Remover status" aria-label="Remover status">' +
          ic("X") + '</button>') + '</div>';
  };
  show("Status do projeto",
    '<form id="mapStatusForm"><p>As mesmas opções aparecem nas fichas, no Story Map e em Camadas.</p>' +
    '<div class="mapStatusFields">' + options.map(field).join("") + '</div>' +
    '<div class="mapStatusActions"><button type="button" class="mapStatusAdd">' + ic("Plus") +
    'Adicionar status</button><button type="submit" class="solid">Salvar</button></div>' +
    '<p class="mapStatusError" role="alert" hidden></p></form>');
  const form = $("#mapStatusForm");
  const fields = form.querySelector(".mapStatusFields");
  const error = form.querySelector(".mapStatusError");
  const save = form.querySelector('button[type="submit"]');
  function message(value) {
    error.hidden = !value;
    error.textContent = value;
  }
  form.oninput = () => message("");
  form.onclick = (e) => {
    if (save.disabled) return;
    if (e.target.closest(".mapStatusAdd")) {
      fields.insertAdjacentHTML("beforeend", field({ id: "status-" + crypto.randomUUID(), label: "" }));
      fields.lastElementChild.querySelector("input").focus();
    }
    if (e.target.closest(".mapStatusRemove")) {
      const item = e.target.closest(".mapStatusField");
      const next = item.nextElementSibling || item.previousElementSibling;
      item.remove();
      (next?.querySelector("input") || form.querySelector(".mapStatusAdd")).focus();
    }
    message("");
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const statuses = [...fields.children].map(item => ({
      id: item.dataset.status, label: item.querySelector("input").value.trim(),
    }));
    const labels = statuses.map(({ label }) => statusLabelKey(label));
    const invalid = statuses.map(({ label }) => checkStatusLabel(label)).find(Boolean);
    if (invalid || new Set(labels).size !== labels.length) {
      message(invalid || "Use nomes diferentes para cada status.");
      return;
    }
    if (kbBusy) return message("Há uma alteração em andamento. Tente novamente em instantes.");
    save.disabled = true;
    const ok = await kbSave(pages => {
      const current = pages.find(p => p.id === base.id);
      const ids = new Set(statuses.map(status => status.id));
      const removed = new Set(options.map(status => status.id).filter(id => !ids.has(id)));
      if (pages.some(p => p.source === "stories" && !p.simulated && removed.has(p.stage)))
        throw Error("Um dos status removidos está em uso. Reabra a lista e confira as Stories.");
      if (JSON.stringify(current.storyStatuses) !== JSON.stringify(base.storyStatuses))
        throw Error("Os status mudaram enquanto você editava. Reabra a lista para atualizar.");
      current.storyStatuses = statuses;
    }, () => {
      if (rlScope.stage !== "all" && !storyStatusCatalog().byId.has(rlScope.stage)) rlScope.stage = "all";
      refresh8();
      mapStatus();
    }, KB.revision, { merge: false });
    if (!ok) save.disabled = false;
  };
}

function mapCount(entries) {
  return rlCount(new Set(entries.map(t=>t.id)).size);
}
