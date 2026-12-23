const workspaceViews = [
  ["preview", "Prévia", "Image"],
  ["compare", "Comparar", "Columns2"],
  ["tree", "Rodadas", "GitBranch"],
  ["flow", "Fluxo", "Route"],
];
const workspacePaths = { preview: "previa", compare: "comparar", tree: "rodadas", flow: "fluxo" };
const workspaceModes = Object.fromEntries(Object.entries(workspacePaths).map(([mode, path]) => [path, mode]));

function workspaceScreenButton(screen, selected) {
  const item = screenPresentation(screen);
  return '<button type="button" class="wsScreen" data-ws-screen="' + esc(screen.id) + '"' +
    (selected ? ' aria-current="true"' : "") + '><span class="wsThumb">' +
    (item.picture || ic("PanelsTopLeft")) + '</span><span><strong>' + esc(screen.title) +
    '</strong>' + (!item.version ? '<small>' + esc(item.image ? "Produto observado" : "Sem captura") + '</small>' : "") +
    "</span>" + (selected ? ic("ChevronRight") : "") + "</button>";
}

function workspaceGroups(journey, screens, state) {
  if (journey && state.list === "steps")
    return journey.steps.map((step, index) => ({
      label: step.record.title, ordinal: String(index + 1).padStart(2, "0"), rows: step.screens,
    }));
  return [{ label: "", rows: screens }];
}

function workspaceList(grouped, state) {
  const query = norm(state.search || "");
  const matches = (screen) => !query || norm([screen.title, screen.summary, screen.group].join(" ")).includes(query);
  const rows = grouped.map((group) => ({ ...group, rows: group.rows.filter(matches) }));
  if (query && !rows.some((group) => group.rows.length)) return '<p class="wsListEmpty">Nenhuma interface encontrada.</p>';
  return rows.map((group) => {
    if (query && !group.rows.length) return "";
    return '<section class="wsGroup">' + (group.label ?
      '<h3><small>' + esc(group.ordinal) + '</small>' + esc(group.label) + '</h3>' : "") +
      (group.rows.map((screen) => workspaceScreenButton(screen, screen.id === state.screenId)).join("") ||
        '<p class="wsListEmpty">Sem interface vinculada</p>') + '</section>';
  }).join("");
}

function workspaceNavigator(journeys, journey, screens, grouped, state) {
  return '<aside class="wsNavigator" aria-label="Navegar interfaces" id="' + esc(state.navId) + '"' +
    (state.navOpen ? ' data-expanded="true"' : "") + '><div class="wsNavSetup">' +
    '<div class="wsNavTitle"><strong>Interfaces</strong><small data-ws-count>' +
    screens.length + '</small></div>' +
    flowSelect("Jornada", [["", "Todas as jornadas"], ...journeys.map(({ record }) => [record.id, record.title])],
      journey?.record.id || "") +
    (journey ? pressedViews([["steps","Passos","Route"],["gallery","Galeria","LayoutGrid"]], state.list, "data-ws-list") : "") +
    '<label class="wsSearch">' + ic("Search") + '<input type="search" data-ws-search aria-label="Buscar interfaces" placeholder="Buscar interfaces" value="' + esc(state.search || "") + '"></label>' +
    '</div><div class="wsList" data-list="' + (!journey || state.list === "gallery" ? "gallery" : "steps") + '">' + workspaceList(grouped, state) + '</div></aside>';
}

function workspaceTabs(view, canCompare, hasVersions, hasFlow) {
  const enabled = workspaceViews.filter(([mode]) =>
    mode === "preview" || mode === "compare" && canCompare || mode === "tree" && hasVersions || mode === "flow" && hasFlow);
  return pressedViews(enabled, view, "data-ws-view");
}

function workspaceTitle(screen, state, canCompare, hasVersions, hasFlow, nativePage) {
  return '<div class="wsHeading"><div class="wsIdentity"><div class="wsOverline">' +
    '<a href="#p/interfaces">Interfaces</a>' +
    (screen?.summary ? '<span class="wsRoute">' + esc(screen.summary) + '</span>' : "") +
    (nativePage ? b("kb:arrange", ic("SlidersHorizontal"), "wsPageEdit", "Organizar página") : "") +
    '</div><h1>' + esc(screen?.title || "Fluxo de jornadas") + '</h1></div>' +
    '<div class="wsHeadingActions"><button type="button" class="wsNavToggle" data-ws-nav aria-expanded="' +
    !!state.navOpen + '" aria-controls="' + esc(state.navId) + '">' + ic("PanelsTopLeft") + 'Escolher tela</button>' +
    '<button type="button" class="wsCanvasFocus" data-ws-wide aria-pressed="' + !!state.wide + '" title="' +
    (state.wide ? "Mostrar navegação" : "Ampliar área") + '" aria-label="' +
    (state.wide ? "Mostrar navegação" : "Ampliar área") + '">' + ic(state.wide ? "PanelLeftOpen" : "Maximize") + '</button>' +
    workspaceTabs(state.view, canCompare, hasVersions, hasFlow) + "</div></div>";
}

