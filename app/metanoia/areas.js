const daState = {
  tab: "marca",
  book: "paper",
  q: "",
  filter: "",
  reader: null,
  extra: [],
  probes: {},
  page: 1,
};
try {
  daState.extra = JSON.parse(labStorage.getItem(`${labEdition.legacyId}-library-4`) || "[]");
} catch {}
const daDisc = [
  ["marca", "Gráfico", "Palette"],
  ["product", "Produto", "Compass"],
  ["journeys", "Experiência", "Route"],
  ["interfaces", "Interfaces", "PanelsTopLeft"],
  ["arch", "Arquitetura", "GitBranch"],
  ["system", "Design System", "Layers"],
  ["library", "Acervo", "LibraryBig"],
];
const daTypes = [
  ["paper", "Investigações", "NotebookPen"],
  ["doc", "Documentos", "FileText"],
  ["ref", "Fontes do projeto", "Bookmark"],
  ["url", "Links externos", "Link2"],
  ["repo", "Bibliotecas", "LibraryBig"],
  ["note", "Notas", "PenTool"],
];
const daDocuments = [
  [
    "Mapa de arquitetura",
    `Fluxo de dados, serviços e pontos de entrada do ${labEdition.legacyName}.`,
    "architecture-map.md",
  ],
  [
    "Inventário de UI e UX",
    "Rotas, fluxos e capturas da aplicação.",
    "inventario-ui-ux/inventario.md",
  ],
  [
    "Índice de cobertura",
    "Evidências disponíveis e condições de reprodução.",
    "inventario-ui-ux/indice-de-cobertura.md",
  ],
  [
    "Laboratório de relatórios",
    "Histórico dos estudos de leitura e composição.",
    "lab-relatorios/README.md",
  ],
];
function daContext() {
  const stories = scopedStories(),
    ids = new Set(stories.map((s) => s.screen)),
    screens = L.screens.filter((s) => ids.has(s.id)),
    areas = new Set(screens.flatMap((s) => secFor(s).map((a) => a.id)));
  return { stories, screens, areas, ids };
}
function daHeading(t, a = "", label = "Ver todos") {
  return '<div class="daRow">' + h(t) + (a ? link(a, label) : "") + "</div>";
}
function daPalette() {
  const colors = L.tokens
    .filter((t) => t.group === "color" && /^#[0-9a-f]{6}$/i.test(t.value))
    .filter((v, i, a) => a.findIndex((t) => t.value === v.value) === i)
    .slice(0, 8);
  return (
    '<div class="daPalette">' +
    colors
      .map((t) =>
        b(
          "item:tokens/" + t.id,
          '<i style="background:' + t.value + '"></i>' + esc(t.value),
          "",
          t.title,
        ),
      )
      .join("") +
    "</div>"
  );
}
function daCards(rs) {
  return (
    '<div class="daCards">' +
    rs
      .map(
        (r) =>
          "<div>" +
          b(
            "open:" + r.id,
            thumb(r) +
              tag(
                selected(r)
                  ? "Escolhida"
                  : (r.summary || "Estudo").split(" · ")[0],
              ) +
              "<strong>" +
              esc(r.title) +
              "</strong>",
          ) +
          b("pinboard:rounds/" + r.id, ic("Pin"), "daPin", "Levar à Mesa") +
          "</div>",
      )
      .join("") +
    "</div>"
  );
}
function daRounds(rs) {
  if (!rs.length) return text("Sem estudos associados a este recorte.");
  return (
    daCards(rs.slice(0, 6)) +
    (rs.length > 6
      ? group("Outros " + (rs.length - 6) + " estudos", daCards(rs.slice(6)))
      : "")
  );
}
function daScope() {
  return scopeActive()
    ? '<div class="daHint">' +
        ic("Filter") +
        text(
          "Associações inferidas pelas telas e áreas das stories. Marca, Design System e fontes gerais continuam disponíveis.",
        ) +
        "</div>"
    : "";
}
function daDesign() {
  const { tab } = daState,
    { stories, screens, ids, areas } = daContext(),
    rs = R.filter(
      (r) => ids.has(r.screen) || (!r.screen && areas.has(r.section)),
    ),
    samples = L.components.filter((x) => L.specimens[x.id]),
    components = L.components.filter((c) =>
      screens.some((s) => s.components.includes(c.id)),
    );
  const screensList = scopeActive() ? screens : L.screens;
  const choice =
    lookup(D.choices["marca::Brandbooks"]) ||
    R.find((r) => r.study?.startsWith("livro-"));
  const body = {
    marca: () =>
      '<div class="daBrand"><div>' +
      tag("Brandbook · escolha registrada") +
      h(choice.title) +
      text(`Identidade do ${labEdition.legacyName}, aplicações da marca e linguagem visual.`) +
      b("open:" + choice.id, "Abrir brandbook" + ic("ArrowUpRight"), "solid") +
      "</div>" +
      b("open:" + choice.id, thumb(choice), "daCover", "Abrir brandbook") +
      "</div>" +
      daHeading("Paleta do produto", "area:catalog:tokens", "Tokens") +
      daPalette() +
      daHeading("Explorações de marca") +
      daRounds(R.filter((r) => r.study?.startsWith("livro-") && r !== choice)) +
      daHeading("Páginas de apresentação") +
      daRounds(R.filter((r) => r.study?.startsWith("site-"))) +
      link("item:research/14", "Ler investigação da identidade visual"),
    system: () =>
      daHeading(
        "Fundamentos",
        "area:catalog:tokens",
        L.tokens.length + " tokens",
      ) +
      daPalette() +
      daHeading(
        "Componentes em uso",
        "area:catalog:components",
        L.components.length + " componentes",
      ) +
      '<div class="daSamples">' +
      samples
        .map((x) =>
          b(
            "item:components/" + x.id,
            ic("Layers") + esc(x.title) + ic("ArrowUpRight"),
          ),
        )
        .join("") +
      "</div>" +
      daHeading("Padrões e diretrizes") +
      lists.design.map((d) => row("item:" + d.id, d.t, d.d)).join("") +
      daHeading("Explorações da biblioteca") +
      daRounds(
        R.filter(
          (r) => r.section === "componentes" || r.id.endsWith("componentes"),
        ),
      ),
    product: () =>
      daHeading("Capacidades", "chapter:4", "Domínio e regras") +
      text("Uma capacidade pode atender mais de uma story.") +
      screens
        .map((s) => {
          const groupStories = stories.filter((x) => x.screen === s.id);
          return group(
            (capNames[routes.indexOf(s.route)] || title(s)) +
              " · " +
              groupStories.length,
            groupStories
              .map((st) =>
                row("rel:story:" + st.id, st.title, paths[st.j][5][st.s][1]),
              )
              .join("") + link("item:screens/" + s.id, "Abrir interface"),
          );
        })
        .join("") +
      daHeading("Estudos de produto") +
      daRounds(rs.filter((r) => !archive(r))),
    journeys: () =>
      liveEmbed() +
      daHeading("Percursos", "map", "Story Map") +
      paths
        .map((p, j) => {
          const ss = stories.filter((st) => st.j === j);
          return !ss.length
            ? ""
            : group(
                p[0] +
                  " · " +
                  ss.length +
                  (ss.length === 1 ? " story" : " stories"),
                text(p[1]) +
                  p[5]
                    .map((u, s) =>
                      ss.some((st) => st.s === s)
                        ? row("step:" + j + ":" + s, u[1], u[3], "Route")
                        : "",
                    )
                    .join(""),
              );
        })
        .join("") +
      daHeading(
        "Pesquisa da experiência",
        "chapter:1",
        "Atores e necessidades",
      ) +
      lists.research
        .filter((v) => areas.has(v.x.section))
        .map((v) => row("item:" + v.id, v.t, v.d))
        .join(""),
    interfaces: () =>
      daHeading(
        "Telas · " + screensList.length,
        "area:catalog:screens",
        "Acervo",
      ) +
      '<div class="daCards">' +
      screensList
        .map(
          (s) =>
            "<div>" +
            b(
              "item:screens/" + s.id,
              img(screenPhoto(s)) +
                tag(
                  screenRounds(s).length +
                    (screenRounds(s).length === 1 ? " rodada" : " rodadas"),
                ) +
                "<strong>" +
                esc(title(s)) +
                "</strong>",
            ) +
            "</div>",
        )
        .join("") +
      "</div>" +
      daHeading("Componentes associados · " + components.length) +
      components
        .map((c) => row("item:components/" + c.id, c.title, c.path))
        .join(""),
    arch: () =>
      '<div class="daArch">' +
      tag("Archify") +
      h("Desenhar arquitetura") +
      text("Crie uma proposta, compare versões e registre uma decisão.") +
      b("build", "Abrir editor " + ic("GitBranch"), "solid") +
      "</div>" +
      daHeading("Dependências propostas") +
      distinct(stories.map((st) => st.tech || paths[st.j][5][st.s][7]))
        .map((tech) => {
          const deps = stories.filter(
            (st) => (st.tech || paths[st.j][5][st.s][7]) === tech,
          );
          return group(
            tech + " · " + deps.length,
            deps
              .map((st) =>
                row(
                  "rel:story:" + st.id,
                  st.title,
                  paths[st.j][5][st.s][1],
                  "GitBranch",
                ),
              )
              .join(""),
          );
        })
        .join("") +
      group("Diagramas de referência", diagramList()) +
      daHeading("Explorações de navegação") +
      daRounds(R.filter((r) => r.section === "arquitetura")),
  };
  const label = daDisc.find((a) => a[0] === tab)[1];
  return (
    tag(tab === "system" ? "Fundamentos transversais" : "Design · " + label) +
    daScope() +
    (scopeActive() && !stories.length && !["marca", "system"].includes(tab)
      ? row(
          "rel:menu",
          "Nenhuma story neste recorte",
          "Ajustar a release ou o estado registrado",
          "Filter",
        )
      : "") +
    body[tab]()
  );
}
function daEntries() {
  const { areas } = daContext();
  return [
    ...lists.research
      .filter((v) => !scopeActive() || areas.has(v.x.section))
      .map((v) => ({
        id: v.id,
        type: "paper",
        t: v.t,
        d: v.d,
        group: v.group || "Projeto",
        v,
      })),
    ...daDocuments.map(([t, d, path], i) => ({
      id: "doc" + i,
      type: "doc",
      t,
      d,
      path,
      i,
    })),
    ...lists.refs.map((v) => ({ id: v.id, type: "ref", t: v.t, d: v.d })),
    ...daState.extra,
  ];
}
function daMatches() {
  const a = daState;
  return daEntries().filter(
    (v) =>
      v.type === a.book &&
      (!a.filter || a.filter === v.group) &&
      norm([v.t, v.d, v.path, v.group, v.v?.x.finding].join(" ")).includes(
        norm(a.q),
      ),
  );
}
function daRows() {
  const entries = daMatches();
  return (
    entries
      .map((e) =>
        row(
          "area:read:" + e.id,
          e.t,
          [e.group, e.v ? "v" + e.v.x.version : "", e.d]
            .filter(Boolean)
            .join(" · "),
          e.v ? "NotebookPen" : "ChevronRight",
        ),
      )
      .join("") ||
    '<div class="daEmpty">' +
      h("Nenhum registro neste recorte") +
      text("Revise os filtros ou acrescente uma referência à biblioteca.") +
      b("area:add", ic("Plus") + "Adicionar à biblioteca") +
      "</div>"
  );
}
function daInline(line) {
  return esc(line)
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, path) => {
      const doc = daDocuments.findIndex((x) => x[2].endsWith(path));
      return doc >= 0
        ? b("area:read:doc" + doc, t, "link")
        : '<span title="' + path + '">' + t + "</span>";
    });
}
function daMarkdown(str) {
  const out = [];
  let block = false,
    table = false;
  for (const line of str.split("\n")) {
    if (line.startsWith("```")) {
      out.push(block ? "</pre>" : "<pre>");
      block = !block;
      continue;
    }
    if (block) {
      out.push(esc(line) + "\n");
      continue;
    }
    if (line.startsWith("|")) {
      if (/^\|[\s|:-]+$/.test(line)) continue;
      const cell = table ? "td" : "th";
      if (!table) {
        out.push('<div class="daTable"><table>');
        table = true;
      }
      out.push(
        "<tr>" +
          line
            .replace(/^\||\|$/g, "")
            .split("|")
            .map(
              (c) => "<" + cell + ">" + daInline(c.trim()) + "</" + cell + ">",
            )
            .join("") +
          "</tr>",
      );
      continue;
    }
    if (table) {
      out.push("</table></div>");
      table = false;
    }
    if (/^# /.test(line)) continue;
    if (/^#+ /.test(line))
      out.push("<h3>" + daInline(line.replace(/^#+ /, "")) + "</h3>");
    else if (line.trim())
      out.push(
        "<p>" + daInline(line.replace(/^> /, "").replace(/^- /, "• ")) + "</p>",
      );
  }
  if (table) out.push("</table></div>");
  return out.join("");
}
function daRead(e) {
  const hits = daMatches(),
    i = hits.findIndex((x) => x.id === e.id);
  let content = text(e.d);
  if (e.type === "doc") {
    content +=
      '<div id="daDoc">' +
      (daState.probes[e.id] || "Abrindo documento…") +
      "</div>";
    if (!daState.probes[e.id])
      fetch("/doc/" + e.i)
        .then((r) => {
          if (!r.ok) throw Error();
          return r.text();
        })
        .then(daMarkdown)
        .catch(() => text("Arquivo indisponível no inventário local."))
        .then((html) => {
          daState.probes[e.id] = html;
          if (daState.reader === e.id && $("#daDoc"))
            $("#daDoc").innerHTML = html;
        });
  }
  if (e.type === "paper") {
    const v = e.v.x;
    if (live?.links.some((x) => x.type === "research" && x.id === v.id))
      content += liveEmbed();
    content +=
      prose("Achados", v.finding) +
      prose("Em aberto", v.open) +
      prose("Próximo passo", v.next) +
      prose("Limites", v.limits) +
      daCards(v.options.map(optionRound).filter(Boolean)) +
      link("item:" + e.id, "Abrir ficha e fontes") +
      b("pinboard:" + e.id, ic("Pin") + "Mesa");
  } else if (e.type === "ref") {
    const doc = daDocuments.findIndex((x) => e.d.endsWith(x[2]));
    content +=
      doc >= 0
        ? link("area:read:doc" + doc, "Ler documento")
        : text("Caminho registrado no inventário local do projeto.") +
          link("item:" + e.id, "Ver ficha da fonte");
  } else if (e.href && /^https?:\/\//i.test(e.href))
    content +=
      '<a target="_blank" rel="noopener noreferrer" href="' +
      esc(e.href) +
      '">' +
      esc(e.href) +
      " ↗</a>";
  return (
    '<div class="daReader">' +
    b("area:index", ic("ArrowLeft") + "Índice") +
    tag(e.group || daTypes.find((t) => t[0] === e.type)[1]) +
    h(e.t) +
    content +
    '<div class="daRow">' +
    (i > 0
      ? b("area:read:" + hits[i - 1].id, ic("ArrowLeft") + "Anterior")
      : "") +
    (i >= 0 && i + 1 < hits.length
      ? b("area:read:" + hits[i + 1].id, "Próximo" + ic("ArrowRight"))
      : "") +
    "</div></div>"
  );
}
function daLibrary() {
  const a = daState,
    entries = daEntries(),
    e = entries.find((v) => v.id === a.reader);
  if (e) return daRead(e);
  const groups = distinct(
    entries.filter((v) => v.type === a.book && v.group).map((v) => v.group),
  );
  return (
    tag(`Biblioteca · ${labEdition.legacyName}`) +
    daHeading(
      daTypes.find((t) => t[0] === a.book)[1],
      "area:add",
      "Adicionar",
    ) +
    daScope() +
    '<div class="daSearch"><input type="search" aria-label="Buscar na seção" placeholder="Buscar nesta seção…" value="' +
    esc(a.q) +
    '" oninput="daState.q=this.value;document.querySelector(\'#daRows\').innerHTML=daRows()">' +
    (groups.length
      ? '<select aria-label="Filtrar por área" onchange="daState.filter=this.value;render()"><option value="">Todas as áreas</option>' +
        groups
          .map(
            (g) =>
              "<option " +
              (a.filter === g ? "selected" : "") +
              ">" +
              esc(g) +
              "</option>",
          )
          .join("") +
        "</select>"
      : "") +
    '</div><div id="daRows">' +
    daRows() +
    "</div>"
  );
}
function areasPage(which) {
  const design = which === "design",
    entries = design ? [] : daEntries();
  return (
    '<section class="da"><aside><h1>' +
    (design ? "Design" : "Biblioteca") +
    "</h1>" +
    (design ? daDisc : daTypes)
      .map(
        ([id, label, g], i) =>
          (design && i === 5 ? "<hr>" : "") +
          b(
            "area:" + (design ? "tab" : "book") + ":" + id,
            ic(g) +
              esc(label) +
              (design
                ? ""
                : "<small>" +
                  entries.filter((e) => e.type === id).length +
                  "</small>"),
            id === (design ? daState.tab : daState.book) ? "daSelected" : "",
          ),
      )
      .join("") +
    '</aside><div class="daMain">' +
    (design ? daDesign() : daLibrary()) +
    "</div></section>"
  );
}
function areasAction(str) {
  const [, action, key] = str.split(":"),
    a = daState;
  if (action === "catalog") {
    acState = acInitial();
    acState.filters.type = [sections[key]];
    acLimit = 48;
    return act("library");
  }
  if (action === "tab") {
    if (key === "library") return act("library");
    a.tab = key;
  }
  if (action === "book") {
    a.book = key;
    a.reader = null;
    a.q = a.filter = "";
  }
  if (action === "read") a.reader = key;
  if (action === "index") a.reader = null;
  if (action === "add") {
    show(
      "Adicionar à biblioteca",
      '<form id="daAdd"><select name="type">' +
        daTypes
          .slice(3)
          .map(
            ([id, label]) =>
              '<option value="' +
              id +
              '" ' +
              (a.book === id ? "selected" : "") +
              ">" +
              label +
              "</option>",
          )
          .join("") +
        '</select><input name="title" placeholder="Título" required maxlength="150"><input type="url" name="url" pattern="https?://.+" placeholder="https://…"><textarea name="note" placeholder="O que vale guardar desta fonte?" maxlength="10000"></textarea>' +
        text("Salvo neste navegador.") +
        '<button class="solid">Guardar</button></form>',
    );
    const f = $("#daAdd");
    const adjust = () => {
      f.url.required = f.type.value !== "note";
      f.url.hidden = !f.url.required;
      f.note.required = !f.url.required;
    };
    f.type.onchange = adjust;
    adjust();
    f.onsubmit = (ev) => {
      ev.preventDefault();
      const type = f.type.value,
        v = {
          id: "local" + Date.now(),
          t: f.title.value.trim(),
          type,
          d: f.note.value.trim(),
          href: type === "note" ? "" : f.url.value,
        };
      if (!v.t) return;
      a.extra.unshift(v);
      labStorage.setItem(`${labEdition.legacyId}-library-4`, JSON.stringify(a.extra));
      a.book = type;
      a.reader = v.id;
      a.q = a.filter = "";
      $("dialog").close();
      render();
      scrollTo(0, 0);
    };
    return;
  }
  render();
  scrollTo(0, 0);
}
