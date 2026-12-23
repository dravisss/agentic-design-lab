let D,
  L,
  P,
  R,
  items = {},
  lists = {},
  pos = {
    p: "home",
    id: "",
    j: 0,
    s: 2,
    z: 0,
    layer: "Todos",
    q: "",
    group: "",
  },
  stack = [],
  active = "campo-admin",
  other = "",
  notes = [],
  draft = "",
  timer;
const $ = (s) => document.querySelector(s),
  ic = (n) => D.icons[n] || "",
  esc = (v) =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;"),
  num = (i) => String(i + 1).padStart(2, "0"),
  date = (t) => new Date(t).toLocaleDateString("pt-BR");
const b = (a, h, c = "", t = "") =>
  '<button data-a="' +
  esc(a) +
  '" class="' +
  c +
  '" ' +
  (t ? 'title="' + esc(t) + '" aria-label="' + esc(t) + '"' : "") +
  ">" +
  h +
  "</button>";
const tag = (t) => '<div class="eyebrow">' + esc(t) + "</div>",
  text = (t) => "<p>" + esc(t) + "</p>",
  h = (t) => "<h2>" + esc(t) + "</h2>",
  prose = (a, t) => (t ? "<h3>" + esc(a) + "</h3>" + text(t) : "");
const link = (a, t) => b(a, esc(t) + ic("ArrowUpRight"), "link");
const row = (a, t, d = "", icon = "ChevronRight") =>
  b(
    a,
    "<span><b>" +
      esc(t) +
      "</b><small>" +
      esc(d) +
      "</small></span>" +
      ic(icon),
    "row",
  );
const sections = {
  vision: "Visão do produto",
  areas: "Áreas de trabalho",
  research: "Investigações",
  refs: "Referências",
  studies: "Estudos visuais",
  screens: "Telas",
  surfaces: "Superfícies",
  components: "Componentes",
  tokens: "Tokens",
  design: "Identidade e padrões",
  experiments: "Experimentos",
  rounds: "Rodadas",
  choices: "Decisões registradas",
  history: "Histórico",
  audit: "Auditoria",
  delivery: "Entrega",
  models: "Jornadas e stories",
};
const icon = {
  vision: "Compass",
  areas: "FolderOpen",
  research: "NotebookPen",
  refs: "Bookmark",
  studies: "BookOpen",
  screens: "Smartphone",
  surfaces: "PanelsTopLeft",
  components: "Layers",
  tokens: "Palette",
  design: "PenTool",
  rounds: "History",
  history: "History",
  delivery: "PackageOpen",
  choices: "Check",
  models: "Route",
};
const browse = (k, t) =>
  row(
    "list:" + k,
    t || sections[k],
    lists[k]?.length ? lists[k].length + " registros" : "",
    icon[k] || "ArrowRight",
  );
const file = (f) => D.files[(f || "").split(".")[0]],
  img = (f) =>
    file(f) ? '<img loading="lazy" src="/img/' + file(f) + '" alt="">' : "";
const sid = (n) => L.screens.find((s) => s.route === routes[n]),
  title = (s) => L.labels[s.id] || s.title;
const section = (id) => P.sections.find((v) => v.id === id);
const archive = (r) => L.baseline.retired.includes(r.id);
const selected = (r) => Object.values(D.choices).includes(r.id);
const rid = (r) => (r ? "rounds/" + r.id : ""),
  lookup = (id) => R.find((r) => r.id === id);
const photo = (r) =>
  D.photos.includes("/photo/" + r.id + "1160")
    ? '<img loading="lazy" src="/photo/' + r.id + '1160" alt="">'
    : "";
const screenPhoto = (s) =>
  L.surfaces.find((u) => u.screen === s.id && u.images?.length)?.images[0];
const secFor = (s) => P.sections.filter((a) => a.screens?.includes(s.id));
const screenRounds = (s) => R.filter((r) => r.screen === s.id);
const stepsFor = (s) =>
  paths.flatMap((p, j) =>
    p[5].flatMap((u, k) => (routes[u[0]] === s.route ? [[j, k]] : [])),
  );
