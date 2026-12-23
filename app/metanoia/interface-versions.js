const interfaceVersionRoute = /^#interface\/([a-zA-Z0-9_.-]{1,160})\/(previa|comparar|rodadas|fluxo)(?:\?(.*))?$/;
const interfaceMediaUrl = (url) => /^\/(api\/blob\/[a-f0-9]{64}|img\/[a-f0-9]+\.(png|jpe?g|webp)|preview\/[a-zA-Z0-9_-]+)$/.test(url || "");
const versionFieldNames = {
  "redesign-current": ["Redesign vigente"],
  modelo: ["Versão anterior", "Versão Campo Aberto anterior"],
};
const versionLinkTo = (page, name) => nativePlanLinks(page)
  .find((field) => field.id === name || versionFieldNames[name]?.includes(field.name))?.target;
let versionCache, interfaceView;

function interfaceVersionIndex() {
  if (versionCache?.revision === KB.revision) return versionCache;
  const pages = new Map(KB.pages.filter((page) => !page.archived).map((page) => [page.id, page]));
  const screens = new Map([...pages.values()].filter((page) => page.source === "screens").map((page) => [page.sourceKey, page]));
  const sets = new Map();
  const rounds = new Map(R.map((round) => [round.id, round]));
  const add = (screen, page) => {
    if (!screen || !page || screen.id === page.id) return;
    if (!sets.has(screen.id)) sets.set(screen.id, new Map());
    sets.get(screen.id).set(page.id, page);
  };
  for (const round of rounds.values())
    add(screens.get(round.screen), pages.get(kcId8("rounds", round.id)));
  for (const page of pages.values()) {
    for (const field of nativePlanLinks(page)) {
      const screen = pages.get(field.target);
      if (screen?.source !== "screens") continue;
      const documented = ["Interface do produto", "Interface em estudo"].includes(field.name) &&
        page.blocks.some((block) => block.type === "html");
      if (page.source === "rounds" || page.kind === "Protótipo" || documented) add(screen, page);
    }
  }
  for (const screen of screens.values()) {
    const active = pages.get(versionLinkTo(screen, "redesign-current"));
    add(screen, active);
    if (active) add(screen, pages.get(versionLinkTo(active, "modelo")));
  }
  return versionCache = { revision: KB.revision, pages, screens, sets, rounds };
}

function interfaceVersionSet(screen) {
  const { sets, pages, rounds } = interfaceVersionIndex();
  const versions = sets.get(screen?.id) || new Map();
  const active = screen && versions.get(versionLinkTo(screen, "redesign-current"));
  const previous = active && versions.get(versionLinkTo(active, "modelo"));
  const history = (page) => rounds.get(page.sourceKey);
  const parents = (page) => {
    const round = history(page);
    const stack = [
      versionLinkTo(page, "modelo"),
      ...nativePlanLinks(page).filter((field) => ["Origem do estudo", "Versão aprovada"].includes(field.name)).map((field) => field.target),
      ...[round?.from, round?.alsoFrom, ...(round?.parts || []).map(({ round }) => round)]
        .filter(Boolean).map((key) => kcId8("rounds", key)),
    ];
    return [...new Set(stack)].filter((key) => versions.has(key) && key !== page.id);
  };
  return { versions, active, previous, history, parents, pages };
}

function versionPicture(url) {
  return '<img loading="lazy" alt="" src="' + esc(url) + '">';
}

function versionMedia(page, model) {
  const pair = model.previous?.id === page.id && model.active?.comparison;
  const preview = "/preview/" + page.sourceKey;
  const image = [pair?.previousCover, page.cover, ...(page.blocks || []).filter((block) => block.type === "image").map((block) => block.url),
    D.previews.includes(preview) ? preview : ""].find(interfaceMediaUrl);
  const archived = model.history(page);
  const blob = [pair?.previousHtml, (page.blocks || []).find((block) => block.type === "html" && kbHtmlUrl(block.url))?.url].find(kbHtmlUrl);
  const legacy = archived && /^[a-zA-Z0-9_-]+$/.test(archived.id);
  return {
    image, url: blob || (legacy ? "/round/" + archived.id : ""),
    // These legacy rounds are nested inside the existing script-only Lab sandbox.
    legacy: !!legacy,
  };
}

