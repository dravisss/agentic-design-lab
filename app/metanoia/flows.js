const flowKind = "Fluxo de jornadas";
const flowState = new Map();

function explorationState(key, defaults) {
  if (!flowState.has(key)) flowState.set(key, { camera: null, ...defaults });
  return flowState.get(key);
}

function explorationCanvas(host, markup, state, { anchor = "", focusLabel = "" } = {}) {
  host.innerHTML = '<div class="exStage" tabindex="0" role="region" aria-label="Canvas. Arraste o fundo ou use as setas para mover, mais e menos para ampliar ou reduzir.">' +
    '<div class="exWorld">' + markup + '</div></div>' +
    '<div class="exZoom"><button type="button" data-zoom="out" aria-label="Reduzir">−</button>' +
    '<output aria-label="Zoom"></output><button type="button" data-zoom="in" aria-label="Ampliar">+</button>' +
    '<button type="button" data-zoom="fit">Enquadrar</button>' +
    (focusLabel ? '<button type="button" data-zoom="anchor">' + esc(focusLabel) + '</button>' : "") + '</div>';
  const stage = host.querySelector(".exStage"), world = host.querySelector(".exWorld");
  const level = host.querySelector("output");
  const pointers = new Map();
  let drag = null, pinch = null, space = false;
  const camera = state.camera ||= { x: 20, y: 20, z: 1 };
  const placeAtAnchor = anchor && !state.anchorPlaced;
  const bounds = () => stage.getBoundingClientRect();
  function paint() {
    world.style.transform = `translate(${camera.x}px,${camera.y}px) scale(${camera.z})`;
    stage.style.backgroundPosition = `${camera.x}px ${camera.y}px`;
    stage.style.backgroundSize = `${24 * camera.z}px ${24 * camera.z}px`;
    level.value = Math.round(camera.z * 100) + "%";
  }
  function zoom(value, x, y, beforeX = x, beforeY = y) {
    const z = Math.max(0.035, Math.min(3, value)), ratio = z / camera.z;
    Object.assign(camera, { x: x - (beforeX - camera.x) * ratio, y: y - (beforeY - camera.y) * ratio, z });
    paint();
  }
  function fit() {
    const rect = bounds();
    const z = Math.max(0.035, Math.min(1, (rect.width - 48) / world.offsetWidth,
      (rect.height - 66) / world.offsetHeight));
    Object.assign(camera, { x: Math.max(18, (rect.width - z * world.offsetWidth) / 2), y: 24, z });
    paint();
  }
  function focusAnchor() {
    const target = [...world.querySelectorAll("[data-version-node]")].find((node) => node.dataset.versionNode === anchor);
    if (!target) return fit();
    const rect = bounds();
    const z = Math.min(1, Math.max(.66, (rect.width - 48) / 565));
    const x = rect.width - 30 - (target.offsetLeft + target.offsetWidth) * z;
    const y = Math.min(87, Math.max(32, rect.height * .15)) - target.offsetTop * z;
    Object.assign(camera, { x: Math.min(22, x), y, z });
    state.anchorPlaced = true;
    paint();
  }
  function centered(ratio) {
    const rect = bounds();
    zoom(camera.z * ratio, rect.width / 2, rect.height / 2);
  }
  host.querySelector(".exZoom").onclick = (event) => {
    const action = event.target.dataset.zoom;
    if (action === "fit") fit();
    if (action === "anchor") focusAnchor();
    if (action === "in" || action === "out") centered(action === "in" ? 1.2 : 1 / 1.2);
  };
  stage.addEventListener("wheel", (event) => {
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) {
      const rect = bounds();
      zoom(camera.z * Math.exp(-event.deltaY * .012), event.clientX - rect.left, event.clientY - rect.top);
      return;
    }
    const factor = event.deltaMode === 1 ? 18 : 1;
    camera.x -= (event.shiftKey ? event.deltaY : event.deltaX) * factor;
    camera.y -= (event.shiftKey ? 0 : event.deltaY) * factor;
    paint();
  }, { passive: false });
  function measurePinch() {
    const [a, b] = pointers.values(), rect = bounds();
    return { x: (a.x + b.x) / 2 - rect.left, y: (a.y + b.y) / 2 - rect.top,
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  }
  stage.onpointerdown = (event) => {
    if (event.button !== 0 && event.button !== 1) return;
    if (event.pointerType !== "touch" && !space && event.button !== 1 && event.target.closest("button,a")) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      pinch = measurePinch();
      for (const id of pointers.keys()) stage.setPointerCapture(id);
    }
    if (pointers.size !== 1) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, active: false };
    if (event.pointerType !== "touch") {
      stage.setPointerCapture(event.pointerId);
      event.preventDefault();
      stage.focus({ preventScroll: true });
    }
  };
  stage.onpointermove = (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch && pointers.size === 2) {
      const next = measurePinch();
      zoom(camera.z * next.distance / pinch.distance, next.x, next.y, pinch.x, pinch.y);
      pinch = next;
      return;
    }
    if (pinch || drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.active && Math.hypot(dx, dy) < 5) return;
    if (!drag.active) stage.setPointerCapture(event.pointerId);
    Object.assign(drag, { active: true, x: event.clientX, y: event.clientY });
    stage.classList.add("dragging");
    camera.x += dx;
    camera.y += dy;
    paint();
  };
  const stop = (event) => {
    pointers.delete(event.pointerId);
    if (drag?.id === event.pointerId) drag = null;
    if (!pointers.size) pinch = null;
    stage.classList.remove("dragging");
  };
  stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = stop;
  stage.onpointerleave = (event) => {
    if (!stage.hasPointerCapture(event.pointerId)) stop(event);
  };
  stage.onkeydown = (event) => {
    if (event.target !== stage) return;
    const moves = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] };
    const move = moves[event.key];
    if (move) {
      camera.x += move[0]; camera.y += move[1]; paint();
    } else if (event.key === "=" || event.key === "+") centered(1.2);
    else if (event.key === "-") centered(1 / 1.2);
    else if (event.key.toLowerCase() === "f") fit();
    else if (event.key === " ") space = true;
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  stage.onkeyup = () => { space = false; };
  stage.onblur = () => { space = false; };
  stage.onfocusin = (event) => {
    if (event.target === stage) return;
    const outer = bounds(), inner = event.target.getBoundingClientRect();
    stage.scrollLeft = stage.scrollTop = 0;
    if (inner.right < outer.left || inner.left > outer.right ||
        inner.bottom < outer.top || inner.top > outer.bottom) {
      camera.x += outer.left + 24 - inner.left;
      camera.y += outer.top + 24 - inner.top;
      paint();
    }
  };
  if (placeAtAnchor) focusAnchor();
  else paint();
}