function optionRound(o) {
  try {
    const url = new URL(o.url);
    const direct = lookup(url.searchParams.get("round"));
    if (direct) return direct;
    const study = L.studies.find((s) => s.url === o.url);
    if (study) {
      const r = R.find(
        (r) => r.study === study.id || r.id === "estudio-" + study.id,
      );
      if (r) return r;
    }
    if (
      url.origin === "http://127.0.0.1:4317" &&
      /^#(arquitetura3-|mapas-|centralprojeto3-)/.test(url.hash)
    ) {
      const candidates = R.filter(
        (r) => r.title === o.title && r.id.startsWith("estudio-"),
      );
      if (candidates.length === 1) return candidates[0];
    }
  } catch {}
}
function setup() {
  const put = (type, id, t, d, x, group = "", pic = "") => {
    let v = { type, id: type + "/" + id, t, d, x, group, pic };
    items[v.id] = v;
    (lists[type] ??= []).push(v);
  };
  P.sections.forEach((s) => put("areas", s.id, s.title, s.task, s));
  D.investigations.forEach((v, i) =>
    put(
      "research",
      i,
      v.title,
      v.question,
      v,
      section(v.section)?.title,
      img(v.options?.[0]?.image),
    ),
  );
  [
    ...P.references,
    ...L.references.map((t) => ({
      path: t.split(" · ")[0],
      note: t.split(" · ")[1],
    })),
  ].forEach((v, i) => put("refs", i, v.note, v.path, v));
  L.studies.forEach((s) =>
    put("studies", s.id, s.title, s.detail, s, s.group, img(s.images?.[0])),
  );
  L.screens.forEach((s) =>
    put(
      "screens",
      s.id,
      title(s),
      s.route,
      s,
      secFor(s)[0]?.title || "Outras",
      img(screenPhoto(s)),
    ),
  );
  for (const k of ["surfaces", "components", "experiments", "tokens"])
    L[k].forEach((s) =>
      put(
        k,
        s.id,
        s.title,
        s.detail || s.value || s.path,
        s,
        s.group,
        img(s.images?.[0]),
      ),
    );
  for (const [a, v] of [
    ["Padrão", L.patterns],
    ["Diretriz", L.guidelines],
    ["Direção anterior", L.archivedDirections],
  ])
    v.forEach((t, i) =>
      put(
        "design",
        a + i,
        t.title || t.split(" · ")[0],
        t.description || t,
        t,
        a,
      ),
    );
  R.forEach((r) =>
    put(
      "rounds",
      r.id,
      r.title,
      r.summary,
      r,
      archive(r) ? "Arquivadas" : section(r.section)?.title,
      photo(r) ||
        img(
          L.studies.find((v) => v.id === r.study || "estudio-" + v.id === r.id)
            ?.images?.[0],
        ),
    ),
  );
  Object.entries(D.choices).forEach(([k, id]) =>
    put("choices", id, lookup(id).title, k, lookup(id)),
  );
  D.history.forEach((s) =>
    put(
      "history",
      s.id,
      s.summary || s.type,
      date(s.date) + " · revisão " + s.revision,
      s,
      s.type,
    ),
  );
  [...L.audit, ...L.limitations].forEach((s, i) =>
    put(
      "audit",
      i,
      i < L.audit.length
        ? "Observação " + num(i)
        : "Limite do inventário " + num(i - L.audit.length),
      s,
      s,
    ),
  );
  paths.forEach((p, j) =>
    p[5].forEach((u, i) =>
      put(
        "models",
        j + "-" + i,
        u[1],
        stepIntent[j][i] + " · " + p[0],
        [j, i],
        p[0],
      ),
    ),
  );
}
function header() {
  const mode = ["design", "library", "build", "diagram", "diagrams", "interface-versions", "journey-flow"].includes(
    pos.p,
  )
    ? "design"
    : pos.p === "biblioteca"
      ? "biblioteca"
      : pos.p === "live" ||
          pos.p === "map" ||
          pos.p === "diagram" ||
          pos.p === "flow"
        ? "map"
        : pos.p === "board" || pos.p === "studio" || pos.p === "desks"
          ? "board"
          : pos.p === "library" ||
              ([
                "screens",
                "components",
                "studies",
                "tokens",
                "rounds",
                "surfaces",
              ].includes(pos.id.split("/")[0]) &&
                ["item", "list"].includes(pos.p))
            ? "design"
            : "home";
  const section = {home:"Produto",map:"Mapa",board:"Mesa",design:"Design",biblioteca:"Biblioteca"};
  document.title = section[mode] + " · " + P.name + " · Design Lab";
  $("header").innerHTML =
    '<div class="headleft">' +
    b("home", '<img class="mark" src="trajeto.svg" alt="" width="28" height="28">Design Lab', "logo") +
    projectPicker() +
    "</div><nav>" +
    [
      ["home", "Produto"],
      ["map", "Mapa"],
      ["design", "Design"],
      ["biblioteca", "Biblioteca"],
      ["board", "Mesa"],
    ]
      .map(([k, t], i) =>
        b(k, t, k === mode ? "active" : "")
          .replace(' data-a=', k === mode ? ' aria-current="page" data-a=' : ' data-a='),
      )
      .join("") +
    '</nav><div class="right">' +
    liveBadge() +
    b(
      kbArea() ? "kb:search" : "search",
      ic("Search") + "<kbd>⌘ K</kbd>",
      "search",
      "Buscar em todo o projeto",
    ) +
    "</div>";
}
function art() {
  let seed = 41;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let svg =
    '<svg class="print" viewBox="0 0 710 360" preserveAspectRatio="xMidYMid slice"><defs><filter id="paper"><feTurbulence baseFrequency=".54" numOctaves="3"/></filter></defs><path fill="#e8dfc1" d="M0 0h710v360H0z"/><circle cx="510" cy="108" r="71" fill="#d86239"/>';
  for (let i = 0; i < 53; i++) {
    let y = 60 + i * 5;
    svg +=
      '<path d="M-30 ' +
      (y + 90) +
      "Q90 " +
      (y - 85) +
      " 275 " +
      (y + 46) +
      "T780 " +
      (y - 77) +
      '" stroke="#557862" stroke-width=".85" opacity=".5" fill="none"/>';
  }
  for (const [x, y, w, h, c, count] of [
    [75, 235, 165, 93, "#356357", 78],
    [267, 98, 146, 80, "#1d5344", 92],
    [440, 244, 187, 90, "#9d4829", 103],
    [656, 162, 98, 79, "#244438", 57],
  ]) {
    let last = [x, y];
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2,
        d = Math.pow(r(), 0.68),
        px = x + Math.cos(a) * d * w,
        py = y + Math.sin(a) * d * h;
      if (i % 3 === 0)
        svg +=
          '<path d="M' +
          last.join(" ") +
          "L" +
          px +
          " " +
          py +
          '" stroke="' +
          c +
          '" opacity=".33"/>';
      svg +=
        '<circle cx="' +
        px +
        '" cy="' +
        py +
        '" r="' +
        (1 + r() ** 4 * 8) +
        '" fill="' +
        c +
        '"/>';
      last = [px, py];
    }
  }
  return (
    svg +
    '<path d="M30 243C158 217 175 94 271 99S360 310 451 249 546 147 674 166" fill="none" stroke="#fff8d9" stroke-width="3"/>' +
    [
      [110, 211],
      [271, 99],
      [451, 249],
      [620, 162],
    ]
      .map(
        ([x, y]) =>
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="10" fill="#faf6db" stroke="#193c32" stroke-width="4"/>',
      )
      .join("") +
    '<rect width="710" height="360" filter="url(#paper)" opacity=".27" style="mix-blend-mode:multiply"/></svg>'
  );
}
function home() {
  return (
    '<div class="book"><section class="hero"><div>' +
    tag("Caderno de produto　 /　 Revisão " + D.revision) +
    '<h1>' + esc(P.name) + '<span>.</span></h1><p class="lead">' +
    esc(P.vision) +
    "</p>" +
    link("chapter:0", "Ler o caderno") +
    "</div><figure>" +
    art() +
    '<figcaption>FIG. 01　 /　 DA FALA À SÍNTESE</figcaption></figure></section><div class="columns"><section><div class="heading">' +
    h("Explorar o projeto") +
    b("index", "Índice " + ic("ArrowUpRight"), "sub") +
    "</div>" +
    row(
      "biblioteca",
      "Pesquisa e referências",
      D.investigations.length +
        " registros de investigação · " +
        lists.refs.length +
        " referências",
      "NotebookPen",
    ) +
    row(
      "map",
      "Jornadas e relações",
      paths.length + " jornadas propostas · " + lists.models.length + " passos",
      "Route",
    ) +
    row(
      "design",
      "Design e acervo",
      L.screens.length +
        " telas · " +
        L.components.length +
        " componentes · " +
        L.studies.length +
        " estudos",
      "Layers",
    ) +
    '</section><section><div class="heading">' +
    h("De onde paramos") +
    link("list:history", "Histórico") +
    "</div>" +
    b(
      "studio",
      '<div class="previewPic">' +
        photo(lookup(active)) +
        "</div><div>" +
        tag("Mesa de trabalho") +
        "<h3>" +
        esc(lookup(active).title) +
        "</h3><p>" +
        esc(
          active === "campo-admin"
            ? "Siga uma evidência do mapa até o relatório."
            : section(lookup(active).section)?.title,
        ) +
        "</p><strong>Abrir na Mesa " +
        ic("ArrowRight") +
        "</strong></div>",
      "resume",
    ) +
    link("desks", "Explorar os estudos") +
    "</section></div></div>"
  );
}
const back = () => b("back", ic("ArrowLeft") + "Voltar", "back");
const start = (t, k) => back() + tag(k) + "<h1>" + esc(t) + "</h1>";
function links(arr, t = "") {
  const out = arr.map((id) => items[id]).filter(Boolean);
  return out.length
    ? (t ? "<h3>" + esc(t) + "</h3>" : "") +
        out.map((v) => row("item:" + v.id, v.t, v.d)).join("")
    : "";
}
const relRounds = (rs, t = "Rodadas relacionadas") => links(rs.map(rid), t);
const group = (t, html, open = false) =>
  html
    ? "<details " +
      (open ? "open" : "") +
      "><summary>" +
      esc(t) +
      "</summary>" +
      html +
      "</details>"
    : "";