function screenPresentation(screen, choice = "") {
  const model = interfaceVersionSet(screen);
  const version = choice === "observed" ? null : choice ? model.versions.get(choice) : model.active;
  const media = version && versionMedia(version, model);
  const observed = interfacePreview(screen);
  return {
    ...observed,
    ...(!version ? {} : {
      picture: media.image ? versionPicture(media.image) : "",
      image: media.image,
      evidence: version.id === model.active?.id
        ? nativePlanValue(version, "edition") || "Redesign vigente"
        : version.title,
    }),
    version,
  };
}

function interfaceVersionActions(screen, iconsOnly = false) {
  const model = interfaceVersionSet(screen);
  if (!model.versions.size) return "";
  return (model.active && model.previous
    ? b("iv:compare:" + screen.id, ic("Columns2") + (iconsOnly ? "" : "Comparar"), "ivAction", "Comparar versões de " + screen.title)
    : "") +
    b("iv:tree:" + screen.id, ic("GitBranch") + (iconsOnly ? "" : "Rodadas"), "ivAction", "Ver rodadas de " + screen.title);
}

function interfaceDrawerPreview(screen, choice) {
  const shown = screenPresentation(screen, choice);
  const { active } = interfaceVersionSet(screen);
  const actions = interfaceVersionActions(screen);
  if (!shown.image && !actions) return "";
  return '<section class="ivDrawerPreview" aria-label="Prévia da interface">' +
    '<div class="ivDrawerBar"><strong>' + esc(shown.evidence) + '</strong>' +
    (active ? b("iv:preview:" + screen.id + ":" + (shown.version ? "observed" : active.id),
      shown.version ? "Produto observado" : "Redesign vigente", "ivAction") : "") + '</div>' +
    (shown.image ? '<a href="' + esc(shown.image) + '" target="_blank" rel="noopener" aria-label="Abrir imagem em tamanho original">' +
      '<img src="' + esc(shown.image) + '" alt="Prévia de ' + esc(screen.title) + '"></a>' : "") +
    '<div class="ivDrawerBar">' + actions +
    (shown.version ? b("kb:go:" + shown.version.id, ic("ArrowUpRight") + "Abrir protótipo", "ivAction") : "") +
    "</div></section>";
}

function interfaceUrl(screenId, view, from, to, choice, journey, list) {
  const query = new URLSearchParams();
  if (from) query.set("de", from);
  if (to) query.set("para", to);
  if (choice) query.set("edicao", choice);
  if (journey) query.set("jornada", journey);
  if (list === "steps") query.set("visao", "passos");
  return "#interface/" + encodeURIComponent(screenId) + "/" + view + (query.size ? "?" + query : "");
}

function interfaceVersionOpen(action, screenId, choice) {
  if (action === "preview") return record8(screenId, { preview: choice });
  if (!kbFind(screenId)) return;
  if ($("#rDrawer")) rClose();
  location.hash = interfaceUrl(screenId, action === "workspace" ? "previa" : action === "tree" ? "rodadas" : "comparar", "", "", choice);
}

function interfaceVersionsRoute() {
  const match = interfaceVersionRoute.exec(location.hash);
  if (!match) return false;
  const screen = kbFind(match[1]);
  if (!screen || screen.archived || screen.source !== "screens") return false;
  const params = new URLSearchParams(match[3]);
  interfaceView = explorationState("direct-interface", {});
  Object.assign(interfaceView, {
    screenId: screen.id, view: workspaceModes[match[2]], from: params.get("de") || "",
    to: params.get("para") || "", version: params.get("edicao") || "", journey: params.get("jornada") || "",
    list: params.get("visao") === "passos" ? "steps" : "gallery", properties: false, interactive: false,
    navId: "interface-nav-direct",
  });
  if (interfaceView.view === "tree") explorationState("workspace-tree/" + screen.id, {}).anchorPlaced = false;
  pos.p = "interface-versions";
  render();
  window.scrollTo(0, 0);
  return true;
}

