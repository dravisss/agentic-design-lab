let recordsIndex = new Map(),
  stories8 = [],
  revision8 = -1;
const step8 = (j, s) => "step-" + j + "-" + s;
function base8(id, kind, title, summary, props) {
  return {
    id,
    area: "records",
    kind,
    title,
    summary,
    parent: null,
    icon:
      kind === "Jornada"
        ? "Route"
        : kind === "Passo"
          ? "ArrowRight"
          : "FileText",
    blocks: [{ id: "body", type: "body", title: "Notas" }],
    markdown: "",
    ...props,
  };
}
function story8(t) {
  let { title, description, id, ...props } = t;
  return base8(id, "Story", title, description, {
    ...props,
    source: "stories",
    sourceKey: id,
    parent: step8(t.j, t.s),
  });
}
function release9({ id, title, description, ...rest }) {
  return base8("release-" + id, "Release", title, description, {
    ...rest,
    icon: "Layers",
    source: "releases",
    sourceKey: id,
  });
}
async function init8() {
  if (!D.runtime.demo) return project8();
  if (!kbFind("journey-0")) {
    const pages = structuredClone(KB.pages);
    paths.forEach(([title, desc, actor, trigger, outcome, steps], j) => {
      const id = "journey-" + j;
      pages.push(
        base8(id, "Jornada", title, desc, {
          j,
          actor,
          trigger,
          outcome,
          source: "journeys",
          sourceKey: id,
        }),
      );
      steps.forEach((u, s) =>
        pages.push(
          base8(step8(j, s), "Passo", u[1], stepIntent[j][s], {
            j,
            s,
            parent: id,
            domain: u[4],
            tech: u[7],
            screen: sid(u[0]).id,
            source: "steps",
            sourceKey: step8(j, s),
          }),
        ),
      );
    });
    for (const t of [...seedStories(), ...scaleStories()])
      pages.push(story8({ ...t, ...(t.id === LIVE_ID ? liveFields() : {}) }));
    pages.push(...collectionSeed8(pages));
    const experience = pages.find((p) => p.id === "journeys");
    experience.blocks.unshift({
      id: "canvas",
      type: "canvas",
      title: "Mapa da experiência",
      mode: "stories",
    });
    try {
      KB = await kbApi("", { revision: KB.revision, pages });
    } catch (e) {
      KB = await kbApi();
      if (!kbFind("journey-0")) throw e;
    }
  }
  if (!kbFind("journeys").releases) {
    const pages = structuredClone(KB.pages);
    const exp = pages.find((p) => p.id === "journeys");
    exp.releases = rlInitial;
    for (const id of ["marca", "product"]) {
      const page = pages.find((p) => p.id === id),
        blocks = page.blocks;
      const a = blocks.findIndex((x) => x.type === "body"),
        b = blocks.findIndex((x) => x.type === "collection");
      if (b > a && a >= 0) blocks.splice(a, 0, blocks.splice(b, 1)[0]);
    }
    try {
      KB = await kbApi("", { revision: KB.revision, pages });
    } catch (e) {
      KB = await kbApi();
      if (!kbFind("journeys").releases) throw e;
    }
  }
  if (!kbFind("release-none")) {
    const pages = structuredClone(KB.pages);
    for (const r of [...kbFind("journeys").releases, rlNone]) {
      if (!kbFind("release-" + r.id)) pages.push(release9(r));
    }
    try {
      KB = await kbApi("", { revision: KB.revision, pages });
    } catch (e) {
      KB = await kbApi();
      if (!kbFind("release-none")) throw e;
    }
  }
  project8();
}