const values = (t, arr) =>
  arr?.length
    ? group(
        t + " · " + arr.length,
        arr
          .map((v) => text(typeof v === "string" ? v : JSON.stringify(v)))
          .join(""),
      )
    : "";
const pics = (list) =>
  (list || [])
    .filter(file)
    .map((v) => b("image:" + file(v), img(v), "shot", "Ampliar captura"))
    .join("");
const internal = (ids) => ids.map((k) => browse(k)).join("");
function vision() {
  return (
    start(P.name, "Visão do produto") +
    "<blockquote>" +
    esc(P.vision) +
    '</blockquote><div class="columns"><section>' +
    prose("Problema", P.problem) +
    prose("Princípios", P.principles.join(" · ")) +
    prose("Escopo", P.scope) +
    prose("Organização", P.shell) +
    prose("Modelo de dados", P.data) +
    "</section><section>" +
    prose("Direção visual", P.brand) +
    "<h3>Perguntas abertas</h3>" +
    P.questions.map(text).join("") +
    internal(["areas", "research", "refs", "choices"]) +
    "</section></div>" +
    values(
      "Tokens do produto",
      Object.entries(P.tokens).map(([k, v]) => k + " · " + v),
    )
  );
}
const norm = (t) =>
  String(t)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
function catalog(k) {
  const arr = lists[k],
    groups = [...new Set(arr.map((v) => v.group).filter(Boolean))];
  return (
    start(sections[k], arr.length + " registros · " + esc(P.name)) +
    (k === "research"
      ? link("list:refs", "Referências do produto")
      : k === "design"
        ? link("open:campo-biblioteca", "Biblioteca interativa")
        : k === "rounds"
          ? link("list:choices", "Ver escolhas registradas")
          : "") +
    '<div class="query"><input type="search" id="query" aria-label="Filtrar" placeholder="Filtrar nesta coleção…" value="' +
    esc(pos.q) +
    '">' +
    (groups.length
      ? '<select id="group" aria-label="Grupo"><option value="">Todos os grupos</option>' +
        groups
          .map(
            (t) =>
              "<option " +
              (pos.group === t ? "selected" : "") +
              ">" +
              esc(t) +
              "</option>",
          )
          .join("") +
        "</select>"
      : "") +
    '</div><div id="results"></div>'
  );
}
function results() {
  const arr = lists[pos.id].filter(
    (v) =>
      (!pos.group || v.group === pos.group) &&
      norm([v.t, v.d, v.id, v.group].join(" ")).includes(norm(pos.q)),
  );
  $("#results").innerHTML =
    "<small>" +
    arr.length +
    ' encontrados</small><div class="catalog">' +
    arr
      .map((v) =>
        b(
          "item:" + v.id,
          (v.type === "rounds"
            ? thumb(v.x)
            : v.pic
              ? '<div class="thumb">' + v.pic + "</div>"
              : "") +
            tag(
              v.type === "rounds" && selected(v.x)
                ? "Escolha registrada"
                : v.group || sections[v.type],
            ) +
            "<b>" +
            esc(v.t) +
            "</b><small>" +
            esc(v.d) +
            "</small>",
          "record",
        ),
      )
      .join("") +
    "</div>";
}
function detail(id) {
  if (id.startsWith("screens/") && typeof screenPage === "function")
    return screenPage(items[id].x);
  const { t, d, type: k, x: v, group: g } = items[id];
  let body = "",
    heading = start(t, sections[k] + (g ? " · " + g : ""));
  const origin = (sid) =>
    sid && items["screens/" + sid]
      ? links(["screens/" + sid], "Tela de origem")
      : "";
  const related = (a) =>
    links(
      lists.research.filter((q) => q.x.section === a).map((q) => q.id),
      "Investigações da área",
    );
  switch (k) {
    case "models":
      return sheet(...v);
    case "areas":
      body =
        links(v.screens?.map((x) => "screens/" + x) || [], "Telas") +
        links(v.studies?.map((x) => "studies/" + x) || [], "Estudos") +
        related(v.id) +
        relRounds(R.filter((r) => r.section === v.id));
      break;
    case "research":
      body =
        researchExtra(v) +
        tag("Versão " + v.version + " · " + date(v.date)) +
        prose("O que encontramos", v.finding) +
        prose("Em aberto", v.open) +
        prose("Como retomar", v.next) +
        prose("Limites", v.limits) +
        (v.options || [])
          .map(
            (o) =>
              "<article>" +
              prose(o.title, o.observe) +
              (optionRound(o)
                ? link("open:" + optionRound(o).id, "Experimentar esta rodada")
                : "") +
              pics([o.image]) +
              "</article>",
          )
          .join("") +
        "<h3>Fontes</h3>" +
        v.sources
          .map((o) => text((o.path || o.url) + " · " + o.note))
          .join("") +
        links(
          lists.research
            .filter((q) => q.x.id === v.id && q.id !== id)
            .map((q) => q.id),
          "Outras versões",
        ) +
        links(["areas/" + v.section], "Área de trabalho");
      break;
    case "surfaces":
      body =
        prose("Evidência", v.evidence) +
        prose("Fonte", v.source) +
        pics(v.images) +
        (v.screen
          ? origin(v.screen)
          : text("O inventário não associou esta superfície a uma tela."));
      break;
    case "screens":
      body =
        link("work:" + v.id, "Abrir na Mesa") +
        prose("Fonte", v.path + " · " + v.evidence) +
        text(v.inference) +
        stepsFor(v)
          .map(([j, s]) =>
            row("step:" + j + ":" + s, paths[j][5][s][1], paths[j][0], "Route"),
          )
          .join("") +
        relRounds(screenRounds(v)) +
        group(
          "Superfícies e capturas",
          links(
            L.surfaces
              .filter((u) => u.screen === v.id)
              .map((u) => "surfaces/" + u.id),
          ),
          true,
        ) +
        group(
          "Componentes identificados por importação",
          links(v.components.map((x) => "components/" + x)),
        ) +
        values("Estados", v.states) +
        values("Ligações", v.links) +
        links(
          secFor(v).map((a) => "areas/" + a.id),
          "Áreas",
        );
      break;
    case "studies":
      body =
        (v.url.startsWith("http://127.0.0.1:4317/")
          ? '<a href="' +
            esc(v.url) +
            '" target="_blank" rel="noopener">Abrir no estúdio de origem ↗</a>'
          : "") +
        relRounds(
          R.filter((r) => r.study === v.id || r.id === "estudio-" + v.id),
          "Versão interativa",
        ) +
        pics(v.images) +
        prose("Origem registrada", v.url);
      break;
    case "design":
      body =
        typeof v === "object"
          ? values("Fundamentos", Object.entries(v.tokens || {})) +
            relRounds(Object.values(v.rounds).map(lookup).filter(Boolean))
          : link("open:campo-biblioteca", "Ver biblioteca");
      break;
    case "components":
      body =
        (L.specimens[v.id]
          ? '<iframe class="spec" sandbox="allow-scripts" src="/spec/' +
            L.specimens[v.id] +
            '"></iframe>'
          : "") +
        links(
          L.screens
            .filter((s) => s.components.includes(v.id))
            .map((s) => "screens/" + s.id),
          "Telas com importação identificada",
        ) +
        group(
          "Tokens referenciados",
          links(v.tokens.map((id) => "tokens/" + id)),
        ) +
        group(
          "Componentes usados",
          links(v.components.map((id) => "components/" + id)),
        ) +
        ["exports", "variants", "states"]
          .map((k) =>
            values(
              {
                exports: "Exportações",
                variants: "Variantes",
                states: "Estados",
                tokens: "Tokens",
                components: "Dependências",
              }[k],
              v[k],
            ),
          )
          .join("");
      break;
    case "tokens":
      body =
        (/^#[a-fA-F0-9]{3,8}$/.test(v.value)
          ? '<div class="color" style="background:' + v.value + '"></div>'
          : "") +
        prose("Seletor", v.selector) +
        prose("Origem", v.path) +
        links(
          L.components
            .filter((c) => c.tokens.includes(v.id))
            .map((c) => "components/" + c.id),
          "Componentes relacionados",
        );
      break;
    case "rounds":
    case "choices":
      body =
        tag(
          (archive(v)
            ? "Arquivada · "
            : selected(v)
              ? "Escolha registrada · "
              : "") + date(v.date),
        ) +
        (k === "choices" ? text(v.summary) : "") +
        '<div class="actions">' +
        b("open:" + v.id, "Abrir na Mesa " + ic("ArrowRight"), "solid") +
        (v.id !== active
          ? b("pair:" + v.id, "Comparar com a Mesa", "sub")
          : "") +
        "</div>" +
        photo(v) +
        origin(v.screen) +
        links(["areas/" + v.section], "Área") +
        relRounds([v.from, v.alsoFrom].map(lookup).filter(Boolean), "Origem") +
        (v.parts || [])
          .map((x) => row("item:rounds/" + x.round, x.aspect, x.note))
          .join("") +
        group("Pesquisas da área", related(v.section)) +
        relRounds(
          R.filter((x) => x.from === v.id),
          "Derivações",
        );
      break;
    case "history":
      body =
        links([
          "areas/" + v.section,
          "rounds/" + v.round,
          ...lists.research
            .filter(
              (x) => x.x.id === v.investigation && x.x.version === v.version,
            )
            .map((x) => x.id),
        ]) + prose("Evento", v.type);
      break;
    case "refs":
      body = internal(["research", "surfaces", "studies"]);
      break;
    default:
      body = link("library", "Voltar ao acervo");
  }
  return heading + text(d) + body;
}
function layerData(j, s) {
  const [name, goal, actor, trigger, outcome, steps] = paths[j],
    [n, action, story, benefit, concept, rule, accept, tech] = steps[s],
    screen = sid(n),
    rs = screenRounds(screen),
    sur = L.surfaces.filter((v) => v.screen === screen.id),
    sections = secFor(screen),
    research = lists.research
      .filter((v) => sections.some((a) => a.id === v.x.section))
      .map((v) => v.id);
  const obj = paths.flatMap((p, a) =>
    p[5].flatMap((u, k) =>
      u[4] === concept && !(a === j && s === k)
        ? ["models/" + a + "-" + k]
        : [],
    ),
  );
  const stepsList = steps
    .map((u, k) => row("step:" + j + ":" + k, u[1], u[2]))
    .join("");
  return [
    [
      trigger,
      goal,
      prose("Ator", actor) + prose("Progresso desejado", outcome),
    ],
    [
      name,
      goal,
      prose("Entrada", trigger) + prose("Desfecho", outcome) + stepsList,
    ],
    [
      action,
      story + " para " + benefit + ".",
      prose("Pessoa", actor) +
        prose("Resultado observável", accept) +
        links(["screens/" + screen.id], "Onde acontece"),
    ],
    [
      story,
      "Como " +
        actor +
        ", quero " +
        story[0].toLowerCase() +
        story.slice(1) +
        " para " +
        benefit +
        ".",
      prose("Regra proposta", rule) +
        prose("Exemplo de aceite", accept) +
        prose(
          "Pergunta de revisão",
          "Em que situação a pessoa conseguiria executar a ação sem alcançar o benefício?",
        ),
    ],
    [
      capNames[n],
      "O produto permite " +
        story[0].toLowerCase() +
        story.slice(1) +
        " para " +
        benefit +
        ".",
      prose("Objeto", concept) +
        links(obj, "Outros usos do conceito") +
        links(["screens/" + screen.id]),
    ],
    [
      concept,
      rule,
      prose("Comando proposto", action) +
        prose("Evento proposto", events[n]) +
        links(obj, "Mesmo conceito em outros passos"),
    ],
    [
      title(screen),
      screen.route + " · " + screen.path,
      links(["screens/" + screen.id]) +
        relRounds(rs) +
        group(
          "Estados e superfícies",
          links(sur.map((v) => "surfaces/" + v.id)),
        ) +
        group(
          "Componentes",
          links(screen.components.map((id) => "components/" + id)),
        ),
    ],
    [
      tech,
      "Hipótese de ligação técnica a partir do mapa de arquitetura.",
      diagramListFor(
        n === 6 ? "dataflow" : n === 16 ? "workflow" : "architecture",
      ) +
        link("diagrams", "Todos os diagramas") +
        prose(
          "Fonte do produto",
          "documentation/architecture-map.md · " + screen.path,
        ) +
        prose(
          "Decisão a examinar",
          "Como preservar a origem e o estado de " +
            concept.toLowerCase() +
            " ao mudar de tela?",
        ) +
        links(["screens/" + screen.id]) +
        group(
          "Arquitetura documentada do projeto",
          text(
            "A coleta recebe uma conversa em tempo real ou um arquivo. Depois da transcrição, a extração gera narrativas. Os embeddings alimentam o agrupamento e o mapa. O grafo de conhecimento segue outra trilha de análise.",
          ) +
            prose(
              "Interface e estado",
              "As rotas de app/ usam componentes e contextos de autenticação, projeto, tema, idioma e assinatura.",
            ) +
            prose(
              "Servidor e processamento",
              "Rotas em app/api/ atendem o produto. Funções assíncronas reagem ao Firestore e executam tarefas em lote. O áudio fica no Storage e o índice vetorial usa Pinecone.",
            ) +
            prose(
              "Dados do projeto",
              "Entrevistas guardam transcrição e estado. Narrativas guardam texto, grupo e posição. Os relatórios contêm blocos.",
            ),
        ) +
        group(
          "Dependências inferidas por importação",
          links(screen.components.map((id) => "components/" + id)),
        ),
    ],
    [
      "Evidência e lacunas",
      sur.length +
        " superfícies associadas · " +
        rs.length +
        " rodadas diretamente ligadas à tela.",
      prose("Exemplo proposto, sem execução registrada", accept) +
        prose(
          "Limite",
          "As investigações abaixo são da mesma área. Confira as evidências de implementação em cada estudo.",
        ) +
        links(research, "Investigações da área") +
        links(
          sur.map((v) => "surfaces/" + v.id),
          "Inventário",
        ) +
        relRounds(rs),
    ],
  ];
}
function sheet(j, s) {
  return (
    start(paths[j][5][s][1], "Passo · " + paths[j][0]) +
    text(stepIntent[j][s]) +
    linkedStories(j, s) +
    b("rel:addStory:" + j + ":" + s, ic("Plus") + "Nova story", "link") +
    layerData(j, s)
      .map(([t, d, body], i) =>
        [3, 8].includes(i) ? "" : group(layers[i] + " · " + t, text(d) + body),
      )
      .join("") +
    link("step:" + j + ":" + s, "Localizar no mapa")
  );
}
function lensView() {
  const { j, s, l } = pos,
    [t, d, body] = layerData(j, s)[l];
  return (
    start(
      t,
      layers[l] +
        " · " +
        paths[j][5][s][1] +
        (l === 6 || l === 8 ? "" : " · proposta"),
    ) +
    text(d) +
    body +
    link("step:" + j + ":" + s, "Ver as nove camadas")
  );
}
function studio() {
  const r = lookup(active);
  toolsBar();
  const el = $("#frames");
  el.classList.toggle("double", !!other);
  for (const [i, id] of [active, other].entries()) {
    const old = el.children[i];
    if (!id) {
      old?.remove();
      continue;
    }
    if (old?.dataset.id === id) continue;
    const wrap = document.createElement("div");
    wrap.dataset.id = id;
    wrap.innerHTML =
      '<div class="cap">' +
      esc(lookup(id).title) +
      (archive(lookup(id))
        ? " · Arquivada"
        : selected(lookup(id))
          ? " · Escolhida"
          : "") +
      '</div><iframe title="' +
      esc(lookup(id).title) +
      '" sandbox="allow-scripts" src="/round/' +
      id +
      '"></iframe>';
    if (old) old.replaceWith(wrap);
    else el.append(wrap);
  }
}
function delivery() {
  return (
    start("Entrega", "Rascunho local · revisão " + D.revision) +
    prose("Recorte em revisão", lookup(active).title) +
    prose(
      "Escolhas registradas no projeto",
      "Estas escolhas pertencem a escopos distintos. A prévia não altera o projeto.",
    ) +
    links(lists.choices.map((v) => v.id)) +
    prose(
      "Notas deste ensaio",
      notes.map((v) => lookup(v.id).title + " · " + v.text).join(" / ") ||
        "Sem notas locais.",
    ) +
    b("note", ic("Plus") + "Anotar", "sub") +
    b("download", "Baixar resumo " + ic("Download"), "solid") +
    text(
      "O resumo inclui fontes, escolhas, limites e notas. Para preparar o pacote da rodada, use o Lab original.",
    ) +
    `<a href="http://127.0.0.1:4890/p/${labEdition.legacyId}/?round=` +
    active +
    '" target="_blank" rel="noopener">Abrir a rodada no Lab original ↗</a>'
  );
}
function render() {
  document.body.classList.toggle("vMode", storyMap.isActive());
  document.body.classList.toggle("vQuiet", storyMap.isActive() && storyMap.state.quiet);
  header();
  const { p, id } = pos,
    main = $("main"),
    work = p === "studio";
  for (const root of main.querySelectorAll("[data-flow-key],[data-interface-workspace]")) root.cleanWorkspace?.();
  if (p === "interface-versions") main.replaceChildren();
  main.hidden = work;
  $("#studio").hidden = !work;
  document.body.classList.toggle("mapPage", p === "map");
  document.body.classList.remove("wide");
  main.className = p === "home" ? "" : p === "map" ? "chart" : "detail";
  if (kbArea()) {
    main.className = "kbMain";
    kbMount();
    return;
  }
  if (location.hash.startsWith("#p/")) {
    const route = {
      map: "mapa",
      board: "mesa",
      live: "pagina",
      build: "arquitetura",
      library: "acervo",
    }[p];
    if (route) history.replaceState(null, "", "#" + route);
  }
  if (p === "map" && !paths.length) {
    main.innerHTML = start("Mapa do projeto", "Planejamento") + text("Nenhum percurso vinculado ao mapa. Abra as bases de Jornadas, Passos e Stories para organizar o projeto.") +
      row("kb:go:journeys", "Abrir Experiência", "", "Route");
    return;
  }
  if (p === "interface-versions") {
    main.className = "wsMain";
    mountInterfaceVersions(main);
    return;
  }
  if (p === "journey-flow") {
    main.className = "wsMain";
    main.innerHTML = flowPage();
    mountFlows();
    return;
  }
  if (work) {
    studio();
    return;
  }
  main.classList.toggle("diagramMode", p === "diagram");
  main.innerHTML =
    p === "live"
      ? livePage()
      : ["design", "biblioteca"].includes(p)
        ? areasPage(p)
        : p === "build"
          ? archPage()
          : p === "board"
            ? boardPage()
            : p === "flow"
              ? storyboard(+id)
              : p === "chapter"
                ? chapter(pos.ch)
                : p === "diagram"
                  ? diagramPage(id)
                  : p === "diagrams"
                    ? start(
                        "Diagramas do projeto",
                        "Archify · estudo de arquitetura",
                      ) + diagramList()
                    : p === "desks"
                      ? deskHome()
                      : p === "answer"
                        ? answer(+id)
                        : p === "home"
                          ? home()
                          : p === "map"
                            ? projectionPage()
                            : p === "lens"
                              ? lensView()
                              : p === "library"
                                ? typeof collectionPage === "function"
                                  ? collectionPage()
                                  : folio()
                                : p === "item"
                                  ? detail(id)
                                  : id === "vision"
                                    ? vision()
                                    : id === "delivery"
                                      ? delivery()
                                      : catalog(id);
  if (scopeActive() && ["library", "build", "board"].includes(p))
    main.insertAdjacentHTML("afterbegin", rlContext());
  if (p === "map") mountProjection();
  if (p === "board") mountMesa();
  if (storyMap.isActive()) { auditSyncView(); storyMap.notify(); }
  liveAfterRender();
  if (p === "build" && scopeActive() && $("#archlab")) {
    const ts = scopedStories(),
      links = (rl.diagrams || []).filter((d) =>
        ts.some((t) => t.id === d.story),
      );
    $("#archlab").insertAdjacentHTML(
      "afterbegin",
      group(
        "Arquitetura do recorte · " + links.length + " diagramas vinculados",
        links
          .map((d) =>
            row("rel:diagram:" + d.id, d.title, rlStoryBy(d.story).title),
          )
          .join("") +
          text(
            "Escolha uma story para preparar um novo desenho. O histórico do editor reúne todas as versões do projeto.",
          ) +
          ts
            .map((t) => row("rel:arch:" + t.id, t.title, t.tech, "GitBranch"))
            .join(""),
      ),
    );
  }
  if (p === "item" && items[id] && !main.querySelector('[data-a^="pinboard:"]'))
    main
      .querySelector(".back")
      ?.insertAdjacentHTML(
        "afterend",
        b("pinboard:" + id, ic("Plus") + "Mesa", "link"),
      );
  if (
    p === "item" &&
    stack.at(-1)?.inspectorReturn &&
    main.querySelector(".back")
  )
    main.querySelector(".back").innerHTML =
      ic("ArrowLeft") +
      (stack.at(-1).inspectorReturn.state.layers
        ? "Voltar às camadas"
        : "Voltar ao mapa");
  if (p === "diagram" || p === "diagrams")
    ($(".diagTop") || main).insertAdjacentHTML(
      "afterbegin",
      b("build", ic("GitBranch") + "Criar com Archify", "solid") +
        (p === "diagram" ? b("pinboard:arch/" + id, ic("Plus") + "Mesa") : ""),
    );
  if (p === "diagram")
    $("#diagramSelector").onchange = (e) => act("diagram:" + e.target.value);
  if ($("#query")) {
    results();
    $("#query").oninput = (e) => {
      pos.q = e.target.value;
      results();
    };
    if ($("#group"))
      $("#group").onchange = (e) => {
        pos.group = e.target.value;
        results();
      };
  }
}
function show(t, contents) {
  const box = $("dialog");
  box.innerHTML =
    '<div class="heading">' +
    h(t) +
    b("close", ic("X"), "", "Fechar") +
    "</div>" +
    contents;
  box.classList.remove("panel9");
  if (storyMap.isActive() && !/Comparar|Investigar/.test(t)) {
    box.classList.add("sideMenu9");
    box.show();
  } else {
    box.classList.remove("sideMenu9");
    box.showModal();
  }
  box.scrollTop = 0;
  box.querySelector("input,textarea")?.focus();
}
function search(a) {
  const pick = a === "pick" || a === "compare";
  show(
    pick ? "Escolher rodada" : "Buscar no projeto",
    '<input id="find" type="search" placeholder="Nome, conceito ou rota…" aria-label="Buscar"><div id="hits"></div>',
  );
  const input = $("#find");
  input.oninput = () => {
    const q = norm(input.value.trim());
    const found = (pick ? lists.rounds : Object.values(items)).filter(
      (v) =>
        norm([v.t, v.id, v.d, v.group].join(" ")).includes(q) &&
        (!pick || active !== v.x.id),
    );
    const storyResults =
      pick || !q
        ? []
        : scopedStories().filter((t) =>
            norm(t.title + " " + t.description).includes(q),
          );
    $("#hits").innerHTML =
      "<p>" +
      (found.length + storyResults.length) +
      " resultados</p>" +
      storyResults
        .map((t) =>
          row(
            "rel:story:" + t.id,
            t.title,
            rlName(t.release) + " · " + paths[t.j][5][t.s][1],
          ),
        )
        .join("") +
      found
        .map((v) =>
          row(
            pick ? (a === "pick" ? "open:" : "pair:") + v.x.id : "item:" + v.id,
            v.t,
            sections[v.type] + " · " + (v.group || v.d),
          ),
        )
        .join("");
  };
  input.onkeydown = (e) => {
    if (e.key === "Enter") $("#hits button")?.click();
  };
  input.oninput();
}
function act(str) {
  if (str.startsWith("audit:activity:"))
    return auditOpenActivity(kbFind(str.slice("audit:activity:".length)));
  if (str === "audit:copy") return auditCopy();
  if (str === "audit:copyview") return auditCopy(auditViewURL());
  if (str === "audit:copybench") return auditCopy(new URL(wbURL(), location.href).href);
  if (str.startsWith("audit:copy:"))
    return auditCopy(location.origin + "/" + auditObjectRoute(str.slice(11)));
  if (!str.startsWith("rel:undo:")) $("#toast").className = "";
  const [a, v, k, l] = str.split(":"),
    dialog = $("dialog");
  if (a === "save") {
    const val = $("textarea").value.trim();
    if (!val) return;
    notes.push({ id: active, text: val });
    try {
      labStorage.setItem("horizontes-" + D.runtime.id + "-notes", JSON.stringify(notes));
    } catch {}
  }
  if (dialog.open) dialog.close();
  if (a === "invoke9" || a === "connect9") return invoke9(v, k);
  if (a === "search" || (a === "kb" && v === "search")) return invoke9();
  if (a === "locate8") return locate8(v, k);
  if (a === "rec") return record8(v);
  if (a === "iv") return interfaceVersionOpen(v, k, l);
  if (a === "releaseTalk")
    return talk8(kbFind("journeys"), "release-" + v, rlBy(v).title);
  if (a === "talk") return talk8(kbFind(v));
  if (a === "rclose") return rClose();
  if (a === "rconnect") return picker8(v);
  if (a === "rbind" || a === "runbind") {
    const type = $("#rInline")?.checked ? "embed" : "ref";
    return kbSave(
      (rows) => {
        const row = rows.find((x) => x.id === v);
        if (a === "runbind") row.blocks = row.blocks.filter((x) => x.id !== k);
        else row.blocks.push({ id: kbId(), type, target: k });
      },
      () => {
        refresh8();
        record8(v);
      },
    );
  }
  if (a === "rmap") {
    location.hash = v;
    return;
  }
  if (a === "live") return record8(LIVE_ID);
  if ($("#rDrawer") && a !== "kb") rClose();
  const go = (p, patch = {}) => {
    stack.push({
      ...pos,
      inspectorReturn:
        p === "live" || (p === "item" && patch.id?.startsWith("screens/"))
          ? storyMap.keepInspector()
          : null,
      y: scrollY,
      unfold: [...document.querySelectorAll("main details")].map(
        (el) => el.open,
      ),
      horizontal: [...document.querySelectorAll(".lineage")].map(
        (el) => el.scrollLeft,
      ),
    });
    pos = { ...pos, p, q: "", group: "", ...patch };
  };
  let sy = 0,
    restorePanel;
  switch (a) {
    case "kc":
      return kbCollectionAction(str);
    case "kb":
      return kbAction(v, k, l);
    case "live":
      go("live");
      break;
    case "co":
      return liveAction(v, k);
    case "v":
      return storyMap.action(str);
    case "ask":
      return askAction(str);
    case "area":
      return areasAction(str);
    case "pl":
      return planesAction(str);
    case "rel":
      return releaseAction(str);
    case "design":
    case "biblioteca":
      go(a, { kb: null });
      break;
    case "fromstep":
      return arFromStep(+v, +k);
    case "ar":
      return archAction(str);
    case "ac":
      return collectionAction(str);
    case "fi":
      return fichaAction(str);
    case "sm":
      return storyAction(v, k, l);
    case "pv":
      return projectionAction(v, k, l);
    case "pinboard":
      return boardPin(str.slice(9));
    case "wb":
      return boardAction(v, k, l);
    case "build":
    case "board":
      go(a);
      break;
    case "atlas":
      if (viewMode !== "map" && ["locate", "target", "read"].includes(v)) {
        viewMode = "map";
        render();
      }
      return atlasAction(v, k);
    case "assist":
      return assist();
    case "flow":
    case "answer":
    case "diagram":
      go(a, { id: v });
      break;
    case "diagrams":
    case "desks":
      go(a);
      break;
    case "context":
      return context();
    case "chapter":
      go("chapter", { ch: +v, topic: "Perguntas" });
      break;
    case "topic":
      pos.topic = v;
      render();
      return;
    case "versions":
      versionMode = v;
      return deskPick(+k === 1);
    case "device":
      mobilePreview = !mobilePreview;
      toolsBar();
      return;
    case "study": {
      const study = lists.research.find(
        (n) => n.x.id === v && n.x.options.some(optionRound),
      );
      if (!study) return;
      studyKey = v;
      active = study.x.options.map(optionRound).find(Boolean).id;
      versionMode = "study";
      other = "";
      go("studio");
      break;
    }
    case "work": {
      const rs = R.filter((r) => r.screen === v);
      if (!rs.length)
        return show(
          "Sem estudo interativo",
          text("O inventário desta tela ainda não tem uma rodada vinculada.") +
            link("item:screens/" + v, "Consultar a tela"),
        );
      active = (rs.find(selected) || rs[0]).id;
      other = "";
      versionMode = "screen";
      go("studio");
      break;
    }
    case "home":
      go("home", { kb: null });
      break;
    case "studio":
    case "map":
      if (a === "map" && nativePlanEnabled()) {
        nativePlanOpen(storyMap.isActive() && storyMap.state.layers ? "camadas" : "stories");
        return;
      }
      go(a);
      break;
    case "back":
      pos = stack.pop() || { ...pos, p: "home" };
      restorePanel = pos.inspectorReturn;
      delete pos.inspectorReturn;
      if (restorePanel) {
        const { state, j, mode, scope, story, selection } = restorePanel;
        Object.assign(storyMap.state, structuredClone(state));
        M.focus = j;
        viewMode = mode;
        rlScope = scope;
        rlStory = story;
        chosen = selection;
      }
      sy = pos.y || 0;
      break;
    case "index":
      return show(
        "Índice do projeto",
        chapters.map((_, i) => chapterLink(i)).join("") +
          link("library", "Acervo de design") +
          link("desks", "Estudos da Mesa"),
      );
    case "library":
      go(a);
      break;
    case "list":
    case "item":
      go(a, { id: v });
      break;
    case "expand":
    case "collapse":
      document
        .querySelectorAll("main details")
        .forEach((el) => (el.open = a === "expand"));
      return;
    case "root":
      go("map", { z: 0 });
      break;
    case "journey":
      viewMode = "map";
      M.focus = +v;
      M.opened.add(+v);
      go("map", { j: +v, s: 0 });
      break;
    case "step":
      viewMode = "map";
      M.focus = +v;
      M.opened.add(+v);
      go("map", { j: +v, s: +k });
      break;
    case "all":
      go("map", { z: 3 });
      break;
    case "filter": {
      const opened = [...document.querySelectorAll("main details")].map(
        (el) => el.open,
      );
      pos.layer = v;
      render();
      document
        .querySelectorAll("main details")
        .forEach((el, i) => (el.open = opened[i]));
      return;
    }
    case "layer":
      go("lens", { l: +v });
      break;
    case "cross":
      go("lens", { j: +v, s: +k, l: +l });
      break;
    case "open":
      active = v;
      versionMode = "study";
      other = "";
      go("studio");
      break;
    case "pair":
      other = v;
      go("studio");
      break;
    case "compare":
      if (other) {
        other = "";
        studio();
        return;
      }
      return deskPick(true);
    case "wide":
      document.body.classList.toggle("wide");
      return;
    case "pick":
      return deskPick();
    case "search":
      return search(a);
    case "image":
      return show(
        "Captura do acervo",
        '<img class="enlarge" src="/img/' + v + '">',
      );
    case "about": {
      let r = lookup(active);
      return show(
        r.title,
        text(r.summary) +
          link("item:rounds/" + active, "Origem e vínculos") +
          b("note", ic("Plus") + "Anotar", "sub") +
          notes
            .filter((n) => n.id === active)
            .map((n) => text(n.text))
            .join("") +
          links(
            lists.research
              .filter(
                (t) =>
                  t.x.section === r.section ||
                  t.x.options?.some((o) => optionRound(o)?.id === active),
              )
              .map((t) => t.id),
            "Pesquisa relacionada",
          ) +
          links(["research/0"], "Percurso completo"),
      );
    }
    case "note":
      return show(
        "Nota local · " + lookup(active).title,
        '<textarea maxlength="1800" placeholder="O que preservar ou investigar?"></textarea>' +
          b("save", "Registrar nota", "solid"),
      );
    case "save":
      sy = scrollY;
      break;
    case "download": {
      const el = document.createElement("a");
      el.href = URL.createObjectURL(
        new Blob(
          [
            "# " + P.name + " · revisão " +
              D.revision +
              "\n\n" +
              [active, ...Object.values(D.choices)]
                .map(
                  (id) =>
                    lookup(id).title +
                    " · " +
                    id +
                    "\n" +
                    lookup(id).summary +
                    `\nhttp://127.0.0.1:4890/p/${labEdition.legacyId}/?round=` +
                    id,
                )
                .join("\n\n") +
              "\n\n## Notas locais\n" +
              notes.map((n) => n.id + " · " + n.text).join("\n") +
              "\n\n" +
              P.scope,
          ],
          { type: "text/markdown" },
        ),
      );
      el.download = `${labEdition.legacyId}-revisao.md`;
      el.click();
      setTimeout(() => URL.revokeObjectURL(el.href), 2000);
      return;
    }
    default:
      return;
  }
  render();
  if (a === "journey") atlasAction("target", v);
  if (a === "step") atlasAction("locate", v + "-" + k);
  if (a === "back") {
    document
      .querySelectorAll("main details")
      .forEach((el, i) => (el.open = pos.unfold?.[i] ?? el.open));
    document
      .querySelectorAll(".lineage")
      .forEach((el, i) => (el.scrollLeft = pos.horizontal?.[i] || 0));
  }
  if (restorePanel) {
    storyMap.returnInspector(restorePanel);
    if (restorePanel.story === LIVE_ID) liveRefreshPanel();
  }
  scrollTo(0, sy);
}
function handleLabClick(e) {
  const el = e.target.closest("[data-a]");
  if (el) act(el.dataset.a);
}
function handleLabKey(e) {
  if (
    $("dialog").open ||
    e.target.matches("input,textarea,select,[contenteditable=true]")
  )
    return;
  if (kbArea() && kbKeys(e)) return;
  if (storyMap.isActive() && storyMap.keys(e)) return;
  if (pos.p === "map" && e.key === "Escape" && !$("#inspect").hidden)
    return closeInspect();
  if ($("#plane") && ["-", "+", "=", "f"].includes(e.key))
    return atlasAction(
      e.key === "-" ? "minus" : e.key === "f" ? "fit" : "plus",
    );
  if (e.key === "Escape")
    document.body.classList.contains("wide") ? act("wide") : act("back");
  if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
    e.preventDefault();
    search("search");
  }
}
let storyMap;
async function init(map) {
  storyMap = map;
  D = await (await fetch("/data")).json();
  L = D.library;
  P = D.product;
  if (!D.runtime.demo) {
    paths.length = 0;
    rl.list = [];
    rl.diagrams = [];
  }
  R = D.rounds;
  try {
    notes = JSON.parse(labStorage.getItem("horizontes-" + D.runtime.id + "-notes")) || [];
  } catch {}
  setup();
  await liveStart();
  await kbStart();
  document.onclick = handleLabClick;
  document.onkeydown = handleLabKey;
  window.addEventListener("keydown", keys9, true);
  window.addEventListener("hashchange", routeFromHash);
  if (wbRoute() || interfaceVersionsRoute() || kbRoute() || flowRoute() || nativePlanRoute() || storyMap.route()) return;
  const hash = location.hash.slice(1);
  if (hash === "mapa" || hash === "panorama") {
    viewMode = "map";
    pos.p = "map";
    M.overview = hash === "panorama";
  }
  if (["design", "biblioteca"].includes(hash)) pos.p = hash;
  if (hash === "mesa") pos.p = "board";
  if (["colunas", "rede"].includes(hash)) {
    viewMode = "stories";
    pos.p = "map";
  }
  if (viewNames[hash]) {
    viewMode = hash;
    pos.p = "map";
  }
  if (hash === "acervo") pos.p = "library";
  if (hash === "arquitetura") pos.p = "build";
  if (hash === "pesquisa") Object.assign(pos, { p: "chapter", ch: 2 });
  render();
}
function routeFromHash() {
  rClose(false);
  if (wbRoute() || interfaceVersionsRoute() || kbRoute() || flowRoute() || nativePlanRoute() || storyMap.route()) return;
  const hash = location.hash.slice(1);
  if (viewNames[hash]) {
    viewMode = hash;
    return act("map");
  }
  if (["colunas", "rede"].includes(hash)) {
    viewMode = "stories";
    return act("map");
  }
  if (["panorama", "mapa"].includes(hash)) viewMode = "map";
  if (hash === "panorama") {
    act("map");
    return atlasAction("overview");
  }
  if (hash === "mapa") M.overview = false;
  act(
    {
      design: "design",
      biblioteca: "biblioteca",
      mapa: "map",
      mesa: "board",
      acervo: "library",
      arquitetura: "build",
      pesquisa: "chapter:2",
    }[hash] || "home",
  );
}