function flowModel() {
  const { journeys, byId } = nativePlanData();
  const interfaces = KB.pages.filter((page) => page.source === "screens" && !page.archived);
  const screenLinks = (record) => nativePlanLinks(record).map(({ target }) => byId.get(target))
    .filter((page) => page?.source === "screens");
  return {
    interfaces,
    journeys: journeys.map(({ record, steps }) => ({
      record,
      steps: steps.map((step) => ({
        record: step.record,
        screens: [...new Set([...screenLinks(step.record), ...step.stories.flatMap(({ record }) => screenLinks(record))])],
        stories: step.stories.map(({ record }) => record),
      })),
    })),
  };
}

function interfacePreview(page) {
  const captures = (L.surfaces || []).filter((surface) => surface.screen === page.sourceKey);
  const capture = captures.find((surface) => surface.images?.some(file));
  const image = capture?.images.find(file);
  const cover = interfaceMediaUrl(page.cover) && page.cover;
  const attached = (page.blocks || []).find((block) => block.type === "image" && interfaceMediaUrl(block.url))?.url;
  const url = cover || (image ? "/img/" + file(image) : attached);
  return {
    image: url,
    picture: url ? versionPicture(url) : "",
    evidence: cover ? "Capa do registro" : capture?.evidence || (attached ? "Imagem do registro" : "Sem captura"),
    detail: page.summary,
  };
}