function project8() {
  if (KB.revision === revision8) return;
  revision8 = KB.revision;
  recordsIndex = new Map(KB.pages.map((p) => [p.id, p]));
  stories8 = [];
  if (nativePlanEnabled() || !D.runtime.demo) return storyMap.rebuildIndex();
  const releases9 = KB.pages
    .filter((p) => p.source === "releases" && !p.archived)
    .map((p) => ({
      id: p.sourceKey,
      title: p.title,
      description: p.summary,
      outcome: p.outcome,
      success: p.success,
      color: p.color,
      state: p.state,
    }));
  if (releases9.length) {
    rl.list = releases9.filter((r) => r.id !== "none");
    Object.assign(
      rlNone,
      releases9.find((r) => r.id === "none"),
    );
  }
  for (const p of KB.pages) {
    if (p.area !== "records" || p.archived) continue;
    if (p.source === "journeys" && Number.isInteger(p.j) && paths[p.j])
      Object.assign(paths[p.j], {
        0: p.title,
        1: p.summary,
        2: p.actor,
        3: p.trigger,
        4: p.outcome,
      });
    if (p.source === "steps" && Number.isInteger(p.j) && paths[p.j]?.[5]?.[p.s]) {
      Object.assign(paths[p.j][5][p.s], { 1: p.title, 4: p.domain, 7: p.tech });
      stepIntent[p.j][p.s] = p.summary;
    }
    if (p.source === "stories" && Number.isInteger(p.j) && paths[p.j]?.[5]?.[p.s]) {
      stories8.push({ ...p, description: p.summary });
      if (p.stage) rl.proof[p.id] = { stage: p.stage, note: p.note };
    }
  }
}
function refresh8() {
  project8();
  if (kbArea()) return kbRefresh();
  if (pos.p === "journey-flow") return mountFlows();
  if (pos.p === "interface-versions") return mountInterfaceVersions($("main"));
  if (pos.p === "board" && wbView !== "compare") return mountMesa();
  if (!storyMap.isActive()) return;
  const selected = storyMap.state.selected,
    open = $("#inspect") && !$("#inspect").hidden,
    step = $('#inspect [data-a^="rec:step-"]')?.dataset.a;
  render();
  if (open && selected && scopedStories().some((t) => t.id === selected))
    rlOpen(selected);
  else if (open && step) storyMap.action("v:step:" + storyMap.state.s);
}
function commands8(id) {
  return (
    '<div class="rActions">' +
    b(
      "rec:" + id,
      ic("PanelRight") + "Abrir história no editor",
    ) +
    b("talk:" + id, ic("MessageCircle") + "Comentar") +
    b("audit:copy", ic("Link") + "Copiar link") +
    "</div>"
  );
}
function rLink(q) {
  return b(
    "kb:go:" + q.id,
    ic(q.icon || "FileText") +
      "<span><small>" +
      esc(q.kind) +
      "</small>" +
      esc(q.title) +
      "</span>" +
      ic("ArrowUpRight"),
    "rLink",
  );
}
function rRelations(p) {
  const targets = p.blocks
    .map((x) => x.target)
    .concat(p.parent, p.screen ? "asset-screens-" + p.screen : null);
  return KB.pages.filter(
    (q) =>
      !q.archived &&
      (!q.simulated || storyMap.state.large || p.simulated) &&
      q.id !== p.id &&
      (q.parent === p.id ||
        (p.source === "stories" && q.id === "release-" + p.release) ||
        (p.source === "releases" &&
          q.source === "stories" &&
          q.release === p.sourceKey) ||
        targets.includes(q.id) ||
        q.blocks.some((x) => x.target === p.id) ||
        (p.source === "screens" && q.screen === p.sourceKey)),
  );
}
function rClose(restore = true) {
  const drawer = $("#rDrawer");
  drawer?.flush9?.();
  drawer?.remove();
  $("#invoke9")?.remove();
  if (!drawer) return;
  if (restore && auditRecordRoute && location.hash === auditObjectRoute(drawer.dataset.id))
    history.replaceState(null, "", auditRecordRoute);
  if (restore) auditRestoreOrigin(auditDrawerOrigin, $("#inspect:not([hidden]) .stLead h2"));
  auditDrawerOrigin = null;
  auditRecordRoute = null;
}
const recordPropertiesOpen = new Map();
function record8(id, { preview } = {}) {
  const p = kbFind(id);
  if (!p || p.archived) return liveNotice("Registro indisponível.");
  if (p.area !== "records") return kbGo(id);
  const existing = $("#rDrawer");
  const previous = existing ? auditRecordRoute : location.hash;
  const origin = existing ? auditDrawerOrigin : auditRememberOrigin(document.activeElement);
  const sameRecord = existing?.dataset.id === id;
  rClose(false);
  auditDrawerOrigin = origin;
  auditRecordRoute = previous === auditObjectRoute(id) ? (p.source === "screens" ? "#p/interfaces" : "#p/produto") : previous;
  history.replaceState(null, "", auditObjectRoute(id));
  const d = document.createElement("aside");
  d.id = "rDrawer";
  d.dataset.id = id;
  d.dataset.preview = preview || (sameRecord ? existing.dataset.preview : "") || "";
  d.dataset.snapshot = JSON.stringify(p);
  d.setAttribute("aria-label", "Editar registro");
  d.tabIndex = -1;
  document.body.append(d);
  const indexed = Number.isInteger(p.j);
  const isStory = p.source === "stories";
  if (isStory) d.classList.add("rStoryDrawer");
  const planContext = typeof nativePlanDrawerContext === "function" ? nativePlanDrawerContext(p) : "";
  if (planContext) d.dataset.plan = "true";
  const nativeJourney = p.source === "journeys" && !indexed;
  const props = {
    releases:
      p.sourceKey === "none"
        ? []
        : [
            ["outcome", "Resultado esperado"],
            ["success", "Critério de sucesso"],
          ],
    journeys: [
      ...(nativeJourney ? [] : [["actor", "Ator"]]),
      ["trigger", "Gatilho"],
      ["outcome", "Resultado esperado"],
      ...(nativeJourney && p.slice ? [["slice", "Primeiro ensaio"]] : []),
    ],
    steps: indexed ? [
      ["domain", "Domínio"],
      ["tech", "Dependência"],
    ] : [["outcome", "Conclui quando"]],
    stories: [
      ...(nativePlanEnabled() ? [["note", "Evidência e pendências"]] : []),
      ...(indexed ? [["tech", "Dependência"]] : []),
    ],
    roles: [],
    jobs: [],
  }[p.source] || [["group", "Categoria"]];
  const q = kbFind(p.parent),
    refs = rRelations(p);
  const notesBeforeLinks = nativeJourney && !refs.some((ref) => ref.source === "steps" && ref.parent === p.id);
  const item =
    [
      "screens",
      "studies",
      "tokens",
      "rounds",
      "components",
      "diagrams",
    ].includes(p.source) &&
    kcRows({ source: p.source }, true).find((x) => x.id === p.sourceKey);
  const trail = q
    ? b("rec:" + q.id, ic("ChevronLeft") + esc(q.title), "rParent")
    : "";
  const notesTitle = nativeJourney ? "Percurso detalhado" : "Notas colaborativas";
  const notes =
    "<section>" +
    tag(notesTitle) +
    '<iframe class="kbEditor" data-doc="' +
    esc(p.docId) +
    '" title="' + notesTitle + '" src="/lab-editor.html?doc=' +
    encodeURIComponent(p.docId) +
    '&compact=1"></iframe></section>';
  const storyFields = isStory
    ? '<section class="rStoryCore" aria-label="Regra e aceite">' +
      kbField("rule", "Regra", p.rule, "textarea") +
      kbField("accept", "Exemplo de aceite", p.accept, "textarea") + "</section>"
    : "";
  const stepOptions = isStory
    ? KB.pages.filter((x) => x.source === "steps" && !x.archived && Number.isInteger(x.j) === indexed)
      .map((x) => [x.id, [kbFind(x.parent)?.title, x.title].filter(Boolean).join(" / ")])
    : [];
  if (isStory && !stepOptions.some(([id]) => id === p.parent))
    stepOptions.unshift([p.parent || "", "Sem passo"]);
  const storyProperties = isStory
    ? '<div class="rStoryProperties">' +
      (nativePlanEnabled() ? kbSelect("stage", "Status", storyStage(p), storyStatusOptions(), "rForm") : "") +
      kbSelect("release", "Release", p.release || "none", releases().map((r) => [r.id, r.title]), "rForm") +
      '<div class="rStepProperty">' +
      kbSelect("parent", "Passo", p.parent, stepOptions, "rForm") +
      '<span class="rStepPath" aria-hidden="true"></span>' + ic("ChevronDown") + "</div></div>"
    : "";
  d.innerHTML =
    '<div class="rTop">' +
    tag(p.kind + (p.simulated ? " · Simulação" : "")) +
    '<small class="rSync" role="status"></small>' +
    b("talk:" + id, ic("MessageCircle"), "", "Comentar registro") +
    b("audit:activity:" + id, ic("History"), "", "Histórico do registro") +
    b("audit:copy:" + id, ic("Link") + "Copiar link") +
    b("rclose", ic("X"), "", "Fechar registro") +
    '</div>' + planContext + '<div class="rScroll">' +
    trail +
    '<form id="rForm"><textarea aria-label="Título" required name="title" rows="1" maxlength="250">' +
    esc(p.title) +
    "</textarea>" +
    kbField("summary", p.source === "jobs" ? "Situação" : "Descrição", p.summary, "textarea") +
    storyFields +
    '</form>' +
    (p.source === "screens" ? interfaceDrawerPreview(p, d.dataset.preview) : "") +
    '<details class="rProperties"' +
    ((recordPropertiesOpen.get(id) ?? (p.source !== "screens")) ? " open" : "") + '><summary>Propriedades</summary>' +
    (p.source === "releases" && p.sourceKey !== "none"
      ? kbSelect(
          "state",
          "Estado",
          p.state,
          ["Em exploração", "Planejada", "Em construção", "Entregue"].map(
            (x) => [x, x],
          ),
          "rForm",
        )
      : "") +
    storyProperties +
    props
      .map(([k, t]) =>
        kbField(
          k,
          t,
          p[k] || "",
          k === "tech" || k === "group" || k === "actor" ? "input" : "textarea",
          'form="rForm"',
        ),
      )
      .join("") +
    '<div data-object9="' +
    esc(id) +
    '"></div></details>' +
    (p.source === "releases"
      ? '<div class="rActions">' +
        b("rel:select:" + p.sourceKey, ic("Layers") + "Ver no mapa") +
        b("rel:assign:" + p.sourceKey, ic("Plus") + "Stories") +
        b("rel:compare:" + p.sourceKey, ic("Columns2") + "Comparar") +
        "</div>"
      : "") +
    (indexed || (nativePlanEnabled() && nativePlanRecordRoute(p))
      ? '<div class="rActions">' +
        b("locate8:" + id + ":map", ic("PanelsTopLeft") + "Story map") +
        b("locate8:" + id + ":layers", ic("Layers") + "Camadas") +
        "</div>"
      : "") +
    (item?.action ? link(item.action, "Abrir original") : "") +
    (notesBeforeLinks ? notes : "") +
    '<section><div class="rHead">' +
    tag("Conexões · " + refs.length) +
    '</div><div class="rLinks">' +
    relationList8(p) +
    "</div></section>" +
    (notesBeforeLinks ? "" : notes) +
    "</div>";
  const cover = kcCover8(p.source, p);
  if (cover) {
    const editor = document.createElement("details");
    editor.className = "o9cover";
    editor.innerHTML = "<summary>Capa da galeria</summary>" + cover;
    d.querySelector(".rProperties > summary").after(editor);
    editor.onchange = async (e) => {
      try {
        const value =
          e.target.name === "removeCover"
            ? ""
            : await kcUpload8(e.target.files?.[0]);
        if (await patch9(id, { cover: value }, p)) {
          if (d.isConnected) record8(id);
        }
      } catch (error) {
        liveNotice(error.message);
      }
    };
  }
  const panel = d.querySelector(".rProperties");
  panel.ontoggle = () => {
    recordPropertiesOpen.set(id, panel.open);
    if (panel.open) d.grow9?.();
  };
  if (isStory && /^adl-[a-f0-9]{16}\.localhost$/.test(location.hostname))
    bindDelegation9(panel, id);
  if (isStory) panel.before(document.createElement('adl-story-memory'));
  bindInline9(d, p);
  if (typeof mount9 === "function") mount9();
  if (!sameRecord) {
    const focus = isStory ? d : d.querySelector(".ivDrawerPreview a") || d.querySelector("#rForm [name=title]");
    focus?.focus({ preventScroll: true });
  }
  if (planContext) nativePlanRevealDrawer(d);
}
function picker8(id) {
  return window.invoke9?.(id);
}
function canvas8(x) {
  const mode = x.mode === "camadas" ? "camadas" : "stories";
  return (
    '<div class="rCanvas">' +
    b(
      "rmap:" + mode,
      ic("Expand") + "Abrir " + (mode === "stories" ? "mapa" : "camadas"),
    ) +
    '<iframe loading="lazy" title="Mapa conectado" src="/index.html?embed=1#' +
    mode +
    '"></iframe></div>'
  );
}
document.addEventListener(
  "keydown",
  (e) => {
    if ($("#rDrawer") && !$("#talk8") && !$("dialog").open) {
      if (e.key === "Escape" && (e.target.form?.id === "rForm" || e.target.closest("#rForm"))) {
        e.stopImmediatePropagation();
        if (!e.defaultPrevented) rClose();
        return;
      }
      if ((e.target.form?.id === "rForm" || e.target.closest("#rForm"))) {
        e.stopImmediatePropagation();
        return;
      }
      if (
        e.key === "Escape" &&
        !e.defaultPrevented &&
        !e.target.closest("input,textarea,select,[contenteditable=true]")
      ) {
        e.stopImmediatePropagation();
        rClose();
      }
    }
  },
  true,
);
if (location.search.includes("embed=1"))
  document.documentElement.classList.add("embedded8");

