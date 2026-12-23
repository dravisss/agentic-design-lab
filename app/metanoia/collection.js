const acTypes = [
  "screens",
  "surfaces",
  "components",
  "tokens",
  "studies",
  "rounds",
  "research",
  "refs",
  "design",
  "experiments",
  "choices",
  "audit",
  "areas",
  "models",
  "history",
];
const acLabels = {
  type: "Tipo",
  area: "Área de trabalho",
  family: "Família",
  evidence: "Evidência",
  route: "Tela de origem",
  journey: "Jornada",
  status: "Situação",
  media: "Material disponível",
};
const acNone = "Sem vínculo",
  acUnique = (a) => [...new Set(a.filter(Boolean))];
const acInitial = () => ({
  q: "",
  filters: {},
  view: "grade",
  group: "",
  sort: "original",
});
let acState = acInitial(),
  acRecords,
  acLimit = 48,
  acSaved = [],
  acExpanded = new Set(["type", "area"]),
  acFav = [];
acState.filters.type = ["Telas"];
try {
  [acSaved, acFav] = JSON.parse(
    labStorage.getItem(`${labEdition.legacyId}.acervo.3`) || "[[],[]]",
  );
} catch {}
function acIndex() {
  return acTypes.flatMap((type) =>
    (lists[type] || []).map((item) => {
      const { x, t, d, id } = item;
      const round = ["choices", "rounds"].includes(type);
      const screens = L.screens.filter((s) =>
        type === "screens"
          ? s.id === x.id
          : type === "models"
            ? routes[paths[x[0]][5][x[1]][0]] === s.route
            : type === "areas"
              ? x.screens?.includes(s.id)
              : type === "components"
                ? s.components.includes(x.id)
                : s.id === x.screen,
      );
      const areas = acUnique([
        type === "areas" ? x.title : section(x.section)?.title,
        ...(type === "studies"
          ? P.sections
              .filter((y) => y.studies?.includes(x.id))
              .map((y) => y.title)
          : []),
        ...screens.flatMap((s) => secFor(s).map((a) => a.title)),
      ]);
      const journeys = acUnique(
        screens.flatMap((s) => stepsFor(s).map(([j]) => paths[j][0])),
      );
      const pic = round ? thumb(x) : item.pic;
      const sample = type === "components" && L.specimens[x.id];
      const family =
        {
          overlays: "Sobreposições",
          ui: "Controles",
          color: "Cor",
          spacing: "Espaçamento",
          border: "Borda",
          other: "Outros",
        }[x.group] ||
        x.group ||
        (["design", "history"].includes(type) ? item.group : "");
      const fields = {
        type: [sections[type]],
        area: areas,
        family: [family],
        evidence: [x.evidence === "static" ? "Análise estática" : x.evidence],
        route: screens.map((s) => s.route),
        journey: type === "models" ? [paths[x[0]][0]] : journeys,
        status: round
          ? [selected(x) ? "Escolhida" : archive(x) ? "Arquivada" : "Em estudo"]
          : [],
        media: [
          pic ? "Com imagem" : "Sem imagem",
          sample ? "Exemplo interativo" : "",
          round ? "Estudo" : "",
          type === "tokens" ? "Valor declarado" : "",
        ],
      };
      for (const k in fields) {
        fields[k] = acUnique(fields[k]);
        if (!fields[k].length) fields[k] = [acNone];
      }
      const query = norm(
        [t, d, x.path, x.id, x.source, ...Object.values(fields).flat()].join(
          " ",
        ),
      );
      return { item, pic, sample, fields, query, family };
    }),
  );
}
function acResults() {
  const { q, filters, sort, group, view, fav } = acState;
  const terms = norm(q).trim().split(/\s+/);
  const routesInScope = new Set(daContext().screens.map((s) => s.route));
  const base = acRecords.filter(
    (r) =>
      (!scopeActive() ||
        r.fields.route.some(
          (route) => routesInScope.has(route) || route === acNone,
        )) &&
      (!fav || acFav.includes(r.item.id)) &&
      terms.every((term) => r.query.includes(term)),
  );
  const match = (r, skip) =>
    Object.keys(filters).every(
      (k) =>
        skip === k ||
        !filters[k].length ||
        filters[k].some((x) => r.fields[k].includes(x)),
    );
  const hits = base.filter((r) => match(r));
  if (sort === "title")
    hits.sort((a, b) => a.item.t.localeCompare(b.item.t, "pt-BR"));
  if (sort === "visual") hits.sort((a, b) => !!b.pic - !!a.pic);
  const facets = Object.entries(acLabels)
    .map(([k, name]) => {
      const counts = new Map();
      for (const r of base)
        if (match(r, k))
          for (const label of r.fields[k])
            counts.set(label, 1 + (counts.get(label) || 0));
      const chosen = filters[k] || [];
      const options = acUnique([...counts.keys(), ...chosen]);
      if (
        !chosen.length &&
        (!options.length || (options.length === 1 && options[0] === acNone))
      )
        return "";
      if (k !== "type") options.sort((a, b) => a.localeCompare(b, "pt-BR"));
      return (
        '<details data-facet="' +
        k +
        '" ' +
        (acExpanded.has(k) ? "open" : "") +
        "><summary>" +
        name +
        (chosen.length ? " · " + chosen.length : "") +
        "</summary><div>" +
        options
          .map((x) =>
            b(
              "ac:filter:" + k + ":" + encodeURIComponent(x),
              "<i>" +
                (chosen.includes(x) ? ic("Check") : "") +
                "</i><span>" +
                esc(x) +
                "</span><small>" +
                (counts.get(x) || 0) +
                "</small>",
              chosen.includes(x) ? "picked" : "",
            ),
          )
          .join("") +
        "</div></details>"
      );
    })
    .join("");
  const chips = Object.entries(filters)
    .flatMap(([k, v]) =>
      v.map((x) =>
        b(
          "ac:filter:" + k + ":" + encodeURIComponent(x),
          esc(x) + ic("X"),
          "acchip",
          acLabels[k] + " · remover " + x,
        ),
      ),
    )
    .join("");
  const focus = filters.type?.length === 1 ? filters.type[0] : "";
  const quick =
    {
      Componentes: [
        ["media", "Exemplo interativo"],
        ["family", "Controles"],
        ["family", "Sobreposições"],
      ],
      Superfícies: [
        ["route", acNone],
        ["family", "Modais"],
        ["family", "Abas e painéis"],
        ["family", "Estados e transições"],
      ],
      Tokens: [
        ["family", "Cor"],
        ["family", "Espaçamento"],
        ["family", "Borda"],
      ],
      Rodadas: [
        ["status", "Escolhida"],
        ["status", "Arquivada"],
        ["status", "Em estudo"],
      ],
      "Estudos visuais": [
        ["family", "Relatórios"],
        ["family", "Brandbooks"],
        ["family", "Mapa de narrativas"],
      ],
    }[focus] || [];
  const shortcuts = quick.length
    ? '<div class="acQuick">' +
      quick
        .map(([k, v]) =>
          b(
            "ac:filter:" + k + ":" + encodeURIComponent(v),
            esc(v === acNone ? "Sem tela vinculada" : v),
            filters[k]?.includes(v) ? "picked" : "",
          ),
        )
        .join("") +
      "</div>"
    : "";
  const groups = new Map();
  for (const r of hits.slice(0, acLimit))
    for (const key of group ? r.fields[group] : [""]) {
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    }
  const results = [...groups]
    .map(
      ([name, rows]) =>
        (name
          ? "<h3>" + esc(name) + " <small>" + rows.length + "</small></h3>"
          : "") +
        '<div class="acCards ' +
        view +
        '">' +
        rows.map(acCard).join("") +
        "</div>",
    )
    .join("");
  return (
    '<aside><div class="acLine"><strong>Filtros</strong>' +
    b("ac:clear", "Limpar") +
    "</div>" +
    b(
      "ac:fav",
      ic("Bookmark") + "Marcados · " + acFav.length,
      fav ? "picked" : "",
    ) +
    facets +
    '</aside><section><div class="acLine"><div class="acChips">' +
    chips +
    "<strong>" +
    hits.length +
    " " +
    (hits.length === 1 ? "registro" : "registros") +
    '</strong></div><div class="acModes">' +
    acSelect("group", "Agrupar por", { "": "Sem grupos", ...acLabels }) +
    acSelect("sort", "Ordenar por", {
      original: "Inventário",
      title: "A → Z",
      visual: "Imagens primeiro",
    }) +
    [
      ["grade", "LayoutGrid", "Grade"],
      ["lista", "List", "Lista"],
      ["tabela", "Columns2", "Tabela"],
    ]
      .map(([v, i, t]) =>
        b("ac:view:" + v, ic(i), view === v ? "picked" : "", t),
      )
      .join("") +
    "</div></div>" +
    shortcuts +
    (group
      ? "<small>Um registro pode aparecer em vários grupos. Contagens por grupo consideram os itens carregados.</small>"
      : "") +
    (results ||
      '<div class="acVoid">' +
        h("Nenhum registro neste recorte") +
        text("Retire um filtro ou procure outra palavra.") +
        b("ac:clear", "Ver todo o acervo") +
        "</div>") +
    (hits.length > acLimit
      ? b(
          "ac:more",
          "Ver mais · " + (hits.length - acLimit) + " restantes",
          "acMore",
        )
      : "") +
    "</section>"
  );
}
function acSelect(k, t, options) {
  return (
    '<select aria-label="' +
    t +
    '" onchange="act(\'ac:' +
    k +
    ":'+this.value)\">" +
    Object.entries(options)
      .map(
        ([v, l]) =>
          '<option value="' +
          v +
          '" ' +
          (acState[k] === v ? "selected" : "") +
          ">" +
          l +
          "</option>",
      )
      .join("") +
    "</select>"
  );
}
function acCard(r) {
  const {
    item: { id, t, d, type, x },
    fields: f,
    pic,
    sample,
    family,
  } = r;
  let art =
    pic ||
    ic(icon[type] || "FileText") +
      "<span>" +
      esc(
        sample
          ? "Exemplo interativo"
          : type === "screens" || type === "surfaces"
            ? "Sem captura"
            : family || sections[type],
      ) +
      "</span>";
  if (type === "tokens") {
    const c = /^\d+,\s*\d+,\s*\d+$/.test(x.value)
      ? "rgb(" + x.value + ")"
      : x.value;
    art =
      !c.startsWith("var(") &&
      c !== "unset" &&
      (CSS.supports("color", c) || c.startsWith("linear-gradient(")) &&
      /^[#a-z\d,(). %+-]+$/i.test(c)
        ? '<i style="background:' + esc(c) + '"></i>'
        : "<code>" + esc(x.value) + "</code>";
  }
  const sub =
    type === "screens"
      ? x.route + " · " + screenRounds(x).length + " rodadas"
      : type === "components"
        ? f.route.filter((a) => a !== acNone).length +
          " telas · " +
          x.tokens.length +
          " tokens"
        : d;
  const label =
    sections[type] +
    (family
      ? " · " + family
      : f.status[0] !== acNone
        ? " · " + f.status[0]
        : "");
  const extra =
    f.area[0] === acNone
      ? f.route[0] === acNone
        ? f.media.filter((m) => m !== "Sem imagem").join(" · ") || f.evidence[0]
        : f.route.join(" · ")
      : f.area.join(" · ");
  return (
    '<div class="acRecord ' +
    type +
    '">' +
    b(
      "item:" + id,
      '<span class="acArt">' +
        art +
        '</span><span class="acTitle"><small>' +
        esc(label) +
        "</small><strong>" +
        esc(t) +
        '</strong></span><span class="acInfo">' +
        esc(sub) +
        '</span><span class="acMeta">' +
        esc(extra) +
        "</span>",
      "acOpen",
    ) +
    '<div class="acButtons">' +
    (sample ? b("ac:sample:" + x.id, "Testar", "acTest") : "") +
    b(
      "ac:mark:" + id,
      ic("Bookmark"),
      acFav.includes(id) ? "picked" : "",
      acFav.includes(id) ? "Desmarcar" : "Marcar",
    ) +
    b("pinboard:" + id, ic("Pin"), "", "Adicionar à Mesa") +
    "</div></div>"
  );
}
function acRefresh() {
  document
    .querySelectorAll("#acBody details")
    .forEach((el) => acExpanded[el.open ? "add" : "delete"](el.dataset.facet));
  $("#acBody").innerHTML = acResults();
}
function collectionPage() {
  acRecords ??= acIndex();
  return (
    '<div class="acShelf"><div class="acTop"><h1>Acervo</h1><label>' +
    ic("Search") +
    '<input type="search" aria-label="Buscar no acervo" placeholder="Buscar nome, rota, área ou arquivo…" value="' +
    esc(acState.q) +
    '" oninput="acState.q=this.value;acLimit=48;acRefresh()"></label>' +
    b("ac:saved", ic("LibraryBig") + "Coleções · " + acSaved.length) +
    b("ac:save", ic("Plus") + "Salvar recorte", "acPrimary") +
    '</div><div id="acBody">' +
    acResults() +
    "</div></div>"
  );
}
function collectionAction(str) {
  const [, a, k, v] = str.split(":");
  const write = () =>
    labStorage.setItem(`${labEdition.legacyId}.acervo.3`, JSON.stringify([acSaved, acFav]));
  if (a === "save")
    return show(
      "Salvar recorte",
      text(
        "A coleção acompanha os filtros e a visualização atual neste navegador.",
      ) +
        '<input id="acName" maxlength="70" placeholder="Nome da coleção">' +
        b("ac:store", "Salvar", "acPrimary"),
    );
  if (a === "store") {
    const name = $("#acName").value.trim();
    if (!name) return collectionAction("ac:save");
    acSaved.push({ name, state: structuredClone(acState) });
    write();
    return render();
  }
  if (a === "saved")
    return show(
      "Coleções locais",
      acSaved
        .map(
          ({ name, state }, i) =>
            '<div class="acLine">' +
            row(
              "ac:load:" + i,
              name,
              [
                state.q,
                ...Object.values(state.filters).flat(),
                state.fav ? "Marcados" : "",
                state.view,
              ]
                .filter(Boolean)
                .join(" · "),
            ) +
            b("ac:remove:" + i, ic("X"), "", "Excluir coleção") +
            "</div>",
        )
        .join("") ||
        text("Use “Salvar recorte” para rever uma seleção de filtros."),
    );
  if (a === "remove") {
    acSaved.splice(+k, 1);
    write();
    render();
    return collectionAction("ac:saved");
  }
  if (a === "load") {
    acState = structuredClone(acSaved[k].state);
    acLimit = 48;
    return render();
  }
  if (a === "sample")
    return show(
      items["components/" + k].t,
      '<iframe class="spec" sandbox="allow-scripts" src="/spec/' +
        L.specimens[k] +
        '"></iframe>' +
        link("item:components/" + k, "Abrir ficha"),
    );
  if (a === "clear") {
    acState = acInitial();
    acLimit = 48;
    return render();
  }
  if (a === "filter") {
    const x = decodeURIComponent(v),
      arr = (acState.filters[k] ??= []);
    if (arr.includes(x)) arr.splice(arr.indexOf(x), 1);
    else arr.push(x);
  }
  if (a === "mark") {
    if (acFav.includes(k)) acFav.splice(acFav.indexOf(k), 1);
    else acFav.push(k);
    write();
  }
  if (a === "fav") acState.fav = !acState.fav;
  if (["group", "sort", "view"].includes(a)) acState[a] = k;
  if (a === "more") acLimit += 48;
  else if (a !== "mark") acLimit = 48;
  acRefresh();
}