function workspaceVersionSelect(label, choices, value) {
  return '<label class="wsVersionSelect"><span class="sr-only">' + esc(label) + '</span><select aria-label="' + esc(label) + '">' +
    choices.map(([id, text]) => '<option value="' + esc(id) + '"' + (value === id ? " selected" : "") +
      '>' + esc(text) + '</option>').join("") + '</select></label>';
}

function workspaceZoomTools() {
  return '<div class="wsZoomTools" data-ws-tools role="group" aria-label="Zoom">' +
    '<button type="button" data-ws-zoom="out" aria-label="Reduzir">−</button>' +
    '<output data-zoom-level aria-label="Nível de zoom">100%</output>' +
    '<button type="button" data-ws-zoom="in" aria-label="Ampliar">+</button>' +
    '<button class="wsZoomFit" type="button" data-ws-zoom="fit">Enquadrar</button></div>';
}

function workspaceZoomFrame(image, title) {
  if (!image) return '<div class="wsNoPreview">' + ic("Image") + '<p>Captura indisponível</p></div>';
  return '<div class="wsImageFrame" tabindex="0" data-zoom-frame role="region" aria-label="' +
    esc(title) + '. Use mais e menos para zoom e as setas para mover.">' +
    '<img draggable="false" src="' + esc(image) + '" alt="' + esc(title) + '"></div>';
}

function workspacePrototype(title) {
  return '<div class="wsPrototype"><p class="kbHtmlStatus" role="status">Carregando protótipo…</p>' +
    '<iframe hidden class="kbHtmlFrame" sandbox="allow-scripts allow-downloads" title="' + esc(title) + '"></iframe></div>';
}

function workspacePreview(screen, model, state) {
  if (!screen) return "";
  const shown = screenPresentation(screen, state.version);
  const media = shown.version && versionMedia(shown.version, model);
  const choices = [["observed", "Produto observado"], ...[...model.versions.values()]
    .sort((a, b) => (b.id === model.active?.id) - (a.id === model.active?.id))
    .map((page) => [page.id, versionLabel(page, model)])];
  const isCurrent = shown.version?.id === model.active?.id && !!model.active;
  const interactive = !!(state.interactive && media?.url);
  return '<div class="wsPreview" data-ws-media="' + (interactive ? "prototype" : "images") + '"><div class="wsMediaBar">' +
    '<div class="wsMediaIdentity">' +
    (choices.length > 1 ? workspaceVersionSelect("Versão", choices, shown.version?.id || "observed") : '<strong>' + esc(shown.evidence) + '</strong>') +
    (isCurrent ? '<span class="wsCurrent">Vigente</span>' : "") + '</div>' +
    '<div class="wsMediaActions">' +
    (media?.url ? pressedViews([["images","Captura","Image"],["prototype","Protótipo","Play"]], interactive ? "prototype" : "images", "data-ws-media-mode") : "") +
    (!interactive && shown.image ? workspaceZoomTools() : "") +
    '</div></div>' +
    (interactive ? workspacePrototype(shown.version.title) : workspaceZoomFrame(shown.image, "Prévia de " + screen.title)) +
    "</div>";
}

function workspaceComparePanel(page, model, pair, side, interactive) {
  const media = versionMedia(page, model);
  const label = versionLabel(page, model);
  const options = pair.options.map((version) => [version.id, versionLabel(version, model)]);
  return '<article class="wsComparePanel" aria-label="' + esc(label) + '" data-side="' + side + '"><div class="wsPanelBar">' +
    (pair.options.length > 2 ? workspaceVersionSelect(side === "from" ? "À esquerda" : "À direita", options, page.id) :
      '<strong>' + esc(label) + '</strong>') +
    (page.id === model.active?.id ? '<span class="wsCurrent">Vigente</span>' : "") + '</div>' +
    (interactive && media.url ? workspacePrototype(label) : workspaceZoomFrame(media.image, label)) + '</article>';
}

function workspaceCompare(model, pair, state) {
  const canShowPrototypes = [pair.from, pair.to].every((page) => versionMedia(page, model).url);
  const interactive = canShowPrototypes && state.interactive;
  return '<div class="wsCompare" data-ws-media="' + (interactive ? "prototype" : "images") + '"><div class="wsMediaBar">' +
    '<strong>' + (interactive ? "Protótipos" : "Zoom sincronizado") + '</strong><div class="wsMediaActions">' +
    (canShowPrototypes ? pressedViews([["images","Capturas","Image"],["prototype","Protótipos","Play"]],
      interactive ? "prototype" : "images","data-ws-media-mode") : "") +
    (interactive ? "" : workspaceZoomTools()) + '</div></div><div class="wsCompareGrid">' +
    workspaceComparePanel(pair.from, model, pair, "from", interactive) +
    workspaceComparePanel(pair.to, model, pair, "to", interactive) + '</div></div>';
}