function filter8(input) {
  const select = input.form.elements.target;
  for (const option of select.options)
    option.hidden = !norm(option.text).includes(norm(input.value));
  select.value = Array.from(select.options).find((o) => !o.hidden)?.value || "";
  select.required = true;
}
function embed8(p) {
  if (!p || p.archived) return text("Documento indisponível.");
  return (
    rLink(p) +
    '<iframe loading="lazy" title="' +
    esc(p.title) +
    '" class="rEmbedded" src="/lab-editor.html?doc=' +
    encodeURIComponent(p.docId) +
    '&compact=1"></iframe>'
  );
}
function locate8(id, mode) {
  const p = kbFind(id);
  const native = p && nativePlanEnabled() && nativePlanRecordRoute(p);
  rClose();
  if (native) return nativePlanOpen(mode === "layers" ? "camadas" : "stories", native);
  const state = {
    layers: mode === "layers",
    large: !!p.simulated || storyMap.state.large,
    j: p.j,
    s: p.s || 0,
    level: 2,
    selected: p.source === "stories" ? id : "",
  };
  history.replaceState(null, "", storyMap.share(state));
  storyMap.apply(state);
  if (state.selected) rlOpen(id);
  else if (p.source === "steps") storyMap.action("v:step:" + p.s);
}