function interfaceGraphMarkup(screen, model) {
  const versions = [...model.versions.values()].sort((a, b) =>
    (model.history(a)?.revision || 100000) - (model.history(b)?.revision || 100000) || a.title.localeCompare(b.title, "pt-BR"));
  const levels = new Map(), depths = new Map();
  function depth(page, seen) {
    if (depths.has(page.id)) return depths.get(page.id);
    if (seen.has(page.id)) return 0;
    const parents = model.parents(page).map((key) => depth(model.versions.get(key), new Set([...seen, page.id])));
    const value = 1 + Math.max(0, ...parents);
    depths.set(page.id, value);
    return value;
  }
  const points = new Map([[screen.id, { x: 0, y: 0 }]]);
  for (const page of versions) {
    const column = depth(page, new Set());
    const row = levels.get(column) || 0;
    levels.set(column, row + 1);
    points.set(page.id, { x: column * 298, y: row * 224 });
  }
  const width = 248 + Math.max(...[...points.values()].map((at) => at.x));
  const height = 204 + Math.max(...[...points.values()].map((at) => at.y));
  const edges = versions.flatMap((page) => {
    const parents = model.parents(page);
    const end = points.get(page.id);
    return (parents.length ? parents : [screen.id]).map((parent) => {
      const start = points.get(parent);
      const x1 = start.x + 248, x2 = end.x - 5, y1 = start.y + 70, y2 = end.y + 70;
      const handle = (x2 - x1) * 0.52;
      return '<path class="' + (parents.length ? "" : "ivScreenEdge") + '" d="M' + x1 + ' ' + y1 +
        ' C' + (x1 + handle) + ' ' + y1 + ' ' + (x2 - handle) + ' ' + y2 + ' ' + x2 + ' ' + y2 + '"/>';
    });
  }).join("");
  function tile(page) {
    const root = page.id === screen.id;
    const { x, y } = points.get(page.id);
    const image = root ? interfacePreview(screen).image : versionMedia(page, model).image;
    const label = root ? "Produto observado" : page.id === model.active?.id || page.id === model.previous?.id
      ? versionLabel(page, model) : model.history(page)?.date?.slice(0, 10) || page.kind;
    const parents = root ? [] : model.parents(page);
    return '<article class="ivNode' + (page.id === model.active?.id ? " ivNodeActive" : "") +
      '" style="left:' + x + 'px;top:' + y + 'px" data-version-node="' + esc(page.id) + '">' +
      explorationRecord(page, '<span class="ivNodeArt">' + (image ? versionPicture(image) : ic("FileText")) +
        '</span><span class="ivNodeTitle"><span class="ivNodeMeta"><small>' + esc(label) + '</small>' +
        (page.id === model.active?.id ? '<span class="wsCurrent">Vigente</span>' : "") +
        '</span><strong>' + esc(page.title) + '</strong></span>') +
      (parents.length ? '<div class="ivNodeParents" title="' +
        esc(parents.map((key) => model.versions.get(key).title).join(" · ")) + '">' +
        (parents.length === 1 ? '1 origem ligada' : parents.length + ' origens ligadas') + '</div>' : "") + '</article>';
  }
  return '<div class="ivGraph" style="width:' + width + 'px;height:' + height + 'px">' +
    '<svg width="' + width + '" height="' + height + '" aria-hidden="true">' +
    '<defs><marker id="ivArrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3 0 6" fill="none" stroke="#698775"/></marker></defs>' +
    edges + '</svg>' + [screen, ...versions].map(tile).join("") + '</div>';
}

function interfaceComparables(model) {
  return [...model.versions.values()].filter((page) => {
    const media = versionMedia(page, model);
    return (page.kind !== "Investigação" || media.image) && (media.image || media.url);
  });
}

function comparePair(model, state) {
  const options = interfaceComparables(model);
  const keys = new Map(options.map((page) => [page.id, page]));
  const to = keys.get(state.to) || model.active && keys.get(model.active.id) || options.at(-1);
  const requested = keys.get(state.from) || model.previous && keys.get(model.previous.id);
  const from = requested && requested !== to ? requested : options.find((page) => page !== to);
  return { options, from, to };
}

function versionLabel(page, model) {
  if (page.id === model.active?.id) return nativePlanValue(page, "edition") || "Redesign vigente";
  if (page.id === model.previous?.id)
    return /campo aberto/i.test(page.title + " " + page.summary) ? "Campo Aberto anterior" : "Versão anterior";
  return page.title;
}

function mountInterfaceVersions(main) {
  let root = main.querySelector("[data-interface-workspace]");
  if (!root) {
    main.innerHTML = '<div class="wsStandalone" data-interface-workspace></div>';
    root = main.firstElementChild;
  }
  mountInterfaceWorkspace(root, interfaceView, (state) => {
    if (!state.screenId) return;
    const url = interfaceUrl(state.screenId, workspacePaths[state.view], state.from, state.to,
      state.version, state.journey, state.list);
    if (!$("#rDrawer")) history.replaceState(null, "", url);
  });
}
