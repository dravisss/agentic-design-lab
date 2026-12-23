const rlNone = {
  id: "none",
  title: "Sem release",
  color: "#748092",
  description: "Stories ainda sem previsão de entrega.",
};
const rlStore = `${labEdition.legacyId}-releases-v`;
let rl = JSON.parse(labStorage.getItem(rlStore) || "null") || {
    list: rlInitial,
    moves: {},
    custom: [],
    proof: {},
  },
  rlScope = { id: "all", sum: false, stage: "all" },
  rlSeed,
  rlStory = "",
  rlCollapsed = new Set();
rl.diagrams ??= rlExampleDiagrams;
function releases() {
  return [...rl.list, rlNone];
}
function allStories() {
  if (typeof stories8 !== "undefined" && stories8.length)
    return stories8.filter((t) => !t.simulated);
  if (nativePlanEnabled() || !D.runtime.demo) return [];
  rlSeed ??= seedStories();
  return [...rlSeed, ...rl.custom].map((t) => ({
    ...t,
    ...rl.edits?.[t.id],
    release: rl.moves[t.id] || t.release,
    ...(t.id === LIVE_ID ? liveFields() : {}),
  }));
}
const rlBy = (id) => releases().find((r) => r.id === id),
  rlName = (id) => id === "none" ? "Sem release"
    : nativePlanEnabled() ? rlBy(id)?.title || "Sem release" : id.toUpperCase(),
  rlCurrent = () => rlBy(rlScope.id);
function storyStage(t) {
  return nativePlanEnabled() ? t.stage || "" : rl.proof[t.id]?.stage || "Planejado";
}
let storyStatusCache;
function storyStatusCatalog() {
  if (storyStatusCache?.tree !== KB) storyStatusCache = buildStoryStatuses(KB);
  return storyStatusCache;
}
function storyStatusName(id) {
  return nativePlanEnabled() ? storyStatusCatalog().byId.get(id)?.label || id : id;
}
function storyStatusColor(id) {
  return storyStatusCatalog().byId.get(id)?.color || storyStatusPalette[0];
}
function storyStatusOptions() {
  return Array.from(storyStatusCatalog().byId, ([id, { label }]) => [id, label]);
}
function scopeActive() {
  return (
    rlScope.id !== "all" ||
    rlScope.stage !== "all" ||
    storyMap.state.ids !== null ||
    storyMap.state.rs.length > 0
  );
}
function rlIncludes(t, stage = rlScope.stage) {
  const k = rlScope.id;
  return (
    (k === "all" ||
      t.release === k ||
      (rlScope.sum &&
        k !== "none" &&
        releases().findIndex((r) => r.id === t.release) <
          rl.list.findIndex((r) => r.id === k))) &&
    (stage === "all" || storyStage(t) === stage)
  );
}
function scopedStories(stage = rlScope.stage) {
  const minimum = nativePlanEnabled() && storyMap.state.label === "Primeiro ensaio";
  const allowed = !minimum && storyMap.state.ids && new Set(storyMap.state.ids);
  return allStories().filter(
    (t) =>
      rlIncludes(t, stage) &&
      (!minimum || t.minimum) &&
      (!allowed || allowed.has(t.id)) &&
      (!storyMap.state.rs.length || storyMap.state.rs.includes(t.release)),
  );
}
const rlStep = (j, s) => scopedStories().filter((t) => t.j === j && t.s === s);
function rlSave() {
  labStorage.setItem(rlStore, JSON.stringify(rl));
}
function rlButton() {
  return b(
    "rel:menu",
    ic("Layers") +
      (rlCurrent()
        ? esc(rlName(rlScope.id)) + (rlScope.sum ? " · Acumulado" : "")
        : "Releases") +
      (rlScope.stage === "all" ? "" : " · " + esc(storyStatusName(rlScope.stage))) +
      ic("ChevronDown"),
    "rlButton",
  );
}
const rlModes = ["Planejado", "Projetado", "Implementado"];
const rlCount = (n) => n + (n === 1 ? " story" : " stories");
const rlDot = (r) => '<i class="rlDot" style="background:' + r.color + '"></i>';
const rlStoryBy = (id) => allStories().find((t) => t.id === id);
const rlModeLabel = () =>
  rlScope.id === "all"
    ? "Todas as releases"
    : rlName(rlScope.id) +
      (nativePlanEnabled() || rlScope.id === "none" ? "" : " · " + rlCurrent().title);