function explorationRecord(page, label = esc(page.title), css = "", preview = "") {
  return '<a class="' + css + '" data-ex-record="' + esc(page.id) + '"' +
    (preview ? ' data-ex-preview="' + esc(preview) + '"' : "") +
    ' href="/#p/' + encodeURIComponent(page.id) + '">' + label + '</a>';
}

function explorationCard({ page, picture, evidence, detail, title, action, key, preview, tools, current }, pin) {
  const label = '<span class="exPreview">' + (picture || ic(page?.icon || "FileText")) + '</span>' +
    '<span class="exCardText">' + (evidence ? '<small>' + esc(evidence) + '</small>' : '') +
    '<strong>' + esc(title || page?.title) + '</strong>' +
    (detail ? '<span title="' + esc(detail) + '">' + esc(detail) + '</span>' : '') + '</span>';
  return '<article class="exCard' + (current ? " wsFlowSelected" : "") + '">' +
    (page ? explorationRecord(page, label, "exCardLink", preview) : b(action, label, "exCardLink")) +
    (tools ? '<div class="ivCardActions">' + tools + '</div>' : "") +
    (pin == null ? '' : '<button class="exPin" type="button" data-ex-pin="' + esc(key) +
      '" aria-label="' + (pin ? 'Retirar da mesa' : 'Fixar na mesa') + '" aria-pressed="' + pin +
      '">' + ic(pin ? "Check" : "Plus") + '</button>') + '</article>';
}

function flowCard(page, observed = false, current = "") {
  const shown = screenPresentation(page, observed ? "observed" : "");
  return explorationCard({
    page, ...shown, preview: shown.version?.id || "observed", current: page.id === current,
  });
}

function flowChips(stories) {
  return !stories.length ? "" : '<details class="exStories"><summary>' +
    stories.length + (stories.length === 1 ? ' story' : ' stories') + '</summary>' +
    stories.map((page) => explorationRecord(page)).join("") + '</details>';
}

function flowLane(journey, byJourney, observed, current) {
  const related = [...new Set(nativePlanLinks(journey.record)
    .map(({ target }) => byJourney.get(target)).filter(Boolean))];
  return '<section class="exLane"><div class="exLaneHeading"><h3>' +
    explorationRecord(journey.record) + '</h3>' +
    (journey.record.summary ? '<p>' + esc(journey.record.summary) + '</p>' : '') +
    (related.length ? '<div class="exRelated">Jornadas relacionadas ' + related.map((page) =>
      '<button type="button" data-flow-choice="' + esc(page.id) + '">' + esc(page.title) + ' ↗</button>').join("") + '</div>' : '') +
    '</div>' + (journey.steps.length ? '<ol class="exSteps">' + journey.steps.map((step, index) =>
      '<li class="exStep"><div class="exStepTop"><span aria-hidden="true">' + String(index + 1).padStart(2, "0") +
      '</span>' + explorationRecord(step.record) + '</div><div class="exStepBody">' +
      (step.screens.length ? step.screens.map((page) => flowCard(page, observed, current)).join("") : '<p class="exEmptyStep">Sem interface vinculada</p>') +
      flowChips(step.stories) + '</div></li>').join("") + '</ol>' :
      '<p class="exEmptyStep">Nenhum passo registrado.</p>') + '</section>';
}

function flowSelect(label, choices, value) {
  return '<label class="exSelect"><span>' + esc(label) + '</span><select aria-label="' + esc(label) + '">' +
    choices.map(([id, title]) => '<option value="' + esc(id) + '"' + (id === value ? ' selected' : '') +
      '>' + esc(title) + '</option>').join("") + '</select></label>';
}

function pressedViews(views, current, attr) {
  return '<div class="exModes" role="group" aria-label="Visualização">' + views.map(([value, label, icon]) =>
    '<button type="button" ' + attr + '="' + esc(value) + '" aria-pressed="' + (current === value) + '">' +
    ic(icon) + esc(label) + '</button>').join("") + '</div>';
}