function relationList8(p) {
  const refs = rRelations(p);
  const renderRef = (q) => {
    const ref = p.blocks.find((x) => x.target === q.id);
    return (
      '<div class="rRelation">' +
      (ref?.type === "embed" ? embed8(q) : rLink(q)) +
      (ref
        ? b(
            "runbind:" + p.id + ":" + ref.id,
            ic("X"),
            "rRemove",
            "Desvincular sem apagar a página",
          )
        : "") +
      "</div>"
    );
  };
  if (p.source !== "releases") return refs.map(renderRef).join("");
  const others = refs.filter((r) => r.source !== "stories");
  const storiesInRelease = refs.filter((r) => r.source === "stories");
  return (
    others.map(renderRef).join("") +
    paths
      .map(([title], j) => {
        const stories = storiesInRelease.filter((story) => nativePlanEnabled()
          ? kbFind(story.parent)?.parent === storyMap.journeyId(j)
          : story.j === j);
        if (!stories.length) return "";
        return (
          '<details class="rStoryGroup" data-journey="' +
          j +
          '" ' +
          (j === M.focus ? "open" : "") +
          "><summary>" +
          esc(title) +
          "<small>" +
          stories.length +
          "</small></summary>" +
          stories.map(renderRef).join("") +
          "</details>"
        );
      })
      .join("")
  );
}
// One write at a time. If two users changed different fields, replay only our
// delta against the latest revision. Never overwrite a competing field edit.
let writes9 = Promise.resolve();
function patch9(id, delta, expected) {
  const task = Symbol();
  window.adlTabPending?.(task, "Há uma alteração de ficha na fila de gravação.");
  const run = async () => {
    while (kbBusy) await new Promise((done) => setTimeout(done, 40));
    kbBusy = true;
    try {
      for (let n = 0; n < 3; n++) {
        const before = kbFind(id);
        if (!before || before.archived) throw Error("Registro indisponível.");
        if (nativePlanEnabled() && "stage" in delta && !storyStatusCatalog().byId.has(delta.stage))
          throw Error("O status selecionado foi removido. Escolha outro na ficha.");
        const keys = Object.keys(delta);
        if (
          expected &&
          keys.some(
            (key) =>
              JSON.stringify(before[key]) !== JSON.stringify(expected[key]) &&
              JSON.stringify(before[key]) !== JSON.stringify(delta[key]),
          )
        )
          throw Error("Edição simultânea. Seu texto ficou em rascunho.");
        if (keys.every((key) => before[key] === delta[key])) return true;
        const pages = KB.pages.map((x) =>
          x.id === id ? { ...x, ...delta } : x,
        );
        try {
          KB = await kbApi("", { revision: KB.revision, pages });
        } catch (e) {
          if (e.status !== 409 || n === 2) throw e;
          expected ??= before;
          KB = await kbApi();
          project8();
          continue;
        }
        project8();
        if (kbArea() && typeof refreshPage9 === "function") refreshPage9();
        else refresh8();
        return true;
      }
    } catch (e) {
      liveNotice(e.message);
      return false;
    } finally {
      kbBusy = false;
    }
  };
  writes9 = writes9.then(run, run).finally(() => window.adlTabPending?.(task));
  return writes9;
}
const drafts9 = new Map();
function bindInline9(drawer, p) {
  const form = drawer.querySelector("#rForm"),
    status = drawer.querySelector(".rSync"),
    stepPath = drawer.querySelector(".rStepPath");
  let baseline = { ...p },
    delta = {},
    timer,
    seq = 0,
    pending = 0,
    lastStatusCatalog = storyStatusCache;
  function reportDraft() {
    window.adlTabPending?.(form, pending || Object.keys(delta).length
      ? "Aguarde o salvamento da ficha nesta aba." : "");
    window.adlTabPending?.(drafts9, drafts9.size
      ? "Reabra a ficha com alteração não sincronizada e reaplique o rascunho." : "");
  }
  function resize(el) {
    if (el.tagName !== "TEXTAREA") return;
    el.rows = 1;
    el.style.height = "0px";
    el.style.height = el.scrollHeight + "px";
  }
  function grow() {
    for (const el of form.elements) resize(el);
  }
  function paintStep() {
    if (!stepPath) return;
    const label = form.elements.parent.selectedOptions[0]?.textContent || "Sem passo";
    if (stepPath.textContent !== label) stepPath.textContent = label;
  }
  function paint() {
    const latest = kbFind(p.id);
    if (!latest || !drawer.isConnected) return;
    if (!pending && !Object.keys(delta).length) {
      for (const el of form.elements) {
        if (el.name === "stage" && document.activeElement !== el) {
          const catalog = storyStatusCatalog();
          if (lastStatusCatalog !== catalog) {
            el.replaceChildren(...storyStatusOptions().map(([id, label]) => new Option(label, id)));
            lastStatusCatalog = catalog;
          }
        }
        const val = el.name === "stage" ? storyStage(latest)
          : el.name === "release" ? latest.release || "none" : latest[el.name] ?? "";
        if (el.value !== val) {
          if (document.activeElement === el) continue;
          el.value = val;
          resize(el);
        }
        baseline[el.name] = latest[el.name];
      }
    }
    paintStep();
    const snap = JSON.stringify(latest);
    if (
      drawer.dataset.snapshot !== snap ||
      drawer.dataset.revision !== String(KB.revision)
    ) {
      drawer.dataset.snapshot = snap;
      drawer.dataset.revision = KB.revision;
      const head = drawer.querySelector(".rHead .eyebrow");
      const links = drawer.querySelector(".rLinks");
      const html = relationList8(latest);
      if (links.dataset.markup !== html) {
        const y = links.scrollTop;
        links.innerHTML = html;
        links.scrollTop = y;
        links.dataset.markup = html;
      }
      if (head) head.textContent = "Conexões · " + rRelations(latest).length;
    }
  }
  drawer.paint9 = paint;
  drawer.grow9 = grow;
  async function flush() {
    clearTimeout(timer);
    if (!Object.keys(delta).length) return;
    if (delta.title !== undefined && !delta.title.trim()) {
      form.elements.title.value = baseline.title;
      delete delta.title;
      resize(form.elements.title);
      if (!Object.keys(delta).length) {
        status.textContent = "Título mantido";
        reportDraft();
        return;
      }
    }
    const submitted = delta,
      prior = baseline,
      turn = ++seq;
    delta = {};
    baseline = { ...baseline, ...submitted };
    pending++;
    status.textContent = "Salvando…";
    const write = patch9(p.id, submitted, prior);
    reportDraft();
    const ok = await write;
    pending--;
    if (!ok) {
      drafts9.set(p.id, { ...drafts9.get(p.id), ...submitted });
      reportDraft();
      if (drawer.isConnected) {
        status.textContent = "Rascunho local";
        showDraft();
      }
      return;
    }
    reportDraft();
    if (turn === seq && !Object.keys(delta).length) {
      status.textContent = "Salvo";
      setTimeout(() => {
        if (status.textContent === "Salvo") status.textContent = "";
      }, 2300);
    }
    paint();
  }
  function showDraft() {
    if (!drafts9.has(p.id) || drawer.querySelector(".rDraft")) return;
    const draft = document.createElement("details");
    draft.className = "rDraft";
    draft.innerHTML =
      "<summary>Alteração não sincronizada</summary>" +
      Object.entries(drafts9.get(p.id))
        .map(([k, v]) =>
          text(
            (form.elements[k]?.closest("label")?.firstChild.textContent ||
              "Título") +
              " · " +
              v,
          ),
        )
        .join("") +
      '<button type="button">Reaplicar rascunho</button>';
    draft.querySelector("button").onclick = () => {
      baseline = { ...kbFind(p.id) };
      Object.assign(delta, drafts9.get(p.id));
      for (const [key, value] of Object.entries(delta))
        if (form.elements[key]) form.elements[key].value = value;
      grow();
      drafts9.delete(p.id);
      draft.remove();
      flush();
    };
    form.before(draft);
  }
  drawer.flush9 = flush;
  form.onsubmit = (e) => {
    e.preventDefault();
    flush();
  };
  drawer.oninput = (e) => {
    const el = e.target;
    if (el.form !== form) return;
    if (el.name === "parent" && !kbFind(el.value)) {
      el.value = baseline.parent || "";
      paintStep();
      return;
    }
    delta[el.name] = el.value;
    reportDraft();
    if (el.name === "parent") {
      const step = kbFind(el.value);
      Object.assign(delta, { j: step.j, s: step.s, screen: step.screen });
      paintStep();
    }
    resize(el);
    clearTimeout(timer);
    status.textContent = "Editando…";
    if (!e.isComposing)
      timer = setTimeout(flush, el.tagName === "SELECT" ? 0 : 530);
  };
  drawer.onfocusout = (e) => {
    if (e.target.form === form) flush();
  };
  form.onkeydown = (e) => {
    if (e.key === "Enter" && e.target.name === "title") {
      e.preventDefault();
      e.target.blur();
    }
  };
  for (const el of form.elements) el.placeholder = "Adicionar…";
  const ro = new ResizeObserver(() => {
    grow();
    if (drawer.dataset.plan) nativePlanRevealDrawer(drawer);
  });
  ro.observe(drawer);
  const oldFlush = drawer.flush9;
  drawer.flush9 = () => {
    ro.disconnect();
    oldFlush();
  };
  grow();
  paintStep();
  showDraft();
}
function updateDrawer8() {
  $("#rDrawer")?.paint9?.();
  if ($("#rDrawer")) window.mount9?.();
}