function workspaceProperties(screen, state) {
  if (!screen) return "";
  return '<details class="wsProperties"' + (state.properties ? ' open' : "") + '><summary>' +
    ic("SlidersHorizontal") + '<strong>Propriedades</strong>' +
    ic("ChevronDown") + '</summary><div class="wsPropertiesBody"><div data-object9="' + esc(screen.id) + '"></div>' +
    b("rec:" + screen.id, ic("ArrowUpRight") + "Abrir ficha da interface", "wsQuiet") + '</div></details>';
}

function workspaceCanvas() {
  return '<div class="wsFlowCanvas exCanvas" data-ws-canvas></div>';
}

function workspaceTree(model) {
  return '<div class="wsTree"><div class="wsTreeBar"><strong>' + model.versions.size +
    (model.versions.size === 1 ? " rodada vinculada" : " rodadas vinculadas") + '</strong>' +
    '<div class="ivLegend"><span>Origem da rodada</span><span>Estudo da interface</span></div></div>' +
    '<div class="ivTree exCanvas" data-ws-tree></div></div>';
}

function mountInterfaceWorkspace(root, state, updateRoute) {
  const { journeys, interfaces } = flowModel();
  const byJourney = new Map(journeys.map((journey) => [journey.record.id, journey]));
  const journey = byJourney.get(state.journey);
  const source = journey ? [...new Set(journey.steps.flatMap((step) => step.screens))] : interfaces;
  const selected = interfaces.find((record) => record.id === state.screenId);
  const screen = selected || source.find((record) => interfaceVersionSet(record).active) || source[0];
  if (state.screenId !== screen?.id) state.screenId = screen?.id || "";
  const model = screen && interfaceVersionSet(screen);
  const pair = model && comparePair(model, state);
  const canCompare = !!(pair?.from && pair?.to);
  if (!screen || state.view === "compare" && !canCompare || state.view === "tree" && !model?.versions.size)
    state.view = journeys.length && !screen ? "flow" : "preview";
  const hasFlow = journeys.length > 0;
  const grouped = workspaceGroups(journey, source, state);
  const signature = JSON.stringify([KB.revision,state.journey,state.screenId,state.view,state.list,
    state.version,state.from,state.to,!!state.interactive,!!state.wide]);
  if (root.dataset.workspaceSignature === signature && root.firstElementChild) return;
  const listScroll = root.querySelector(".wsList")?.scrollTop || 0;
  root.cleanWorkspace?.();
  root.cleanWorkspace = null;
  const view = state.view;
  const content = view === "flow" ? workspaceCanvas() : !screen
    ? '<p class="wsEmpty">Cadastre interfaces e vincule-as aos passos para explorar a jornada.</p>'
    : view === "compare" ? workspaceCompare(model, pair, state)
    : view === "tree" ? workspaceTree(model) : workspacePreview(screen, model, state);
  root.innerHTML = '<section class="wsStudio" aria-label="Explorar interfaces"' +
    (state.wide ? ' data-wide="true"' : "") + '>' +
    workspaceTitle(screen, state, canCompare, !!model?.versions.size, hasFlow, !!root.closest(".kbFlowPage")) +
    '<div class="wsBody">' + workspaceNavigator(journeys, journey, source, grouped, state) +
    '<div class="wsStage">' + content + workspaceProperties(screen, state) +
    '</div></div></section>';
  root.dataset.workspaceSignature = signature;
  const list = root.querySelector(".wsList");
  list.scrollTop = listScroll;
  const zoomHost = root.querySelector("[data-ws-media=images]");
  if (zoomHost) {
    const key = view === "compare" ? pair.from.id + "/" + pair.to.id : screen.id + "/" + (state.version || "");
    state.zooms ||= new Map();
    if (!state.zooms.has(key)) state.zooms.set(key, { x: .5, y: .5, z: 1 });
    root.cleanWorkspace = mountInterfaceZoom(zoomHost, state.zooms.get(key));
  }
  if (root.querySelector("[data-ws-media=prototype]")) {
    if (view === "compare") {
      for (const side of ["from", "to"]) {
        const media = versionMedia(pair[side], model);
        kbLoadHtml(root.querySelector('[data-side="' + side + '"] .wsPrototype'), media.url, { legacy: media.legacy });
      }
    } else {
      const version = screenPresentation(screen, state.version).version;
      const media = versionMedia(version, model);
      kbLoadHtml(root.querySelector(".wsPrototype"), media.url, { legacy: media.legacy });
    }
  }
  if (view === "tree") {
    const newest = [...model.versions.values()].sort((a,b) =>
      (model.history(b)?.revision || 0) - (model.history(a)?.revision || 0))[0];
    const id = model.active?.id || newest?.id;
    const camera = explorationState("workspace-tree/" + screen.id, {});
    explorationCanvas(root.querySelector("[data-ws-tree]"), interfaceGraphMarkup(screen, model), camera,
      { anchor: id, focusLabel: model.active ? "Vigente" : "Última rodada" });
  }
  if (view === "flow") {
    const shown = journey ? [journey] : journeys;
    const names = new Map(journeys.map(({record}) => [record.id,record]));
    const camera = explorationState("workspace-flow/" + (journey?.record.id || ""), {});
    explorationCanvas(root.querySelector("[data-ws-canvas]"),
      shown.map((current) => flowLane(current, names, false, screen?.id)).join(""), camera);
  }
  const properties = root.querySelector(".wsProperties");
  if (properties) {
    properties.ontoggle = () => { if (properties.isConnected) state.properties = properties.open; };
    mount9();
  }
  root.querySelector("[data-ws-search]").oninput = (event) => {
    state.search = event.target.value;
    list.innerHTML = workspaceList(grouped, state);
    list.scrollTop = 0;
  };
  function apply(change, focus) {
    Object.assign(state, change);
    updateRoute(state);
    mountInterfaceWorkspace(root, state, updateRoute);
    if (focus) root.querySelector(focus)?.focus({ preventScroll: true });
  }
  function pickScreen(id, version = "") {
    const narrow = matchMedia("(max-width: 900px)").matches;
    const focus = narrow ? '[data-ws-view="preview"]' : '[data-ws-screen="' + CSS.escape(id) + '"]';
    apply({ screenId: id, view: "preview", version, from: "", to: "",
      interactive: false, properties: false, navOpen: false }, focus);
    if (narrow) root.querySelector(".wsHeading").scrollIntoView({ block: "nearest" });
  }
  root.onchange = (event) => {
    const name = event.target.getAttribute("aria-label");
    if (name === "Jornada") {
      apply({ journey: event.target.value, screenId: "", version: "", from: "", to: "",
        properties: false, search: "", interactive: false }, '.wsNavigator select');
    } else if (name === "Versão") {
      apply({ version: event.target.value, interactive: false }, '.wsMediaIdentity select');
    } else if (["À esquerda", "À direita"].includes(name)) {
      const left = name === "À esquerda", next = event.target.value;
      apply(left ? { from: next, to: next === pair.to.id ? pair.from.id : pair.to.id } :
        { to: next, from: next === pair.from.id ? pair.to.id : pair.from.id }, '[aria-label="' + name + '"]');
    }
  };
  root.onclick = (event) => {
    const elm = event.target.closest("[data-ws-screen],[data-ws-view],[data-ws-list],[data-ws-media-mode],[data-ws-nav],[data-ws-wide],[data-flow-choice],[data-ex-record]");
    if (!elm) return;
    const action = elm.dataset;
    if (action.wsScreen) return pickScreen(action.wsScreen);
    if (action.wsView) {
      if (action.wsView === "tree" && view !== "tree")
        explorationState("workspace-tree/" + screen.id, {}).anchorPlaced = false;
      return apply({ view: action.wsView, interactive: false },
        '[data-ws-view="' + action.wsView + '"]');
    }
    if (action.wsList) return apply({ list: action.wsList }, '[data-ws-list="' + action.wsList + '"]');
    if (action.wsMediaMode) return apply({ interactive: action.wsMediaMode === "prototype" },
      '[data-ws-media-mode="' + action.wsMediaMode + '"]');
    if ("wsNav" in action) {
      state.navOpen = !state.navOpen;
      root.querySelector(".wsNavigator").toggleAttribute("data-expanded", state.navOpen);
      elm.setAttribute("aria-expanded", String(state.navOpen));
      if (state.navOpen) root.querySelector("[data-ws-search]").focus();
      return;
    }
    if ("wsWide" in action) return apply({ wide: !state.wide }, "[data-ws-wide]");
    if (action.flowChoice) return apply({ journey: action.flowChoice, screenId: "", version: "", from: "", to: "", interactive: false });
    if (action.exRecord && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
    if (action.exRecord && view === "tree" && screen && (action.exRecord === screen.id || model.versions.has(action.exRecord))) {
      event.preventDefault();
      return pickScreen(screen.id, action.exRecord === screen.id ? "observed" : action.exRecord);
    }
    if (action.exRecord && view === "flow" && interfaces.some((page) => page.id === action.exRecord)) {
      event.preventDefault();
      return pickScreen(action.exRecord);
    }
    explorationOpen(event);
  };
}
