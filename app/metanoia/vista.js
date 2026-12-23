import {
  V, indexCanvas, linkedJourneys, mapBand, mapBlock, mapCount, mapHasMinimum,
  mapJourney, mapLabel, mapSlices, mapStatus, mapStatusLabel, mapStatusSettings, mapUsesSlices,
} from './canvas.js'

function isVista() {
  return pos.p === "map" && ["stories", "camadas"].includes(viewMode);
}
function vSnapshot() {
  return {
    ids: V.ids,
    label: V.label,
    releases: V.rs,
    journey:mapJourney(),
    j: M.focus,
    s: V.s,
    layers: V.layers,
    perspective: V.perspective,
    level: V.level,
    group: V.group,
    stage: rlScope.stage,
    scope: rlScope.id,
    sum: rlScope.sum,
    selected: V.selected,
  };
}
function vShare(s) {
  return location.origin + "/#recorte=" + encodeURIComponent(JSON.stringify(s));
}
function vReset() {
  V.alt = { x: 0, y: 0 };
  V.camera = { x: 0, y: 0, z: 1 };
  V.open = "";
  V.selected = "";
  V.pin = null;
}
function vStoryStage(id) {
  if (!nativePlanEnabled()) return rlModes.includes(id) ? id : "all";
  if (storyStatusCatalog().byId.has(id)) return id;
  // Older shared links used this label for Stories with no selection.
  return id === "Sem revisão" ? "" : "all";
}
const vStatusBand = (id) => "state-" + encodeURIComponent(id);
function vApply(o) {
  if ($("dialog").open) $("dialog").close();
  vReset();
  V.rs = Array.isArray(o.releases) ? [...new Set(o.releases.filter((x) => rlBy(x)))] : [];
  V.ids = Array.isArray(o.ids) ? o.ids : null;
  V.label = String(o.label || "").slice(0, 100);
  V.layers = !!o.layers;
  V.perspective = !!o.perspective;
  V.level = [0, 1, 2, 3, 4].includes(o.level) ? o.level : 2;
  V.group = ["release", "free", "state"].includes(o.group)
    ? o.group
    : "release";
  rlScope = {
    id: rlBy(o.scope) ? o.scope : "all",
    stage: vStoryStage(o.stage),
    sum: !!o.sum,
  };
  const ts = scopedStories();
  const stable = paths.findIndex((_,i)=>mapJourney(i)===o.journey);
  M.focus = stable>=0 ? stable : Number.isInteger(o.j) && paths[o.j] ? o.j : ts[0]?.j || 0;
  V.s = ts.some((t) => t.j === M.focus && t.s === o.s)
    ? +o.s
    : ts.find((t) => t.j === M.focus)?.s || 0;
  V.selected = ts.some((t) => t.id === o.selected) ? o.selected : "";
  viewMode = "stories";
  pos.p = "map";
  render();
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

function vRoute() {
  if (!paths.length) {
    if (!location.hash || location.hash.startsWith("#p/")) return false;
    if (/^#(recorte=|story|stories|camadas|500|panorama|investigar|pagina|experiencia)/.test(location.hash)) { pos.p = "map"; render(); return true; }
    return false;
  }
  const h = location.hash.slice(1);
  if (/^(stories|camadas)(\?|$)/.test(h) && (mapBlock || h.includes("?jornada="))) {
    const [route,query] = h.split("?");
    return mapRoute(route,new URLSearchParams(query));
  }
  if (["story", "pagina", "experiencia", ""].includes(h)) {
    if (h === "experiencia") {
      daState.tab = "journeys";
      pos.p = "design";
      render();
      return true;
    }
    vApply({ j: 0, s: 2, level: 2, selected: LIVE_ID });
    rlOpen(LIVE_ID);
    if (h === "pagina") act("live");
    return true;
  }
  if (h.startsWith("recorte=")) {
    try {
      const state = JSON.parse(decodeURIComponent(h.slice(8)));
      vApply(state);
      if (V.selected) rlOpen(V.selected);
      return true;
    } catch {}
  }
  if (
    [
      "",
      "stories",
      "500",
      "camadas",
      "camadas-500",
      "panorama",
      "panorama-500",
      "investigar",
      "investigar-500",
    ].includes(h)
  ) {
    vApply({
      layers: h.startsWith("camadas"),
      level: h.startsWith("panorama") ? 0 : 2,
      j: 0,
      s: 2,
    });
    if (h.startsWith("investigar")) askOpen();
    return true;
  }
  return false;
}
const vLevels = [
  "Produto",
  "Distribuição",
  "Stories",
  "Detalhes",
  "Especificação",
];
function vGroups() {
  if (V.group === "free")
    return [{ id: "free", title: "Stories", color: "#266954" }];
  if (V.group === "state")
    return (nativePlanEnabled() ? [...storyStatusCatalog().byId.keys()] : rlModes)
      .filter((k) => rlScope.stage === "all" || rlScope.stage === k)
      .map((k, i) => ({
        id: nativePlanEnabled() ? vStatusBand(k) : k,
        title: storyStatusName(k),
        color: nativePlanEnabled() ? storyStatusColor(k) : ["#386591", "#965423", "#1a7356"][i],
      }));
  if (mapUsesSlices()) return V.label==="Primeiro ensaio" ? mapSlices.slice(0,1) : mapSlices;
  return rlVisible().filter((r) => !V.rs.length || V.rs.includes(r.id));
}
function vKey(t) {
  if (V.group === "free") return "free";
  if (V.group !== "state") return mapBand(t).id;
  const stage = storyStage(t);
  return nativePlanEnabled() ? vStatusBand(stage) : stage;
}
function vPage() {
  const ts = scopedStories();
  if (!nativePlanEnabled() && ts.length && !ts.some((t) => t.j === M.focus)) {
    M.focus = ts[0].j;
    V.s = ts[0].s;
  }
  if (!paths[M.focus][5][V.s]) V.s = 0;
  const j = M.focus,
    p = paths[j],
    rows = ts.filter((t) => t.j === j);
  const selectedReleases = V.rs.map(rlName);
  const filter = mapUsesSlices() ? (V.label==="Primeiro ensaio" ? "Ver todas" : "Primeiro ensaio") : V.rs.length
    ? selectedReleases.join(", ")
    : rlCurrent()
      ? rlName(rlScope.id) + (rlScope.sum ? " · acumulado" : "")
      : nativePlanEnabled() || V.group === "release"
        ? "Releases"
        : V.group === "free"
          ? "Sem faixas"
          : "Estado";
  const filterLabel = !mapUsesSlices() && V.rs.length > 1
    ? (V.rs.includes("none") ? V.rs.length + " grupos" : V.rs.length + " releases")
    : filter;
  return (
    '<div id="vLab"><div id="vHead"><div class="vPath">' +
    b(
      "v:journeys",
      "<span>" +
        esc(V.level === 0 ? D.runtime.label : p[0]) +
        "</span>" +
        ic("ChevronDown"),
      "vJump",
    ) +
    (V.level
      ? b(
          "rec:" + mapJourney(),
          ic("SquarePen"),
          "rJourney",
          "Editar jornada",
        )
      : "") +
    "<small>" +
    mapCount(V.level === 0 ? ts : rows) +
    '</small><p class="vBrief">' +
    esc(V.level === 0 ? P.vision || kbFind("produto")?.summary || "" : p[1]) +
    '</p></div><div class="vViews">' +
    b("v:flat", ic("PanelsTopLeft") + "Mapa", !V.layers ? "vOn" : "") +
    b("v:layers", ic("Layers") + "Camadas", V.layers ? "vOn" : "") +
    '</div><div class="vOptions">' +
    b(
      "v:release",
      mapUsesSlices() ? ic(V.label==="Primeiro ensaio" ? "Check" : "SlidersHorizontal") + esc(filter) : "<span>" + esc(filterLabel) + "</span>" + ic("ChevronDown"),
      (scopeActive() ? "vActive " : "") + (mapUsesSlices() ? "sliceFilter" : ""),
      mapUsesSlices() ? "" : V.rs.length || rlCurrent() ? filterLabel + (filterLabel === filter ? "" : " · " + filter) : "Releases",
    ) +
    (mapHasMinimum() && !mapUsesSlices()
      ? b("v:minimum", ic("CircleDot") + (V.label === "Primeiro ensaio" ? "Mostrar todas" : "Só o recorte mínimo"),
        V.label === "Primeiro ensaio" ? "vActive" : "")
      : "") +
    (nativePlanEnabled()
      ? b("v:status", ic("ListFilter") + "<span>" + esc(rlScope.stage === "all" ? "Status" : storyStatusName(rlScope.stage)) + "</span>" + ic("ChevronDown"),
        rlScope.stage === "all" ? "" : "vActive", "Filtrar por status" +
          (rlScope.stage === "all" ? "" : " · " + storyStatusName(rlScope.stage)))
      : "") +
    b("audit:copyview", ic("Link"), "", "Copiar link da visão") +
    b("v:legend", ic("CircleDot"), "audit-legend", "Legenda do mapa") +
    b("v:settings", ic("SlidersHorizontal"), "", "Organização e filtros") +
    b("v:quiet", ic("Maximize"), "", "Concentração · F") +
    "</div></div>" +
    '<div id="vPlane" tabindex="0" aria-label="Mapa de stories. Arraste o fundo para mover. Use mais e menos para mudar de escala."><div id="vWorld"></div></div>' +
    (V.ids || V.label || (!nativePlanEnabled() && rlScope.stage !== "all")
      ? '<div class="vChip">' +
        b(
          "v:clear",
          esc(V.label || rlScope.stage) + " · " + new Set(ts.map(t => t.id)).size + ic("X"),
        ) +
        "</div>"
      : "") +
    '<div id="vFoot">' +
    (!nativePlanEnabled() ? b("v:ask", ic("Sparkles") + "Investigar…<kbd>/</kbd>", "vAsk") : "") +
    b("v:quiet", ic("Maximize"), "vExit", "Sair da concentração") +
    '<div class="vTools"></div></div></div><div id="inspect" hidden></div>'
  );
}
function vTools() {
  const el = $(".vTools");
  if (!el) return;
  el.hidden = V.layers;
  if (V.layers) { el.replaceChildren(); return; }
  el.innerHTML =
    b("v:minus", ic("Minus"), "", "Afastar") +
    b("v:levels", vLevels[V.level] + ic("ChevronDown"), "vLevel") +
    b("v:plus", ic("Plus"), "", "Aproximar") +
    b("v:fit", ic("Focus"), "", "Reenquadrar");
}
let overviewPosition;
function vOverview(ts) {
  const groups = vGroups().filter(g => ts.some(t => vKey(t) === g.id));
  const journeys = paths.flatMap((p, j) => {
    const rows = ts.filter(t => t.j === j);
    if (!rows.length && scopeActive()) return [];
    const unique = [...new Map(rows.map(t => [t.id, t])).values()];
    const marks = groups.map(g => {
      const count = unique.filter(t => vKey(t) === g.id).length;
      if (!count) return "";
      const label = esc(g.title + " · " + rlCount(count));
      return '<span title="' + label + '" aria-label="' + label + '" style="--ink:' +
        g.color + '">' + '<i></i>'.repeat(count) + '</span>';
    }).join("");
    const steps = p[5].map((step, i) =>
      '<li>' + b("v:at:" + j + ":" + i, '<small>' + num(i) + '</small><strong>' +
        esc(step[1]) + '</strong><span>' + mapCount(rows.filter(t => t.s === i)) +
        '</span>' + ic("ArrowRight")) + '</li>'
    ).join("");
    return ['<article class="vEntry">' +
      b("v:go:" + j, '<span class="vOrdinal">' + num(j) + '</span><div class="vIntro">' +
        tag(p[2]) + h(p[0]) + text(p[1]) + '</div><div class="vDistribution"><strong>' +
        mapCount(unique) + '</strong><div>' + marks + '</div></div>' +
        ic("ArrowUpRight"), "vJourney") +
      (steps ? '<details><summary>' + ic("ChevronDown") + p[5].length +
        (p[5].length === 1 ? ' passo' : ' passos') + '</summary><ol>' +
        steps + '</ol></details>' : '') + '</article>'];
  });
  return '<div class="vOverview"><div class="vIndex"><div class="vIndexHead"><strong>' +
    journeys.length + (journeys.length === 1 ? " jornada" : " jornadas") + ' · ' +
    mapCount(ts) + '</strong><div>' +
    groups.map(g => '<span><i style="--ink:' + g.color + '"></i>' + esc(g.title) + '</span>').join("") +
    '</div></div>' + journeys.join("") + '</div></div>';
}
function vCard(t) {
  const r = mapBand(t);
  return (
    '<div class="vCard ' +
    (t.id === V.selected ? "vChosen" : "") +
    '" data-story="' +
    esc(t.id) +
    '" draggable="' + !nativePlanEnabled() + '" style="--card:' +
    r.color +
    '">' +
    b(
      "v:story:" + t.id,
      (!nativePlanEnabled() ? '<span class="audit-sr">' + esc(storyStage(t)) + ' · </span>' : "") +
      (V.level >= 3
        ? tag(mapLabel(t) + (t.simulated ? " · simulação" : ""))
        : "") +
        "<strong>" +
        esc(t.title) +
        "</strong>" +
        (nativePlanEnabled() ? mapStatusLabel(storyStage(t)) : "") +
        (t.minimum && mapHasMinimum() && !mapUsesSlices()
          ? '<small class="linkedStep">' + ic("CircleDot") + 'Recorte mínimo</small>' : "") +
        (t.primary === false ? '<small class="linkedStep">' + ic("Link") + 'Também atende a este passo</small>' : "") +
        (t.id === LIVE_ID ? '<span class="audit-live-note">Caderno colaborativo</span>' : "") +
        (V.level >= 3 ? text(t.description) : "") +
        (V.level >= 4
          ? prose("Regra", t.rule) +
            prose("Aceite", t.accept) +
            prose("Arquitetura", t.tech)
          : ""),
      "vRead",
    ).replace(' data-a=', ' aria-pressed="' + (t.id === V.selected) + '" title="' +
      esc(storyStatusName(storyStage(t)) + " · " + mapLabel(t) +
        (t.id === LIVE_ID ? " · Caderno colaborativo disponível" : "")) + '" data-a=') +
    (!nativePlanEnabled() ? b("rel:move:" + t.id, ic("ChevronDown"), "vMove", "Mover story") : "") +
    "</div>"
  );
}
function vNumbers(list, x, r) {
  const action = "v:cell:" + r.id + ":" + x;
  if (!list.length) return '<div class="vVacant"></div>';
  return b(
    action,
    "<strong>" +
      list.length +
      "</strong><span>" +
      list.map(() => "<i></i>").join("") +
      "</span>",
    "vNumbers",
    rlCount(list.length) + " · " + paths[M.focus][5][x][1],
  );
}
function vBody() {
  const world = $("#vWorld"),
    ts = scopedStories(),
    j = M.focus,
    p = paths[j],
    steps = p[5],
    rows = ts.filter((t) => t.j === j);
  if (nativePlanEnabled() && V.level && rlScope.stage !== "all" && !rows.length && ts.length) {
    world.innerHTML = '<div class="vNothing">' + h("Nenhuma story com esse status nesta jornada") +
      b("v:l:0", "Ver em outras jornadas", "solid") + "</div>";
    return;
  }
  if ((V.level || scopeActive()) && (!ts.length || (V.level && !steps.length))) {
    world.innerHTML =
      '<div class="vNothing">' +
      h(!steps.length ? "Jornada sem passos" : "Nenhuma story neste recorte") +
      (scopeActive() ? b("v:clear", "Limpar filtros", "solid") : b("rec:"+mapJourney(), "Abrir jornada", "solid")) +
      "</div>";
    return;
  }
  if (!V.level) {
    world.innerHTML = vOverview(ts);
    const list = world.firstElementChild;
    const key = JSON.stringify([V.ids,V.rs,rlScope,V.group]);
    if (overviewPosition?.key === key) {
      for (const detail of list.querySelectorAll("details"))
        detail.open = overviewPosition.open.includes(detail.previousElementSibling.dataset.a);
      list.scrollTop = overviewPosition.top;
    }
    const remember = () => {
      if (list.isConnected) overviewPosition = {key, top:list.scrollTop,
        open:[...list.querySelectorAll("details[open]")].map(d => d.previousElementSibling.dataset.a)};
    };
    list.onscroll = remember;
    list.addEventListener("toggle", remember, true);
    return;
  }
  const groups = vGroups();
  world.innerHTML =
    '<div class="vAxis"><span>' +
    esc(p[2]) +
    "</span>" +
    steps
      .map((u, s) =>
        b(
          "v:step:" + s,
          "<small>" +
            num(s) +
            "</small><strong>" +
            esc(u[1]) +
            "</strong>" +
            ic("ArrowRight"),
          "vStep " + (s === V.s ? "vPicked" : ""),
        ).replace(' data-a=', ' aria-pressed="' + (s === V.s) + '" title="' +
          esc(s === V.s ? "Passo em foco" : "Abrir passo") + '" data-a='),
      )
      .join("") +
    '</div><div id="vBands">' +
    groups
      .map((r) => {
        const slice = rows.filter((t) => vKey(t) === r.id);
        const color = rlScope.sum && rlScope.id !== r.id ? "#889383" : r.color;
        const folded = rlCollapsed.has(r.id);
        return (
          '<div class="vBand" data-r="' +
          r.id +
          '" style="--hue:' +
          color +
          '"><div class="vTag">' +
          b(
            "v:row:" + r.id,
            "<strong>" +
              (!nativePlanEnabled() && V.group === "release" && r.id !== "none"
                ? rlName(r.id) + "　"
                : "") +
              esc(r.title) +
              "</strong><small>" +
              mapCount(slice) +
              "</small>",
            "vRow",
          ) +
          '</div><div class="vSheet">' +
          steps
            .map((u, s) => {
              const list = slice.filter((t) => t.s === s),
                key = r.id + "-" + s,
                lim = V.level === 2 ? 3 : V.level === 3 ? 2 : 1;
              const chosen = list.find((t) => t.id === V.selected);
              const visible =
                chosen && list.indexOf(chosen) >= lim
                  ? [chosen, ...list.filter((t) => t !== chosen)]
                  : list;
              const items =
                V.level === 1 || folded
                  ? vNumbers(list, s, r)
                  : !list.length
                    ? '<div class="vVacant"></div>'
                    : visible.slice(0, lim).map(vCard).join("") +
                      (list.length > lim
                        ? b(
                            "v:cell:" + r.id + ":" + s,
                            "+ " + (list.length - lim) + " outras",
                            "vMore",
                          )
                        : "");
              return (
                '<div class="vCell ' +
                (s === V.s ? "vPicked" : "") +
                '" data-step="' +
                s +
                '" data-drop="' +
                r.id +
                '"><div class="vFront">' +
                items +
                '</div><div class="vTop">' +
                (list.length
                  ? list
                      .map(
                        (t) =>
                          '<button type="button" data-a="v:story:' +
                          esc(t.id) +
                          '" aria-label="' +
                          esc(t.title + " · " + storyStatusName(storyStage(t)) + " · " + mapLabel(t)) +
                          '" aria-pressed="' + (V.selected === t.id) +
                          '" class="vMark ' +
                          (V.selected === t.id ? "vSelected" : "") +
                          '"' + (nativePlanEnabled()
                            ? ' style="--story-status:' + storyStatusColor(storyStage(t)) + '"'
                            : '') + '></button>',
                      )
                      .join("")
                  : "") +
                "</div></div>"
              );
            })
            .join("") +
          '</div><div class="vTotals">' +
          steps
            .map((u, s) => {
              const list = slice.filter((t) => t.s === s);
              return b(
                "v:cell:" + r.id + ":" + s,
                String(list.length || "–"),
                s === V.s ? "vPicked" : "",
                u[1] + " · " + rlCount(list.length),
              );
            })
            .join("") +
          "</div>"
        );
      })
      .join("") +
    "</div>";
  vLayout(false);
}
function vLayout(animate) {
  if ($(".vTooltip")) $(".vTooltip").hidden = true;
  const plane = $("#vPlane"),
    world = $("#vWorld"),
    bands = [...document.querySelectorAll(".vBand")];
  if (!bands.length) return;
  const w = plane.clientWidth,
    h = plane.clientHeight,
    steps = paths[M.focus][5].length,
    n = bands.length,
    side = w < 600 ? 107 : Math.min(190, w < 1050 ? 132 : w * 0.157),
    pad = w < 1050 ? 12 : Math.round(w * 0.037);
  const baseW = Math.max(
    w - pad * 2 - side,
    steps * [0, 205, 205, 279, 365][V.level],
  );
  const z = V.camera.z,
    width = baseW * z,
    layerW = Math.max(w - side - pad * 2, steps * 148);
  const axis = $(".vAxis");
  world.className = (V.layers ? "inSpace " : "") + "zoom" + V.level;
  world.style.setProperty("--side", side + "px");
  world.style.setProperty("--steps", steps);
  world.style.setProperty("--pad", pad + "px");
  world.style.setProperty("--base", width + "px");
  const cam = V.layers ? V.alt : V.camera;
  if ((animate && $("#vLab.asideOpen")) || $("#rDrawer[data-plan]")) {
    const unit = (V.layers ? layerW : width) / steps;
    const x = cam.x + pad + side + unit * V.s;
    if (x + unit > w - 12) cam.x -= x + unit - w + 12;
    else if (x < 12) cam.x += 12 - x;
  }
  const start = getComputedStyle(world).transform;
  world.getAnimations().forEach((a) => a.cancel());
  world.style.transform = "translate(" + cam.x + "px," + cam.y + "px)";
  if (animate && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    world.animate(
      [{ transform: start }, { transform: world.style.transform }],
      { duration: 620, easing: "cubic-bezier(.2,.74,.18,1)" },
    );
  axis.style.transform = "translateY(" + Math.max(0, -cam.y) + "px)";
  axis.style.width = side + (V.layers ? layerW : width) + "px";
  axis.classList.toggle(
    "compactSteps",
    (V.layers ? layerW : width) / steps < 255,
  );
  axis.style.left = pad + "px";
  // Measure after wrapping so every column shares the same baseline.
  const head = axis.offsetHeight + 12,
    room = h - head - 88,
    part = Math.max(78, Math.min(150, room / n)) * V.space,
    layerH = Math.min(86, part * 0.72),
    tilt = V.tilt,
    skew = 0.24 + 0.68 * tilt,
    rise = tilt * Math.min(39, part * 0.46);
  let y = head,
    heights = bands.map((b) => b.querySelector(".vSheet").offsetHeight);
  const margin = Math.max(0, Math.min(40, (room - n * part) / 2));
  bands.forEach((band, i) => {
    const sheet = band.querySelector(".vSheet"),
      tot = band.querySelector(".vTotals"),
      label = band.querySelector(".vTag"),
      fh = heights[i],
      a = (layerW - skew * layerH - 12) / width,
      d = (layerH - rise * 0.58) / fh,
      x = pad + side,
      ly = head + margin + i * part + rise + 4;
    const matrix = V.layers
      ? [a, -rise / width, skew * d, d, x + 2, ly]
      : [1, 0, 0, 1, x, y];
    const tr = "matrix(" + matrix.join(",") + ")";
    for (const [el, to] of [
      [sheet, tr],
      [
        label,
        "translate(" +
          pad +
          "px," +
          (V.layers ? ly - rise * 0.5 + layerH * 0.12 : y) +
          "px)",
      ],
      [
        tot,
        "translate(" +
          (x + 2 + skew * d * fh * 0.5) +
          "px," +
          (ly + d * fh * 0.5 - 15) +
          "px)",
      ],
    ]) {
      const old = getComputedStyle(el).transform;
      el.getAnimations().forEach((a) => a.cancel());
      el.style.transform = to;
      if (animate && !matchMedia("(prefers-reduced-motion: reduce)").matches)
        el.animate([{ transform: old }, { transform: to }], {
          duration: 620,
          easing: "cubic-bezier(.2,.74,.18,1)",
        });
    }
    tot.inert = !V.layers;
    sheet.style.setProperty("--markScale", 1 / a);
    sheet.querySelectorAll(".vTop").forEach((el) => (el.inert = !V.layers));
    sheet.querySelectorAll(".vFront").forEach((el) => (el.inert = V.layers));
    tot.style.width = width * a + "px";
    [...tot.children].forEach(
      (el, s) =>
        (el.style.transform =
          "translateY(" + (-rise * (s + 0.5)) / steps + "px)"),
    );
    y += fh + 9;
  });
  world.style.width = side + pad * 2 + (V.layers ? layerW : width) + "px";
  world.style.height = (V.layers ? head + n * part + margin : y) + "px";
}
V.alt = { x: 0, y: 0 };
function vPerspective(on, perspective = false, focus = true) {
  const id = V.selected;
  V.layers = on;
  V.perspective = perspective;
  if (!V.level && on) V.level = 1;
  render();
  if (id && !nativePlanEnabled()) return rlOpen(id);
  const action = perspective ? "v:compare" : on ? "v:layers" : "v:flat";
  if (focus) document.querySelector('[data-a="' + action + '"]')?.focus();
}
function vTranslate() {
  const c = V.layers ? V.alt : V.camera;
  const axis = $(".vAxis");
  if (axis) axis.style.transform = "translateY(" + Math.max(0, -c.y) + "px)";
  $("#vWorld").style.transform = "translate(" + c.x + "px," + c.y + "px)";
  $("#vPlane").style.backgroundPosition = c.x + "px " + c.y + "px";
}
function vAnchor(x, y) {
  const r = $("#vPlane").getBoundingClientRect();
  const cells = [...document.querySelectorAll(".vCell")].map((el) => ({
    el,
    b: el.getBoundingClientRect(),
  }));
  const dist = ({ b }) =>
    Math.hypot(
      Math.max(0, b.left - x - r.left, x + r.left - b.right),
      Math.max(0, b.top - y - r.top, y + r.top - b.bottom),
    );
  const best = cells.sort((a, b) => dist(a) - dist(b))[0];
  if (!best) return;
  return {
    s: +best.el.dataset.step,
    id: best.el.closest(".vBand").dataset.r,
    rx: (x + r.left - best.b.left) / best.b.width,
    ry: (y + r.top - best.b.top) / best.b.height,
  };
}
function vZoom(dir, x, y, exact) {
  const plane = $("#vPlane");
  if (!plane) return;
  if (V.layers) {
    V.space = Math.max(0.75, Math.min(1.65, V.space + dir * 0.1));
    vLayout(false);
    vTools();
    return;
  }
  const manual = x == null;
  if (manual) {
    const rect = plane.getBoundingClientRect(),
      focus = $(".vChosen") || $(".vStep.vPicked"),
      b = focus?.getBoundingClientRect();
    if (b) {
      x = b.left + b.width / 2 - rect.left;
      if (V.selected) y = b.top + b.height / 2 - rect.top;
    }
  }
  x ??= plane.clientWidth * 0.5;
  y ??= plane.clientHeight * 0.45;
  const old = V.level,
    next = exact ?? Math.min(4, Math.max(0, old + dir));
  if (old === next) return;
  if (!old && next) {
    const rect = plane.getBoundingClientRect(),
      el = document
        .elementFromPoint(x + rect.left, y + rect.top)
        ?.closest(".vJourney");
    if (el && exact == null) M.focus = +el.dataset.a.split(":")[2];
  }
  const anchor = old && next ? vAnchor(x, y) : null;
  V.level = next;
  if (!old || !next) {
    V.camera = { x: 0, y: 0, z: 1 };
    render();
    return;
  }
  vBody();
  vTools();
  if (anchor) {
    const cell = document.querySelector(
        '.vBand[data-r="' + anchor.id + '"] [data-step="' + anchor.s + '"]',
      ),
      r = cell?.getBoundingClientRect(),
      p = plane.getBoundingClientRect();
    if (r) {
      V.camera.x += x + p.left - r.left - r.width * anchor.rx;
      V.camera.y += y + p.top - r.top - r.height * anchor.ry;
      if ($("#vWorld").offsetWidth <= plane.clientWidth + 2) V.camera.x = 0;
      if ($("#vWorld").offsetHeight < plane.clientHeight - 65) V.camera.y = 0;
      if (!manual && !V.selected) V.s = anchor.s;
      vHighlight();
      vTranslate();
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        $("#vWorld").animate(
          [
            { opacity: 0.55, scale: dir > 0 ? ".975" : "1.025" },
            { opacity: 1, scale: "1" },
          ],
          { duration: 200 },
        );
    }
  }
}
function vHighlight() {
  document.querySelectorAll(".vRead").forEach(el =>
    el.setAttribute("aria-pressed", String(el.closest(".vCard").dataset.story === V.selected)));
  document.querySelectorAll(".vMark").forEach(el => {
    const selected = el.dataset.a === "v:story:" + V.selected;
    el.classList.toggle("vSelected", selected);
    el.setAttribute("aria-pressed", String(selected));
  });
  document.querySelectorAll(".vStep").forEach(el => {
    const active = +el.dataset.a.split(":")[2] === V.s;
    el.setAttribute("aria-pressed", String(active));
    el.title = active ? "Passo em foco" : "Abrir passo";
  });
  document
    .querySelectorAll(".vCell,.vStep,.vTotals button")
    .forEach((el) =>
      el.classList.toggle(
        "vPicked",
        el.matches(".vCell")
          ? +el.dataset.step === V.s
          : el.matches(".vStep")
            ? +el.dataset.a.split(":")[2] === V.s
            : +el.dataset.a.split(":")[3] === V.s,
      ),
    );
  document
    .querySelectorAll(".vCard")
    .forEach((el) =>
      el.classList.toggle("vChosen", el.dataset.story === V.selected),
    );
}
function revealSelectedStory(storyId) {
  const plane = $("#vPlane");
  if (!plane) return;
  // The drawer narrows the board. First measure the cards at their final width.
  vLayout(false);
  const selected = [...plane.querySelectorAll(V.layers ? ".vMark" : ".vRead")].find(
    el => el.dataset.a === "v:story:" + storyId &&
      el.closest(".vCell")?.dataset.step === String(V.s),
  );
  if (!selected) return;
  const bounds = selected.getBoundingClientRect();
  const top = plane.querySelector(".vAxis").getBoundingClientRect().bottom + 8;
  const footer = $("#vFoot");
  const bottom = Math.min(plane.getBoundingClientRect().bottom,
    footer?.offsetHeight ? footer.getBoundingClientRect().top : Infinity) - 8;
  const delta = bounds.top < top || bounds.height > bottom - top
    ? top - bounds.top
    : Math.min(0, bottom - bounds.bottom);
  if (delta) {
    (V.layers ? V.alt : V.camera).y += delta;
    vTranslate();
  }
}
function vInspect(t) {
  V.selected = t.id;
  V.s = t.s;
  if (V.level > 0 && $("#vPlane")) vBody();
  vHighlight();
  $("#inspect").scrollTop = 0;
  if (t.simulated)
    $("#inspect .stTop .eyebrow").textContent =
      "Story simulada · " + storyStage(t);
  const lead = $("#inspect .stLead p");
  if (lead) {
    const full = lead.innerText;
    lead.innerText = t.description
      .replace(/^Como .*?, quero /i, "")
      .replace(/^./, (s) => s.toUpperCase());
    lead.title = full;
  }
  const secs = [...document.querySelectorAll("#inspect .stSection")];
  if (secs.length > 2) {
    const details = document.createElement("details");
    details.innerHTML = "<summary>Arquitetura e relações</summary>";
    secs.slice(2).forEach((s) => details.append(s));
    $("#inspect").append(details);
  }
  vReserve();
}
function vReserve() {
  const lab = $("#vLab");
  if (!lab) return;
  if (!lab.classList.contains("asideOpen"))
    V.pin = { camera: { ...V.camera }, alt: { ...V.alt } };
  lab.classList.add("asideOpen");
  if (!$("#vPlane")) return;
  vLayout(false);
  const el =
    (!V.layers && document.querySelector(".vCard.vChosen")) ||
    $(".vStep.vPicked");
  if (el && innerWidth > 760) {
    const cam = V.layers ? V.alt : V.camera;
    const r = el.getBoundingClientRect(),
      p = $("#vPlane").getBoundingClientRect();
    if (r.right > p.right - 12) cam.x -= r.right - p.right + 20;
    else if (r.left < p.left) cam.x += p.left + 20 - r.left;
    if (!V.layers && (r.top < p.top || r.bottom > p.bottom - 60))
      V.camera.y += p.top + 60 - r.top;
    vTranslate();
  }
}
function vClose() {
  const lab = $("#vLab");
  if (!lab) return;
  lab.classList.remove("asideOpen");
  if (V.pin) {
    Object.assign(V, V.pin);
    V.pin = null;
    if ($("#vPlane")) vLayout(false);
  }
}
function vCell(r, s) {
  V.selected = "";
  V.s = s;
  vHighlight();
  document
    .querySelectorAll(".vTop .vSelected")
    .forEach((el) => el.classList.remove("vSelected"));
  const ts = scopedStories().filter(
      (t) => t.j === M.focus && t.s === s && vKey(t) === r,
    ),
    g = vGroups().find((g) => g.id === r);
  const el = $("#inspect");
  el.hidden = false;
  el.innerHTML =
    storyHead(
      g.title + " · " + rlCount(ts.length),
      paths[M.focus][5][s][1],
      stepIntent[M.focus][s],
      "",
    ) +
    (ts.length
      ? b("v:zoomcell:" + r + ":" + s, ic("ZoomIn") + "Ler no mapa", "solid") +
        ts.map((t) => row("v:story:" + t.id, t.title, t.description)).join("")
      : text("Nenhuma story neste passo para o recorte atual."));
  el.scrollTop = 0;
  vReserve();
  auditFocusStory();
}
function vAction(str) {
  const [, a, k, l] = str.split(":");
  if (nativePlanEnabled()) {
    if (a==="release") return mapFilter();
    if (a==="status") {
      if (!k) return mapStatus();
      if (k==="editar") return mapStatusSettings();
      if (k!=="set") return;
      const stage = decodeURIComponent(l);
      if (stage!=="all" && !storyStatusCatalog().byId.has(stage)) return;
      $("dialog").close();
      rlScope.stage = stage;
      vReset();
      return render();
    }
    if (a==="row") return rlBy(k)?.recordId ? record8(rlBy(k).recordId) : vCell(k,V.s);
    if (a==="step") {
      V.s=+k;
      vHighlight();
      return record8(linkedJourneys[M.focus].steps[V.s].record.id);
    }
    if (a==="ask") return kbAction("search");
    if (a==="settings") return show("Organizar o mapa",
      row("v:group:release",mapUsesSlices()?"Por recorte":"Por release","") +
      row("v:group:state","Por status","") +
      row("v:group:free","Sem divisões",""));
  }
  if (a === "ask") return askOpen();
  if (a === "legend") return show("Legenda do mapa",
    "<dl><dt>Passo em foco</dt><dd>O destaque na etapa orienta a leitura da coluna.</dd>" +
    "<dt>Story selecionada</dt><dd>O cartão ganha contorno e a marca na perspectiva fica mais escura.</dd>" +
    "<dt>Ponto verde no cartão</dt><dd>Identifica a story com caderno colaborativo.</dd>" +
    "<dt>Cor da faixa</dt><dd>Identifica o agrupamento ativo. Cada marca representa uma story. Consulte o indicador da story para ler seu estado.</dd></dl>");
  if (a === "flat" || a === "layers" || a === "perspective" || a === "compare")
    return vPerspective(a !== "flat", a === "perspective");
  if (a === "fit") {
    V.camera = { x: 0, y: 0, z: 1 };
    V.alt = { x: 0, y: 0 };
    V.space = 1;
    if (!V.layers) V.level = 1;
    return render();
  }
  if (a === "clear") {
    V.rs = [];
    V.ids = null;
    V.label = "";
    rlScope = { id: "all", sum: false, stage: "all" };
    vReset();
    return render();
  }
  if (a === "quiet") {
    V.quiet = !V.quiet;
    document.body.classList.toggle("vQuiet", V.quiet);
    if ($("#vPlane")) vLayout(false);
    return;
  }
  if (a === "journeys")
    return show(
      "Jornadas",
      row(
        "v:l:0",
        "Visão do produto",
        "Comparar as jornadas",
        "LayoutGrid",
      ) +
        paths
          .map((p, j) =>
            row(
              "v:go:" + j,
              p[0],
              mapCount(scopedStories().filter((t) => t.j === j)) +
                " · " +
                p[2],
              j === M.focus ? "CircleCheck" : "ArrowRight",
            ),
          )
          .join(""),
    );
  if (a === "go" || a === "at") {
    M.focus = +k;
    V.s = a === "at" ? +l : 0;
    V.level = V.level || 2;
    vReset();
    render();
    if (a === "at") {
      const step = $(".vStep.vPicked")?.getBoundingClientRect();
      const plane = $("#vPlane")?.getBoundingClientRect();
      if (step && plane && step.right > plane.right - 12) {
        V.camera.x = plane.right - step.right - 12;
        vTranslate();
      }
    }
    return;
  }
  if (a === "release") return vReleaseMenu();
  if (a === "minimum") return mapToggleMinimum();
  if (a === "toggle") {
    V.rs = V.rs.includes(k) ? V.rs.filter((x) => x !== k) : [...V.rs, k];
    rlScope.id = "all";
    rlScope.sum = false;
    V.group = "release";
    V.alt = { x: 0, y: 0 };
    V.camera = { x: 0, y: 0, z: 1 };
    render();
    return !nativePlanEnabled() ? vReleaseMenu() : mapFilter();
  }
  if (a === "cumulative") {
    rlScope.id = V.rs[0] || rlScope.id;
    rlScope.sum = !rlScope.sum;
    V.rs = [];
    return render();
  }
  if (a === "settings")
    return show(
      "Organizar o mapa",
      tag("Faixas") +
        [
          ["release", "Por release"],
          ["state", "Por estado"],
          ["free", "Sem divisões"],
        ]
          .map(([id, t]) =>
            row(
              "v:group:" + id,
              t,
              "",
              V.group === id ? "CircleCheck" : "CircleDot",
            ),
          )
          .join("") +
        tag("Outras leituras") +
        [
          ["map", "Relações", "Waypoints"],
          ["fluxo", "Interfaces", "Smartphone"],
          ["matriz", "Lacunas", "ScanEye"],
          ["evolucao", "Evolução", "GitBranch"],
        ]
          .map(([id, t, i]) => row("pv:view:" + id, t, "", i))
          .join("") +
        link("v:ask", "Investigar e salvar recortes"),
    );
  if (a === "group") {
    if ($("dialog").open) $("dialog").close();
    V.group = k;
    vReset();
    V.alt = { x: 0, y: 0 };
    return render();
  }
  if (a === "levels")
    return show(
      "Nível de zoom",
      vLevels
        .map((t, i) =>
          row(
            "v:l:" + i,
            t,
            [
              "Comparar jornadas",
              "Contar stories por passo",
              "Planejar entregas",
              "Ler a intenção",
              "Ver regras e aceite",
            ][i],
            i === V.level ? "CircleCheck" : "CircleDot",
          ),
        )
        .join(""),
    );
  if (a === "l") {
    if (!V.layers)
      return vZoom(Math.sign(+k - V.level), undefined, undefined, +k);
    V.layers = false;
    V.level = +k;
    V.camera = { x: 0, y: 0, z: 1 };
    return render();
  }
  if (a === "plus" || a === "minus") {
    if ($("#vPlane")) return vZoom(a === "plus" ? 1 : -1);
    return;
  }
  if (a === "story") {
    const step = document.activeElement?.closest(".vCell")?.dataset.step;
    if (step != null) V.s = Number(step);
    return rlOpen(k);
  }
  if (a === "step") {
    V.s = +k;
    V.selected = "";
    vHighlight();
    typedInspect(entity(M.focus, V.s, 2));
    return vReserve();
  }
  if (a === "cell") return vCell(k, +l);
  if (a === "zoomcell") {
    closeInspect();
    V.s = +l;
    V.level = 3;
    if (V.layers) vPerspective(false, false, false);
    else {
      vBody();
      vTools();
    }
    const el = document.querySelector(
      '.vBand[data-r="' + k + '"] [data-step="' + l + '"]',
    );
    if (el) {
      const p = $("#vPlane"),
        w = $("#vWorld"),
        bands = [...w.querySelectorAll(".vSheet")],
        i = bands.indexOf(el.closest(".vSheet"));
      V.camera.x = Math.min(
        0,
        Math.max(
          p.clientWidth -
            parseFloat(w.style.getPropertyValue("--base")) -
            parseFloat(w.style.getPropertyValue("--side")) -
            2 * parseFloat(w.style.getPropertyValue("--pad")),
          p.clientWidth / 2 -
            el.offsetLeft -
            el.offsetWidth / 2 -
            parseFloat(w.style.getPropertyValue("--side")) -
            parseFloat(w.style.getPropertyValue("--pad")),
        ),
      );
      V.camera.y = -bands
        .slice(0, i)
        .reduce((sum, s) => sum + s.offsetHeight + 9, 0);
      vTranslate();
    }
    return;
  }
  if (a === "row") return rlBy(k) ? rlDetail(k) : vCell(k, V.s);
}
function vReleaseMenu() {
  const ts = allStories().filter((t) => !V.ids || V.ids.includes(t.id));
  const single = V.rs.length === 1 || rlCurrent();
  show(
    "Releases",
    '<div class="vMenu">' +
      text(
        "Totais do produto. Combine releases para comparar os mesmos passos.",
      ) +
      releases()
        .map(
          (r) =>
            "<div>" +
            b(
              "v:toggle:" + r.id,
              ic(
                V.rs.includes(r.id) || rlScope.id === r.id
                  ? "CircleCheck"
                  : "CircleDot",
              ) +
                rlDot(r) +
                esc(r.title) +
                "<small>" +
                ts.filter((t) => t.release === r.id).length +
                "</small>",
            ) +
            b(
              "rel:detail:" + r.id,
              ic("ArrowUpRight"),
              "",
              "Definir " + r.title,
            ) +
            "</div>",
        )
        .join("") +
      (single && (V.rs[0] || rlScope.id) !== "none"
        ? b(
            "v:cumulative",
            rlScope.sum
              ? "Ver só o incremento"
              : "Acumular entregas anteriores",
            "link",
          )
        : "") +
      "<div>" +
      b("close", "Ver mapa", "solid") +
      b("v:clear", "Limpar") +
      b("rel:new", ic("Plus") + "Release") +
      "</div>" +
      link("rel:menu", "Planejamento e estados") +
      "</div>",
  );
}
function vKeys(e) {
  if (
    $("dialog").open ||
    e.target.matches("input,textarea,select") ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey
  )
    return false;
  const op = {
    "/": "ask",
    f: "quiet",
    F: "quiet",
    1: "flat",
    2: "layers",
    "-": "minus",
    "+": "plus",
    "=": "plus",
    0: "fit",
  }[e.key];
  if (op) {
    e.preventDefault();
    vAction("v:" + op);
    return true;
  }
  if (e.key === "Escape" && $("#inspect").hidden && V.quiet) {
    vAction("v:quiet");
    return true;
  }
  return false;
}
function vKeepInspector() {
  const panel = $("#inspect");
  if (!isVista() || !panel || panel.hidden) return null;
  return {
    panel,
    top: panel.scrollTop,
    focus: panel.contains(document.activeElement)
      ? document.activeElement
      : null,
    state: structuredClone(V),
    j: M.focus,
    mode: viewMode,
    scope: { ...rlScope },
    story: rlStory,
    selection: chosen,
  };
}
function vReturnInspector(saved) {
  $("#inspect").replaceWith(saved.panel);
  $("#vLab").classList.add("asideOpen");
  V.pin = saved.state.pin;
  vLayout(false);
  vTranslate();
  saved.focus?.focus({ preventScroll: true });
  saved.panel.scrollTop = saved.top;
}
function vTooltip(p) {
  const tip = document.createElement("div");
  tip.className = "vTooltip";
  tip.hidden = true;
  tip.setAttribute("role", "tooltip");
  p.append(tip);
  let delay, lastShown = -Infinity;
  function hideTip() {
    clearTimeout(delay);
    if (!tip.hidden) lastShown = performance.now();
    tip.hidden = true;
  }
  function showMark(e) {
    hideTip();
    if (e.type === "pointerover" && performance.now() - lastShown > 350) {
      delay = setTimeout(() => revealMark(e), 260);
    } else revealMark(e);
  }
  function revealMark(e) {
    const mark = e.target.closest(".vMark");
    if (!mark?.isConnected || !V.layers || e.buttons || e.pointerType === "touch") {
      tip.hidden = true;
      return;
    }
    const box = mark.getBoundingClientRect(),
      plane = p.getBoundingClientRect();
    tip.textContent = mark.getAttribute("aria-label");
    tip.hidden = false;
    const x = (e.clientX ?? box.left + box.width / 2) - plane.left;
    tip.style.left =
      Math.max(
        8,
        Math.min(plane.width - tip.offsetWidth - 8, x - tip.offsetWidth / 2),
      ) + "px";
    tip.style.top =
      (box.top - plane.top > tip.offsetHeight + 10
        ? box.top - plane.top - tip.offsetHeight - 8
        : box.bottom - plane.top + 8) + "px";
  }
  p.addEventListener("pointerover", showMark);
  p.addEventListener("focusin", showMark);
  for (const n of [
    "pointerout",
    "focusout",
    "pointerdown",
    "wheel",
    "keydown",
    "click",
  ])
    p.addEventListener(n, hideTip, true);
}
function vMount() {
  const p = $("#vPlane");
  V.pin = null;
  if (!p) return;
  vTooltip(p);
  vBody();
  vTools();

  const points = new Map();
  let moved = false,
    wheel = 0,
    time = 0;
  p.onpointerdown = (e) => {
    if (
      !V.level ||
      e.button ||
      (e.pointerType === "mouse" && e.target.closest(".vCard"))
    )
      return;
    points.set(e.pointerId, [e.clientX, e.clientY]);
    moved = false;
  };
  p.onpointermove = (e) => {
    const prev = points.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev[0],
      dy = e.clientY - prev[1];
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    p.setPointerCapture(e.pointerId);
    points.set(e.pointerId, [e.clientX, e.clientY]);
    if (points.size === 2) {
      const q = [...points].find(([id]) => id !== e.pointerId)[1],
        r = p.getBoundingClientRect();
      wheel +=
        Math.hypot(e.clientX - q[0], e.clientY - q[1]) -
        Math.hypot(prev[0] - q[0], prev[1] - q[1]);
      if (Math.abs(wheel) > 40) {
        vZoom(
          Math.sign(wheel),
          (e.clientX + q[0]) / 2 - r.left,
          (e.clientY + q[1]) / 2 - r.top,
        );
        wheel = 0;
      }
    } else {
      const c = V.layers ? V.alt : V.camera;
      c.x += dx;
      c.y += dy;
      vTranslate();
    }
  };
  p.onpointerup = p.onpointercancel = (e) => points.delete(e.pointerId);
  p.onclick = (e) => {
    if (moved && e.detail) {
      e.stopPropagation();
      moved = false;
    } else if (!e.target.closest("button")) {
      const c = e.target.closest(".vCell");
      if (V.layers && c) vCell(c.dataset.drop, +c.dataset.step);
      else closeInspect();
    }
  };
  p.onwheel = (e) => {
    if (!V.level && !e.ctrlKey) return;
    e.preventDefault();
    if (e.shiftKey || (!e.ctrlKey && !e.metaKey)) {
      const c = V.layers ? V.alt : V.camera;
      c.x -= e.deltaX || (e.shiftKey ? e.deltaY : 0);
      c.y -= e.shiftKey ? 0 : e.deltaY;
      vTranslate();
      return;
    }
    const r = p.getBoundingClientRect(),
      now = performance.now();
    if (now - time > 220) wheel = 0;
    wheel -= e.deltaY * (e.ctrlKey ? 4 : 1);
    time = now;
    if (Math.abs(wheel) >= 60) {
      vZoom(Math.sign(wheel), e.clientX - r.left, e.clientY - r.top);
      wheel = 0;
    }
  };
  let drag;
  p.ondragstart = (e) => {
    const a = e.target.closest("[data-story]");
    if (!a || V.group !== "release") {
      e.preventDefault();
      return;
    }
    drag = rlStoryBy(a.dataset.story);
    e.dataTransfer.setData("text/plain", drag.id);
  };
  p.ondragover = (e) => {
    if (!drag) return;
    e.preventDefault();
    $(".vOver")?.classList.remove("vOver");
    e.target
      .closest(".vBand")
      ?.querySelector('[data-step="' + drag.s + '"]')
      ?.classList.add("vOver");
  };
  p.ondrop = (e) => {
    e.preventDefault();
    const r = e.target.closest(".vBand")?.dataset.r;
    if (r && drag) rlMove(drag.id, r);
  };
  p.ondragend = () => {
    drag = null;
    $(".vOver")?.classList.remove("vOver");
  };
}
// Reflow when a record drawer changes the board's available width.
let previousDrawer = document.querySelector("#rDrawer");
new MutationObserver(() => {
  const drawer = document.querySelector("#rDrawer");
  if (drawer === previousDrawer) return;
  previousDrawer = drawer;
  if (isVista() && $("#vPlane")) {
    requestAnimationFrame(() => {
      if ($("#vPlane")) vLayout(false);
    });
  }
}).observe(document.body, { childList: true });

window.addEventListener("resize", () => {
  if ($("#vLab.asideOpen") && $("#vPlane")) vReserve();
  else if ($("#vPlane")) vLayout(false);
});

// Public interface used by the shell and record drawer.
export {
  V as state,
  indexCanvas as rebuildIndex,
  isVista as isActive,
  mapJourney as journeyId,
  mapNotify as notify,
  mapRoute as openRoute,
  vAction as action,
  vApply as apply,
  vBody as body,
  vClose as close,
  vHighlight as highlight,
  vInspect as inspect,
  vKeepInspector as keepInspector,
  vKeys as keys,
  vLayout as layout,
  vMount as mount,
  vPage as page,
  vReturnInspector as returnInspector,
  vRoute as route,
  vShare as share,
  vSnapshot as snapshot,
  vTools as tools,
  revealSelectedStory,
}