function bindDelegation9(properties, story) {
  const panel = document.createElement("details");
  panel.className = "rDelegate";
  panel.innerHTML = `<summary>Delegar tarefa</summary>
    <p>No modo pessoal, o agente usa seus acessos. Na sessão isolada, o agente começa lendo esta Story e as fontes escolhidas. O prazo limita a escrita. Para encerrar a leitura, revogue o acesso.</p>
    <div class="rDelegateBody"></div>
    <p role="status" aria-live="polite"></p>
    <button type="button" data-delegate="options">Atualizar sessões</button>`;
  properties.after(panel);
  const body = panel.querySelector(".rDelegateBody");
  const status = panel.querySelector("[role=status]");
  let busy = false, options, sessions = [];
  const states = {
    read: "Só leitura", granted: "Aceite e passagem autorizados",
    pending: "Falta registrar a passagem", complete: "Passagem concluída",
    revoked: "Acesso revogado", expired: "Prazo encerrado · só leitura",
  };
  const term = `<label>Prazo de escrita (minutos)
    <input name="minutes" type="number" value="15" min="1" max="1440" required></label>`;
  function renderSession(s, index) {
    const canGrant = ["read", "expired", "revoked"].includes(s.state);
    const active = ["granted", "pending"].includes(s.state);
    const expiry = active && s.expiresAt ? new Date(s.expiresAt).toLocaleString("pt-BR") : "";
    const name = (items, id) => items.find(item => item.id === id)?.title || id;
    const sources = (s.sources || []).map(source => name(options.sources, source.id || source));
    const topic = s.topicId && name(options.topics, s.topicId);
    return `<section data-session-index="${index}">
      <strong>${esc(s.label)}</strong>
      <span>${esc(states[s.state] || "Estado desconhecido")}${expiry ? " até " + esc(expiry) : ""}</span>
      ${sources.length ? "<small>Fontes · " + esc(sources.join(", ")) + "</small>" : ""}
      ${topic ? "<small>Memória · " + esc(topic) + "</small>" : ""}
      ${s.receipt ? "<small>Recibo da correção · " + esc(s.receipt) + "</small>" : ""}
      ${canGrant && topic ? `<div class="rDelegateGrant">${term}
        <button type="button" data-delegate="grant">${s.receipt ? "Autorizar só a passagem" : "Autorizar uma correção do aceite e a passagem"}</button></div>` : ""}
      <div class="rDelegateActions">
        ${s.command && s.state !== "revoked" ? '<button type="button" data-delegate="copy">Copiar comando MCP</button>' : ""}
        <button type="button" data-delegate="inspect">Conferir estado</button>
        ${s.state !== "revoked" ? '<button type="button" data-delegate="revoke">Revogar acesso</button>' : ""}
      </div></section>`;
  }
  function render() {
    body.innerHTML = `<div class="rDelegated"></div>
      <details ${sessions.length ? "" : "open"}><summary>Nova sessão de leitura</summary>
        <div class="rDelegateSetup">
          <label>Nome da sessão<input name="label" required maxlength="80" placeholder="Ex. Hermes · revisão do aceite"></label>
          ${options.sources.length ? `<fieldset><legend>Fontes que o agente pode ler</legend>
            ${options.sources.map(s => `<label><input type="checkbox" name="source" value="${esc(s.id)}">${esc(s.title)}</label>`).join("")}
          </fieldset>` : ""}
          <label>Página de memória<select name="topicId">
            <option value="">Só leitura, sem passagem</option>
            ${options.topics.map(t => `<option value="${esc(t.id)}">${esc(t.title)}</option>`).join("")}
          </select></label>
          <small>Escolha uma página de memória se quiser autorizar depois a correção do aceite e o registro da passagem.</small>
          <button type="button" data-delegate="create">Criar sessão de leitura</button>
        </div>
      </details>
      <p>Use o comando MCP em um cliente de confiança e envie ao agente apenas o link da Story. O ADL limita o conector. O cliente precisa isolar o agente do terminal, da rede, das credenciais e do perfil pessoal.</p>`;
    body.querySelector(".rDelegated").innerHTML = sessions.map(renderSession).join("");
  }
  async function run(action, section) {
    if (busy) return;
    const index = section?.dataset.sessionIndex;
    const session = sessions[index];
    const payload = { action, story, session: session?.session };
    if (action === "create") {
      const label = body.querySelector("[name=label]");
      label.value = label.value.trim();
      if (!label.reportValidity()) return;
      payload.label = label.value;
      payload.sources = Array.from(body.querySelectorAll("[name=source]:checked"), el => el.value);
      payload.topicId = body.querySelector("[name=topicId]").value || undefined;
    }
    if (action === "grant") {
      const minutes = section.querySelector("[name=minutes]");
      if (!minutes.reportValidity()) return;
      payload.minutes = Number(minutes.value);
      payload.revision = options.revision;
    }
    busy = true;
    panel.setAttribute("aria-busy", "true");
    status.textContent = "Aguarde…";
    window.adlTabPending?.(panel, "Aguarde a consulta de permissões da Story.");
    try {
      if (action === "copy") {
        await navigator.clipboard.writeText(session.command);
        status.textContent = "Comando copiado. Configure o conector no cliente de confiança.";
        return;
      }
      const response = await fetch("/__adl/delegation", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-adl-task": "1" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok || result.error) throw new Error(result.error || "Não foi possível consultar a sessão.");
      if (action === "options") {
        options = result;
        sessions = options.sessions;
        render();
        status.textContent = "";
      } else if (action === "create") {
        sessions.unshift(result);
        render();
        status.textContent = "Sessão criada em leitura.";
      } else {
        sessions[index] = result;
        section.outerHTML = renderSession(result, index);
        status.textContent = states[result.state] || "Sessão atualizada.";
      }
    } catch (error) {
      status.textContent = error.message;
    } finally {
      busy = false;
      panel.removeAttribute("aria-busy");
      window.adlTabPending?.(panel);
    }
  }
  panel.ontoggle = () => { if (panel.open) run("options"); };
  panel.onclick = event => {
    const button = event.target.closest("[data-delegate]");
    if (button) run(button.dataset.delegate, button.closest("[data-session-index]"));
  };
}

// The Manager asks every tab before stopping a project. Send only the reason,
// never the draft, document text or session credentials.
(() => {
  if (!/^adl-[a-z0-9-]+\.localhost$/.test(location.hostname)) return;
  let tabId = crypto.randomUUID();
  try {
    tabId = sessionStorage.getItem("adl-tab") || tabId;
    sessionStorage.setItem("adl-tab", tabId);
  } catch { /* Storage may be disabled. Keep this id across socket retries. */ }
  let socket, retry, hidden = false, last = "", delay = 300, held = false;
  const work = new Map(), editors = new WeakMap(), unconfirmed = new Set();
  const frames = () => document.querySelectorAll('iframe[src^="/lab-editor.html?"]');
  function reason() {
    if (work.size) return work.values().next().value;
    if (kbBusy || liveBusy) return "Aguarde o fim da gravação nesta aba.";
    for (const frame of frames()) {
      const state = editors.get(frame.contentDocument);
      if (!state || state.pending !== false)
        return "Aguarde a conexão e a sincronização do editor nesta aba.";
      if (state.indexing) return "O editor ainda está salvando o texto.";
    }
    if (unconfirmed.size)
      return "Reabra o documento editado para confirmar a sincronização.";
    return "";
  }
  function report(check) {
    if (socket?.readyState !== WebSocket.OPEN) return;
    // Once all clients have confirmed, /sync may be closed before the
    // supervisor has finished stopping the other processes.
    const message = held && !hasLocalWork() ? "" : reason();
    if (check === undefined && last === message) return;
    last = message;
    socket.send(JSON.stringify({ tabId, check, dirty: !!message, reason: message }));
  }
  function hasLocalWork() {
    return work.size || unconfirmed.size || kbBusy || liveBusy ||
      [...frames()].some((frame) => editors.get(frame.contentDocument)?.indexing);
  }
  function hold(value) {
    if (held === value) return;
    held = value;
    document.documentElement.inert = held;
    for (const dialog of document.querySelectorAll("dialog[open]"))
      dialog.inert = held;
  }
  function stopped() {
    if (hasLocalWork()) {
      hold(false);
      report();
      return;
    }
    hidden = true;
    window.adlProjectStopped = true;
    clearInterval(poll);
    socket.send(JSON.stringify({ tabId, closed: true, dirty: false, reason: "" }));
    socket.close();
    // Discard the editor and its reconnect handlers without navigating away
    // from the stable URL. This screen needs no assets from the stopped app.
    const project = (typeof D !== "undefined" && D?.runtime?.label) || document.title || "Design Lab";
    document.open();
    document.close();
    document.documentElement.lang = "pt-BR";
    document.title = project + " · Projeto parado";
    document.head.innerHTML = '<meta name="viewport" content="width=device-width,initial-scale=1">';
    document.body.style.cssText = "margin:0;background:#faf9f4;color:#193c32;font:16px/1.5 system-ui,sans-serif";
    document.body.innerHTML =
      '<main style="max-width:32rem;margin:18vh auto 0;padding:0 1.5rem">' +
      '<strong style="font-size:.9rem"></strong>' +
      '<h1 style="font:normal clamp(2.3rem,6vw,3.4rem)/1.1 Georgia,serif;letter-spacing:-.04em;margin:1rem 0">Projeto parado</h1>' +
      '<p style="color:#50675b">Reabra o projeto para continuar nesta mesma página.</p>' +
      '<button style="cursor:pointer;background:#193c32;color:#faf9f4;border:0;border-radius:8px;padding:.7rem 1.2rem;font:inherit;font-weight:600;margin-top:.5rem">Reabrir</button></main>';
    document.querySelector("strong").textContent = project;
    document.querySelector("button").onclick = () => location.reload();
  }
  window.adlTabPending = (key, message) => {
    if (message) work.set(key, message);
    else work.delete(key);
    report();
  };
  window.addEventListener("message", (e) => {
    if (e.origin !== location.origin || e.data?.type !== "lab-editor") return;
    const frame = [...frames()].find((f) => f.contentWindow === e.source);
    if (!frame?.contentDocument) return;
    const { docId, event, pending } = e.data;
    if (new URL(frame.src).searchParams.get("doc") !== docId) return;
    const doc = frame.contentDocument;
    const state = editors.get(doc) || {};
    editors.set(doc, state);
    if (event === "sync-pending") {
      state.pending = pending !== false;
      if (!state.pending) unconfirmed.delete(docId);
    } else if (event === "ready" && !state.ready) {
      state.ready = true;
      const changed = () => {
        unconfirmed.add(docId);
        state.indexing = true;
        report();
      };
      const model = doc.querySelector("affine-editor-container")?.doc?.spaceDoc;
      if (model) model.on("update", (_bytes, _origin, _doc, transaction) => {
        if (transaction.local) changed();
      });
      else doc.addEventListener("input", changed, true);
    } else if (event === "saved") {
      // This is only the text index acknowledgment. It cannot clear an
      // unconfirmed Yjs write: that requires sync-pending=false above.
      state.indexing = false;
    }
    report();
  });
  function connect() {
    if (hidden) return;
    const ws = socket = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/__adl/tab",
    );
    ws.onopen = () => {
      delay = 300;
      last = null;
      report();
    };
    ws.onmessage = (e) => {
      let query;
      try { query = JSON.parse(e.data); } catch { return; }
      if (query?.stopped === true) return stopped();
      if (query?.resume === true) {
        hold(false);
        report();
      }
      if (typeof query?.check === "string") {
        if (query.hold === true && !reason()) hold(true);
        report(query.check);
      }
    };
    ws.onclose = () => {
      if (ws !== socket || hidden) return;
      hold(false);
      retry = setTimeout(connect, delay);
      delay = Math.min(delay * 2, 5000);
    };
  }
  window.addEventListener("beforeunload", (e) => {
    if (!hasLocalWork()) return;
    e.preventDefault();
    e.returnValue = true;
  });
  window.addEventListener("pagehide", () => {
    hidden = true;
    clearTimeout(retry);
    if (socket?.readyState === WebSocket.OPEN) {
      if (hasLocalWork()) report();
      else {
        // An untouched frame may still be connecting. It must block a live
        // stop check but must not become an orphaned draft after closing.
        socket.send(JSON.stringify({ tabId, closed: true, dirty: false, reason: reason() }));
      }
    }
    socket?.close();
  });
  window.addEventListener("pageshow", () => {
    if (!hidden) return;
    hidden = false;
    connect();
  });
  // A frame can disappear through navigation without sending a final event.
  // A stop check always samples synchronously, including in background tabs.
  const poll = setInterval(() => report(), 1000);
  connect();
})();