function explorationOpen(event) {
  const record = event.target.closest("[data-ex-record]");
  if (!record || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  event.preventDefault();
  record8(record.dataset.exRecord, {preview:record.dataset.exPreview});
  return true;
}

function flowHash(state) {
  const query = new URLSearchParams();
  if (state.journey) query.set("jornada", state.journey);
  if (state.screenId) query.set("tela", state.screenId);
  if (state.list === "gallery") query.set("visao", "interfaces");
  if (state.view && state.view !== "preview") query.set("modo", workspacePaths[state.view]);
  if (state.version) query.set("edicao", state.version);
  if (state.from) query.set("de", state.from);
  if (state.to) query.set("para", state.to);
  return "#fluxos" + (query.size ? "?" + query : "");
}

function flowRoute() {
  const [route, query] = location.hash.slice(1).split("?");
  if (route !== "fluxos") return false;
  const params = new URLSearchParams(query);
  const state = explorationState("full-flow", {});
  Object.assign(state, {
    journey: params.get("jornada") || "",
    screenId: params.get("tela") || "",
    list: params.get("visao") === "interfaces" ? "gallery" : "steps",
    view: workspaceModes[params.get("modo")] || "preview",
    version: params.get("edicao") || (params.get("fonte") === "produto" ? "observed" : ""),
    from: params.get("de") || "",
    to: params.get("para") || "",
    properties: false, interactive: false,
  });
  pos.p = "journey-flow";
  render();
  return true;
}

function flowPage() {
  return '<div class="wsStandalone" data-flow-key="full-flow"></div>';
}

function mountFlows() {
  document.querySelectorAll("[data-flow-key]").forEach((root) => {
    const key = root.dataset.flowKey, start = root.dataset.flowJourney || "";
    const state = explorationState(key, { journey: start, list: "steps", view: "preview", start });
    state.navId ||= "interface-nav-" + key.replace(/[^a-zA-Z0-9_-]/g, "-");
    if (key !== "full-flow" && state.start !== start)
      Object.assign(state, { journey: start, start, screenId: "" });
    mountInterfaceWorkspace(root, state, (selection) => {
      if (key !== "full-flow") return;
      if (!$("#rDrawer")) history.replaceState(null, "", flowHash(selection));
      if (window.parent !== window && new URLSearchParams(location.search).has("block"))
        window.parent.postMessage({
          type: "adl:journey-flow", journey: selection.journey,
          mode: selection.list === "gallery" ? "interfaces" : "flow",
        }, location.origin);
    });
  });
}

function mesaCatalog() {
  const catalog = new Map();
  for (const page of KB.pages) {
    if (page.archived || !["library", "design"].includes(page.area)) continue;
    if (page.area === "library" && page.parent) {
      const key = "library/" + page.id;
      const preview = interfacePreview(page);
      catalog.set(key, { key, source: "library", page, title: page.title, detail: page.summary,
        evidence: page.kind, picture: preview.picture });
    }
    for (const block of page.blocks.filter((block) => block.type === "collection")) {
      if (!["screens", "studies", "components", "rounds", "brand", "diagrams", "tokens", "history"].includes(block.source)) continue;
      const source = block.source === "brand" ? "rounds" : block.source;
      for (const row of kcSelected(block, kcRows(block))) {
        const key = (source === "diagrams" ? "arch" : source) + "/" + row.id;
        if (catalog.has(key)) continue;
        const preview = source === "screens" && row.page ? screenPresentation(row.page) : { picture: row.pic };
        catalog.set(key, { key, source, page: row.page, title: row.t,
          evidence: preview.evidence || kbSrc[source], picture: preview.picture,
          detail: row.d, action: row.action,
          preview: preview.version?.id || (source === "screens" ? "observed" : ""),
          tools: source === "screens" && row.page ? interfaceVersionActions(row.page) : "" });
      }
    }
  }
  return catalog;
}

function mesaView() {
  return '<div class="exMesa"><div class="exToolbar">' +
    pressedViews([["canvas", "Canvas", "Route"], ["gallery", "Galeria", "LayoutGrid"], ["compare", "Comparar", "Columns2"]], wbView, "data-mesa-mode") +
    '<div data-mesa-tools></div>' +
    b("biblioteca", ic("ArrowUpRight") + "Biblioteca", "exLibrary") +
    '</div><div data-mesa-content></div></div>';
}

let wbView = "gallery";
function wbGallery() {
  return explorationState("mesa", { source: "", q: "", pinned: false });
}

function mountMesa() {
  const root = document.querySelector(".exMesa");
  if (!root) return;
  const state = wbGallery(), work = bench();
  if (wbView === "compare") return;
  const catalog = mesaCatalog();
  for (const key of work.keys) {
    if (catalog.has(key)) continue;
    const [source] = key.split("/");
    const material = wbItem(key);
    if (material.t === "Registro indisponível") continue;
    catalog.set(key, { key, source, title: material.t, detail: material.d,
      evidence: material.label, action: material.route, pinnedOnly: true });
  }
  const label = (source) => source === "library" ? "Páginas da Biblioteca" : kbSrc[source] || sections[source] || source;
  const options = [...new Set([...catalog.values()].map(({ source }) => source))];
  if (!options.includes(state.source)) state.source = "";
  const tools = root.querySelector("[data-mesa-tools]"), content = root.querySelector("[data-mesa-content]");
  tools.innerHTML = '<div class="exMesaFilters">' +
    '<label class="exSearch">' + ic("Search") + '<input type="search" placeholder="Buscar no acervo" aria-label="Buscar no acervo" value="' + esc(state.q) + '"></label>' +
    flowSelect("Tipo", [["", "Todos os tipos"], ...options.map((id) => [id, label(id)])], state.source) +
    '<label class="exPinned"><input type="checkbox"' + (state.pinned ? " checked" : "") + '> Nesta mesa</label>' +
    '<span class="exCount" role="status"></span></div>';
  function display() {
    const q = norm(state.q);
    const current = [...catalog.values()].filter((item) =>
      (!state.source || item.source === state.source) &&
      (work.keys.includes(item.key) || (!state.pinned && !item.pinnedOnly)) &&
      norm([item.title, item.detail, item.evidence].join(" ")).includes(q));
    tools.querySelector(".exCount").textContent = current.length + (current.length === 1 ? " material" : " materiais");
    function cards(items) {
      return items.map((item) => explorationCard(item, work.keys.includes(item.key))).join("");
    }
    content.className = "";
    if (!current.length) content.innerHTML = '<p class="exEmpty">Nenhum material com esses filtros.</p>';
    else if (wbView === "canvas") {
      content.className = "exCanvas";
      explorationCanvas(content, options.map((source) => {
        const group = current.filter((item) => item.source === source);
        return group.length ? '<section class="exShelf"><h3>' + esc(label(source)) +
          '</h3><div>' + cards(group) + '</div></section>' : "";
      }).join(""), state);
    } else content.innerHTML = '<div class="exGallery">' + cards(current) + '</div>';
  }
  tools.querySelector("select").onchange = (event) => {
    state.source = event.target.value;
    state.camera = null;
    display();
  };
  tools.querySelector('input[type="checkbox"]').onchange = (event) => {
    state.pinned = event.target.checked;
    state.camera = null;
    display();
  };
  tools.querySelector('input[type="search"]').oninput = (event) => {
    state.q = event.target.value;
    state.camera = null;
    display();
  };
  content.onclick = (event) => {
    if (explorationOpen(event)) return;
    const pin = event.target.closest("[data-ex-pin]");
    if (!pin) return;
    const key = pin.dataset.exPin, old = work.keys.includes(key);
    work.keys = old ? work.keys.filter((item) => item !== key) : [key, ...work.keys];
    writeBench();
    history.replaceState(null, "", wbURL());
    display();
    ([...content.querySelectorAll("[data-ex-pin]")].find((el) => el.dataset.exPin === key) ||
      tools.querySelector('input[type="checkbox"]')).focus({ preventScroll: true });
  };
  display();
}