function rlMenu() {
  const stories = allStories();
  show(
    "Releases",
    '<div class="rlMenu">' +
      text("Escolha o que deseja ver no projeto inteiro.") +
      b(
        "rel:select:all",
        ic("Layers") +
          "Todas as releases<small>" +
          rlCount(stories.length) +
          "</small>",
        rlScope.id === "all" ? "current" : "",
      ) +
      releases()
        .map(
          (r) =>
            "<div>" +
            b(
              "rel:select:" + r.id,
              rlDot(r) +
                (nativePlanEnabled() || r.id === "none" ? "" : esc(rlName(r.id)) + "　") +
                esc(r.title) +
                "<small>" +
                stories.filter((t) => t.release === r.id).length +
                "</small>",
              rlScope.id === r.id ? "current" : "",
            ) +
            (r.id === "none"
              ? ""
              : b(
                  "rel:detail:" + r.id,
                  ic("ArrowUpRight"),
                  "",
                  "Definição de " + r.title,
                )) +
            "</div>",
        )
        .join("") +
      tag("Perspectiva · estado registrado") +
      '<div class="rlStage">' +
      ["all", ...rlModes]
        .map((k) =>
          b(
            "rel:stage:" + k,
            k === "all" ? "Todos" : k,
            k === rlScope.stage ? "current" : "",
          ),
        )
        .join("") +
      "</div>" +
      text(
        "Os estados são hipóteses locais. O registro de projeto ou implementação pede uma evidência.",
      ) +
      "<div>" +
      b("rel:new", ic("Plus") + "Nova release", "solid") +
      b("rel:compare", ic("Columns2") + "Comparar") +
      "</div></div>",
  );
}
function rlScopeBar() {
  const r = rlCurrent();
  return (
    '<div class="rlScope">' +
    (r
      ? b(
          "rel:detail:" + r.id,
          rlDot(r) + esc(rlModeLabel()) + ic("ChevronDown"),
        )
      : b("rel:menu", ic("Layers") + "Todas as releases" + ic("ChevronDown"))) +
    (r && r.id !== "none"
      ? '<div class="rlSegment">' +
        b("rel:sum:0", "Incremental", !rlScope.sum ? "current" : "") +
        b("rel:sum:1", "Cumulativo", rlScope.sum ? "current" : "") +
        "</div>"
      : "") +
    (rlScope.stage !== "all"
      ? b("rel:stage:all", rlScope.stage + ic("X"))
      : "") +
    "<small>" +
    rlCount(scopedStories().length) +
    "</small>" +
    (scopeActive() ? b("rel:clear", ic("X"), "", "Limpar recorte") : "") +
    "</div>"
  );
}
function rlDetail(id) {
  return record8("release-" + id);
}
async function rlForm(id) {
  if (id) return rlDetail(id);
  const r = {
    id: "r" + (rl.list.length + 1),
    title: "Nova release",
    description: "",
    outcome: "",
    success: "",
    state: "Em exploração",
    color: ["#397789", "#935a44", "#64663d"][rl.list.length % 3],
  };
  return kbSave(
    (pages) => pages.push(release9(r)),
    () => {
      refresh8();
      rlDetail(r.id);
      $("#rForm [name=title]")?.select();
    },
  );
}
function rlCompare(id, other) {
  const list = releases(),
    a = rlBy(id) || rlCurrent() || list[1],
    z = rlBy(other) || list[(list.indexOf(a) + 1) % list.length];
  function pane(r, k) {
    const stories = allStories().filter((t) => t.release === r.id);
    return (
      '<div><select aria-label="Release ' +
      k +
      '" onchange="rlCompare(' +
      (k === "A" ? "this.value,'" + z.id + "'" : "'" + a.id + "',this.value") +
      ')">' +
      list
        .map(
          (o) =>
            '<option value="' +
            o.id +
            '" ' +
            (o.id === r.id ? "selected" : "") +
            ">" +
            esc(rlName(o.id) + (nativePlanEnabled() || o.id === "none" ? "" : " · " + o.title)) +
            "</option>",
        )
        .join("") +
      "</select>" +
      tag(
        rlCount(stories.length) +
          " · " +
          distinct(stories.map((t) => t.screen)).length +
          " telas",
      ) +
      text(r.description) +
      prose("Critério de sucesso", r.success) +
      paths
        .map((p, j) => {
          const ts = stories.filter((t) => t.j === j);
          return ts.length
            ? "<h3>" +
                esc(p[0]) +
                "</h3>" +
                ts
                  .map((t) => b("rel:story:" + t.id, rlDot(r) + esc(t.title)))
                  .join("")
            : "";
        })
        .join("") +
      "</div>"
    );
  }
  show(
    "Comparar incrementos",
    '<div class="rlCompare">' + pane(a, "A") + pane(z, "B") + "</div>",
  );
}
function rlOpen(id) {
  if (nativePlanEnabled()) {
    storyMap.state.selected = id;
    storyMap.highlight();
    return record8(id);
  }
  const t = rlStoryBy(id);
  if (!t) return;
  if (!$("#inspect") || pos.p !== "map" || $(".smEmpty")) {
    viewMode = "stories";
    M.focus = t.j;
    act("map");
  }
  rlStory = id;
  chosen = entity(t.j, t.s, 3);
  M.focus = t.j;
  detailOpen = false;
  if ($("#smPlane")) smSetFocus(t.j);
  inspectStory(id);
  if (storyMap.isActive()) {
    storyMap.inspect(t);
    auditStoryOpened(id);
  }
  document
    .querySelectorAll(".rlChosen")
    .forEach((el) => el.classList.remove("rlChosen"));
  document
    .querySelector('[data-story="' + id + '"]')
    ?.classList.add("rlChosen");
}
function rlProof(id) {
  const t = rlStoryBy(id);
  show(
    "Estado da story",
    text(t.title) +
      '<form id="rlForm"><select name="stage">' +
      rlModes
        .map(
          (v) =>
            "<option " +
            (v === storyStage(t) ? "selected" : "") +
            ">" +
            v +
            "</option>",
        )
        .join("") +
      '</select><label>Evidência ou justificativa<textarea name="note" placeholder="Estudo, caminho no código ou teste observado" maxlength="700">' +
      esc(rl.proof[id]?.note) +
      '</textarea></label><button class="solid">Salvar estado</button></form>',
  );
  $("#rlForm").onsubmit = (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    if (data.stage !== "Planejado" && !data.note.trim()) {
      e.target.note.required = true;
      e.target.note.focus();
      return;
    }
    if (kbFind(id))
      return kbSave(
        (pages) =>
          Object.assign(
            pages.find((x) => x.id === id),
            data,
          ),
        refresh8,
      );
    rl.proof[id] = data;
    rlSave();
    $("dialog").close();
    render();
    if (rlIncludes(t)) rlOpen(id);
  };
}
function rlRefresh() {
  sm.camera = null;
  M.ready = false;
  detailOpen = false;
  const current = scopedStories();
  if (current.length && !current.some((t) => t.j === M.focus))
    M.focus = current[0].j;
  M.opened.add(M.focus);
  render();
}
function rlMove(id, target) {
  const t = rlStoryBy(id);
  if (!t || !rlBy(target) || t.release === target) return;
  if (kbFind(id))
    return kbSave(
      (pages) => (pages.find((x) => x.id === id).release = target),
      refresh8,
    );
  if (nativePlanEnabled() || !D.runtime.demo) return;
  rl.moves[id] = target;
  rlSave();
  if (scopeActive()) rlRefresh();
  else render();
  const el = $("#toast");
  el.innerHTML =
    esc(t.title) +
    "　→　" +
    esc(rlName(target)) +
    b("rel:undo:" + id + ":" + t.release, "Desfazer");
  el.className = "show";
  clearTimeout(timer);
  timer = setTimeout(() => (el.className = ""), 5000);
}
function releaseAction(str) {
  const [, op, id, k, l] = str.split(":");
  if (op === "assign") return rlAssign(id);
  if (op === "addStory") return rlEditStory(+id, +k);
  if (op === "editStory") return record8(id);
  if (op === "editStory") {
    const t = rlStoryBy(id);
    return rlEditStory(t.j, t.s, id);
  }
  if (op === "diagram") {
    arId = id;
    arDraft = null;
    arSecond = "";
    arWide = false;
    return act("build");
  }
  if (op === "menu") return rlMenu();
  if (op === "detail") return rlDetail(id);
  if (op === "new" || op === "edit") return rlForm(id);
  if (op === "compare") return rlCompare(id, k);
  if (op === "story") return rlOpen(id);
  if (op === "proof") return rlProof(id);
  if (op === "arch") {
    const t = rlStoryBy(id);
    return arFromStep(t.j, t.s, t);
  }
  if (op === "move")
    return show(
      "Mover story",
      text(rlStoryBy(id).title) +
        releases()
          .map((r) =>
            row(
              "rel:to:" + id + ":" + r.id,
              r.title,
              nativePlanEnabled() ? "" : rlName(r.id),
              r.id === rlStoryBy(id).release ? "Check" : "ArrowRight",
            ),
          )
          .join(""),
    );
  if (op === "to" || op === "undo") return rlMove(id, k);
  if (op === "collapse") {
    rlCollapsed.has(id) ? rlCollapsed.delete(id) : rlCollapsed.add(id);
    return render();
  }
  if (op === "focus") {
    rlScope.id = id;
    rlScope.sum = false;
    M.focus = +k;
    sm.only.clear();
    sm.q = sm.actor = sm.proof = "";
    sm.open.delete(keyOf(+k, +l));
    sm.canvas = true;
    viewMode = "stories";
    rlCollapsed.delete(id);
    rlRefresh();
    const cell = $('[data-step="' + k + "-" + l + '"]');
    if (cell && sm.camera && innerWidth < 820) {
      const rect = cell.getBoundingClientRect();
      sm.camera.x += innerWidth / 2 - rect.left - rect.width / 2;
      smPaint();
    }
    return;
  }
  if (op === "select" || op === "clear") {
    storyMap.state.rs = [];
    storyMap.state.ids = null;
    storyMap.state.label = "";
  }
  if (op === "select") {
    if (nativePlanEnabled() && id !== "all") {
      const matches = allStories().filter((t) => t.release === id);
      const story = matches.find((t) => t.j === M.focus && t.primary) || matches.find((t) => t.primary) || matches[0];
      return storyMap.apply({ j: story?.j ?? M.focus, s: story?.s ?? storyMap.state.s, layers: storyMap.state.layers, scope: id, level: 2 });
    }
    rlScope.id = id;
    rlCollapsed.delete(id);
    if (id === "none" || id === "all") rlScope.sum = false;
  }
  if (op === "sum") rlScope.sum = id === "1";
  if (op === "stage") rlScope.stage = id;
  if (op === "clear") rlScope = { id: "all", sum: false, stage: "all" };
  if (op === "journey") M.focus = +id;
  rlRefresh();
}
function rlVisible() {
  if (rlScope.id === "all") return releases();
  return rlScope.sum
    ? rl.list.slice(0, rl.list.indexOf(rlCurrent()) + 1)
    : [rlCurrent()];
}
function rlCut(j, steps, expanded) {
  const ts = scopedStories().filter((t) => t.j === j);
  return rlVisible()
    .map((r) => {
      const rows = ts.filter((t) => t.release === r.id && steps.includes(t.s)),
        dim = rlScope.sum && r.id !== rlScope.id;
      const collapsed = rlCollapsed.has(r.id);
      return (
        '<div class="rlBand ' +
        (dim ? "rlOld" : "") +
        '" style="--hue:' +
        (dim ? "#859183" : r.color) +
        '">' +
        '<div class="rlLabel">' +
        b("rel:detail:" + r.id, rlDot(r) + esc(rlName(r.id)), "", r.title) +
        (nativePlanEnabled() || r.id === "none" ? "" : "<strong>" + esc(r.title) + "</strong>") +
        b(
          "rel:collapse:" + r.id,
          ic(collapsed ? "Plus" : "Minus") + rlCount(rows.length),
          "",
          collapsed ? "Expandir release" : "Recolher release",
        ) +
        "</div>" +
        steps
          .map((s) => {
            const list = rows.filter((t) => t.s === s);
            return (
              '<div class="rlDrop" data-drop="' +
              r.id +
              '" data-pos="' +
              j +
              "-" +
              s +
              '">' +
              (collapsed
                ? b("rel:collapse:" + r.id, list.length || "·")
                : list
                    .map(
                      (t) =>
                        '<div class="rlTicket ' +
                        (expanded(s) ? "rlOpen" : "") +
                        '" data-story="' +
                        t.id +
                        '" draggable="true">' +
                        b(
                          "rel:story:" + t.id,
                          "<strong>" +
                            esc(t.title) +
                            "</strong>" +
                            text(t.description) +
                            (expanded(s) ? prose("Aceite", t.accept) : "") +
                            (storyStage(t) === "Planejado"
                              ? ""
                              : "<small>" + esc(storyStatusName(storyStage(t))) + "</small>"),
                          "rlRead",
                        ) +
                        b(
                          "rel:move:" + t.id,
                          ic("ChevronDown"),
                          "rlMove",
                          "Mover para outra release",
                        ) +
                        "</div>",
                    )
                    .join("") || '<span class="rlVoid">·</span>') +
              "</div>"
            );
          })
          .join("") +
        "</div>"
      );
    })
    .join("");
}
function rlBindDrag() {
  const w = $("#smWorld");
  if (!w) return;
  let src;
  const clean = () => {
    w.querySelectorAll(".rlOver").forEach((n) => n.classList.remove("rlOver"));
  };
  w.ondragstart = (e) => {
    const a = e.target.closest("[data-story]");
    if (!a) {
      e.preventDefault();
      return;
    }
    src = rlStoryBy(a.dataset.story);
    e.dataTransfer.setData("text/plain", src.id);
    e.dataTransfer.effectAllowed = "move";
    w.classList.add("rlDragging");
  };
  w.ondragover = (e) => {
    const cell = e.target.closest("[data-drop]");
    clean();
    if (!src || !cell) return;
    const plane = $("#smPlane"),
      box = plane.getBoundingClientRect();
    if (sm.canvas && sm.camera) {
      const dy =
        e.clientY < box.top + 42 ? 14 : e.clientY > box.bottom - 55 ? -14 : 0;
      if (dy) {
        sm.camera.y += dy;
        smPaint();
      }
    }
    e.preventDefault();
    const target = cell.parentNode.querySelector(
      '[data-pos="' + src.j + "-" + src.s + '"]',
    );
    if (target) {
      target.classList.add("rlOver");
      e.dataTransfer.dropEffect = "move";
    }
  };
  w.ondrop = (e) => {
    e.preventDefault();
    const to = e.target.closest("[data-drop]");
    if (
      src &&
      to &&
      to.parentNode.querySelector('[data-pos="' + src.j + "-" + src.s + '"]')
    )
      rlMove(src.id, to.dataset.drop);
    clean();
  };
  w.ondragend = () => {
    src = null;
    clean();
    w.classList.remove("rlDragging");
  };
}
function rlEvolution() {
  const j = M.focus,
    p = paths[j],
    list = rlVisible();
  return (
    '<div class="pvWrap"><div class="pvHead"><div>' +
    tag("Evolução da jornada") +
    b("pv:pick", h(p[0]) + ic("ChevronDown")) +
    text(
      "Cada ponto abre uma story. As colunas indicam quando ela entra no produto.",
    ) +
    "</div>" +
    b("rel:compare", ic("Columns2") + "Comparar releases", "solid") +
    '</div><div class="pvScroll"><table class="rlEvo"><thead><tr><th>Passos</th>' +
    list
      .map(
        (r) =>
          "<th>" + b("rel:detail:" + r.id, rlDot(r) + esc(r.title)) + "</th>",
      )
      .join("") +
    "</tr></thead><tbody>" +
    p[5]
      .map(
        (u, s) =>
          "<tr><th>" +
          b("pv:see:s" + j + "-" + s, num(s) + "　" + esc(u[1])) +
          "</th>" +
          list
            .map((r) => {
              const ts = rlStep(j, s).filter((t) => t.release === r.id);
              return (
                "<td>" +
                (ts
                  .map((t) => b("rel:story:" + t.id, rlDot(r), "", t.title))
                  .join("") || "—") +
                "</td>"
              );
            })
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody><tfoot><tr><th>Total de stories</th>" +
    list
      .map(
        (r) =>
          "<td>" +
          scopedStories().filter((t) => t.release === r.id && t.j === j)
            .length +
          "</td>",
      )
      .join("") +
    '</tr></tfoot></table></div></div><div id="inspect" hidden></div>'
  );
}
function rlContext() {
  const stories = scopedStories(),
    r = rlCurrent();
  return (
    '<div class="rlContext">' +
    rlScopeBar() +
    (pos.p === "home"
      ? b("rel:compare", ic("Columns2") + "Comparar releases")
      : "") +
    (r ? text(r.description) : "") +
    group(
      "Stories e decisões deste recorte",
      stories
        .map((t) =>
          row("rel:story:" + t.id, t.title, paths[t.j][0] + " · " + t.tech),
        )
        .join("") || text("Sem stories neste recorte."),
    ) +
    "</div>"
  );
}
function rlEditStory(j, s, id) {
  if (id) return record8(id);
  const step = paths[j][5][s];
  const page = story8({
    id: "local-" + kbId(),
    title: "Nova story",
    description: "",
    j,
    s,
    rule: "",
    accept: "",
    release: rlCurrent()?.id || "none",
    screen: sid(step[0]).id,
    tech: step[7],
  });
  return kbSave(
    (pages) => pages.push(page),
    () => {
      refresh8();
      record8(page.id);
      $("#rForm [name=title]")?.select();
    },
  );
}
function rlArchLink(t) {
  return (rl.diagrams || [])
    .filter((d) => d.story === t.id)
    .map((d) =>
      row(
        "rel:diagram:" + d.id,
        d.title,
        "Gerado no Archify · " + rlName(d.release),
      ),
    )
    .join("");
}
function rlAssign(id) {
  const items = allStories().filter((t) => t.release !== id && t.primary !== false);
  show(
    "Adicionar a " + rlBy(id).title,
    '<input id="rlFind" placeholder="Buscar story ou passo…"><div id="rlHits"></div>',
  );
  const el = $("#rlFind");
  el.oninput = () => {
    $("#rlHits").innerHTML =
      items
        .filter((t) =>
          norm(
            [t.title, paths[t.j][5][t.s][1], paths[t.j][0]].join(" "),
          ).includes(norm(el.value)),
        )
        .map((t) =>
          row(
            "rel:to:" + t.id + ":" + id,
            t.title,
            rlName(t.release) + " · " + paths[t.j][5][t.s][1],
            "Plus",
          ),
        )
        .join("") || text("Nenhuma story disponível.");
  };
  el.oninput();
}
