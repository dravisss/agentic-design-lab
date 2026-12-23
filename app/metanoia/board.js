let benches,
  benchIndex = 0,
  wbHistory = [];
let wbActiveScope = "";
function bench() {
  const key = [rlScope.id, rlScope.sum, rlScope.stage].join("-");
  if (key !== wbActiveScope) {
    wbActiveScope = key;
    benches = null;
    benchIndex = 0;
  }
  if (!benches) {
    const screen = sid(6), sc = screen && "screens/" + screen.id;
    benches = [
      {
        name: "Agrupamentos",
        q: "Uma narrativa pode pertencer a vários grupos?",
        keys: [
          "research/2",
          sc,
          "rounds/mapa-polimento",
          "models/0-2",
          "arch/architecture",
        ],
      },
      {
        name: "Rede",
        q: "Como seguir uma conexão sem perder a seleção?",
        keys: ["research/4", "rounds/rede-campo", "research/5", sc],
      },
      {
        name: "Rastreabilidade",
        q: "Como levar uma fala até o relatório?",
        keys: ["research/0", "models/0-1", "models/0-3", "arch/dataflow"],
      },
    ];
    if (!sc || !D.runtime.demo) benches = [{ name: "Mesa", q: "", keys: [] }];
    if (scopeActive()) {
      const ts = scopedStories(),
        t = ts.find((t) => t.j === M.focus) || ts[0];
      benches = [
        {
          name: rlModeLabel(),
          q: rlCurrent()?.description || "O que já está documentado?",
          keys: t
            ? distinct([
                "stories/" + t.id,
                "screens/" + t.screen,
                ...ts.map((x) => "stories/" + x.id),
                ...ts.map((x) => "screens/" + x.screen),
                ...findNotes(L.screens.find((s) => s.id === t.screen)).map(
                  (v) => v.id,
                ),
              ])
            : [],
        },
      ];
    }
    try {
      const saved = JSON.parse(
        labStorage.getItem("iv-mesas-" + wbActiveScope),
      );
      if (saved) {
        benches = saved.benches;
        benchIndex = saved.benchIndex;
      }
    } catch {}
  }
  return benches[benchIndex];
}
function wbSlug(name) {
  return norm(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function wbURL() {
  const w = bench();
  if (!w) return "#mesa";
  const defaults = ["agrupamentos", "rede", "rastreabilidade"];
  const slug = wbSlug(w.name) || "investigacao";
  const params = new URLSearchParams({ materiais: JSON.stringify(w.keys) });
  if (!defaults.includes(slug) || scopeActive()) {
    params.set("nome", w.name);
    params.set("pergunta", w.q);
  }
  return "#mesa/" + slug + "?" + params;
}
function wbRoute() {
  const match = /^#mesa\/([a-z0-9-]+)(?:\?(.*))?$/.exec(location.hash);
  if (!match) return false;
  bench();
  const params = new URLSearchParams(match[2]);
  const name = params.get("nome")?.slice(0, 40);
  const q = params.get("pergunta")?.slice(0, 160);
  const i = benches.findIndex(w => wbSlug(w.name) === match[1] && (!name || w.name === name && w.q === q));
  if (i >= 0) benchIndex = i;
  else if (name && q) benchIndex = benches.push({ name, q, keys: [] }) - 1;
  else return false;
  if (params.has("materiais")) {
    try {
      const keys = JSON.parse(params.get("materiais"));
      if (Array.isArray(keys) && keys.every(k => typeof k === "string" && k.includes("/")))
        bench().keys = distinct(keys);
    } catch {}
  }
  writeBench();
  pos.p = "board";
  render();
  return true;
}
const wbSide = i => i === 0 ? "Esquerda" : "Direita";
function wbPlace(w, key, side) {
  const active = w.keys.slice(0, 2);
  const current = active.indexOf(key);
  if (current === side) return;
  if (current >= 0 && active[side]) active[current] = active[side];
  active[side] = key;
  w.keys = distinct(active.filter(Boolean).concat(w.keys));
}
function writeBench() {
  labStorage.setItem(
    "iv-mesas-" + wbActiveScope,
    JSON.stringify({ benches, benchIndex }),
  );
}
function boardPin(key) {
  const w = bench();
  w.keys = [key, ...w.keys.filter((k) => k !== key)];
  writeBench();
  if (pos.p === "board") return render();
  const t = $("#toast");
  clearTimeout(timer);
  t.innerHTML =
    ic("Check") +
    "　Na mesa · " +
    esc(w.name) +
    b("board", "Abrir" + ic("ArrowUpRight"));
  t.className = "show";
  timer = setTimeout(() => (t.className = ""), 3600);
}
function wbItem(key) {
  const [type, id] = key.split("/"),
    x = items[key],
    v = x?.x;
  const page = kbFind(type === "library" ? id : kcId8(type, id));
  if (page && (type === "library" || page.custom) && !page.archived)
    return { t: page.title, d: page.summary, label: page.kind,
      route: (type === "library" ? "kb:go:" : "rec:") + page.id, body: "" };
  let t = x?.t,
    d = x?.d,
    body = "",
    route = "item:" + key,
    label = sections[type] || type;
  if (type === "stories") {
    const t = rlStoryBy(id) || kbFind(id);
    if (!t) return { t: "Story indisponível", body: "", label: "Story", route: "map" };
    return {
      label: rlName(t.release) + " · Story",
      t: t.title,
      d: t.description || t.summary,
      body:
        prose("Regra", t.rule) +
        prose("Aceite", t.accept) +
        prose("Arquitetura", t.tech),
      route: "rel:story:" + id,
    };
  }
  const frame = (url) =>
    '<iframe onload="arFit(this)" title="' +
    esc(t) +
    '" sandbox="allow-scripts allow-downloads" src="/' +
    esc(url) +
    '"></iframe>';
  if (type === "arch" || type === "generated") {
    const record =
      type === "arch"
        ? D.diagrams[id]
        : [...(arVersions || []), ...wbHistory].find((y) => y.id === id);
    t = record?.title || "Diagrama";
    d = record?.note;
    label =
      type === "arch"
        ? "Referência"
        : record?.reference
          ? "Código"
          : "Proposta";
    body = frame(key);
    route = type === "arch" ? "diagram:" + id : "wb:generated:" + id;
  } else if (!x)
    return {
      t: "Registro indisponível",
      body: "",
      label: "Arquivo",
      route: "library",
    };
  else if (type === "rounds") {
    body = frame("round/" + id);
    route = "open:" + id;
    label = fiScope(v);
  } else if (type === "research")
    body =
      prose("Achado", v.finding) +
      prose("Questão em aberto", v.open) +
      prose("Limites", v.limits);
  else if (type === "screens") {
    body = fiData(v)
      .frames.map(
        ({ u, image }) =>
          "<figure>" +
          b("wb:image:" + file(image), img(image)) +
          "<figcaption>" +
          esc(u.title) +
          "</figcaption></figure>",
      )
      .join("");
    d = fiSummary(v);
  } else if (type === "models") {
    const [j, s] = v,
      u = paths[j]?.[5]?.[s];
    d = stepIntent[j]?.[s] || d;
    if (u) body =
      prose("Regra", u[5]) +
      prose("Exemplo de aceite", u[6]) +
      prose("Arquitetura proposta", u[7]);
  } else if (type === "components" && L.specimens[id])
    body = frame("spec/" + L.specimens[id]);
  else body = x.pic || "";
  return { t, d, body, label, route };
}
function boardPage() {
  const w = bench();
  history.replaceState(null, "", wbURL());
  if (D.runtime.demo) fetch("/generated")
    .then((r) => r.ok ? r.json() : [])
    .then((data) => {
      wbHistory = data;
      if (pos.p === "board" && $("#wbGen")) {
        $("#wbGen").innerHTML = data
          .map((v) =>
            b("pinboard:generated/" + v.id, ic("Plus") + esc(v.title)),
          )
          .join("");
        document
          .querySelectorAll("[data-gen]")
          .forEach((el) => (el.textContent = wbItem(el.dataset.gen).t));
      }
    })
    .catch(() => {});
  return (
    '<section class="wb"><div class="wbBar">' +
    benches
      .map((v, i) =>
        b("wb:pick:" + i, esc(v.name), benchIndex === i ? "solid" : "")
          .replace(' data-a=', ' aria-pressed="' + (benchIndex === i) + '" data-a='),
      )
      .join("") +
    b("wb:new", ic("Plus"), "", "Nova investigação") +
    b("desks", ic("PanelsTopLeft") + "Estudos e rodadas", "wbEnd") +
    '</div><div class="wbLead">' +
    tag("Mesa de investigação　/　" + w.keys.length + " materiais") +
    h(w.q || w.name) +
    b("audit:copybench", ic("Link") + "Copiar link") +
    "</div>" + mesaView() + (wbView === "compare" ? '<section class="wbMaterials" aria-labelledby="wbMaterialsLabel"><h3 id="wbMaterialsLabel">Materiais desta investigação</h3><div class="wbBar">' +
    b("wb:add", ic("Plus") + "Adicionar material", "wbAdd") +
    w.keys
      .map((key, i) =>
        b(
          "wb:bring:" + i,
          '<span data-gen="' + esc(key) + '">' + esc(wbItem(key).t) + "</span>" +
            (i < 2 ? '<small class="wbSide">' + wbSide(i) + "</small>" : ""),
          i < 2 ? "wbOn" : "",
        ),
      )
      .join("") +
    '</div></section><div class="wbPanes">' +
    w.keys
      .slice(0, 2)
      .map((key, i) => {
        const m = wbItem(key);
        return (
          '<div class="wbPane"><div class="wbBar">' +
          tag(wbSide(i) + " · " + m.label) +
          b("wb:swap:" + i, ic("ChevronDown"), "", "Trocar material · " + wbSide(i)) +
          b(m.route, ic("ArrowUpRight"), "wbEnd", "Abrir material") +
          b("wb:remove:" + i, ic("X"), "", "Retirar da mesa") +
          '</div><div class="wbBody"><h3 data-gen="' +
          esc(key) +
          '">' +
          esc(m.t) +
          "</h3>" +
          ((m.body || "").startsWith("<iframe")
            ? '<div class="wbViewport">' + m.body + "</div>" + text(m.d)
            : text(m.d) + m.body) +
          "</div></div>"
        );
      })
      .join("") +
    (w.keys.length < 2
      ? b("wb:add", ic("Plus") + "Escolher material", "wbEmpty")
      : "") +
    '</div>' : "") + '<label>Notas da investigação · salvas neste navegador<textarea oninput="bench().note=this.value;writeBench()" placeholder="O que mudou na sua interpretação?">' +
    esc(w.note) +
    '</textarea></label><div class="wbBar">' +
    link("build", "Projetar arquitetura") +
    '<div id="wbGen"></div></div></section>'
  );
}
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-mesa-mode]");
  if (!button || !["canvas", "gallery", "compare"].includes(button.dataset.mesaMode)) return;
  wbView = button.dataset.mesaMode;
  render();
  document.querySelector('[data-mesa-mode][aria-pressed="true"]')?.focus({ preventScroll: true });
});
function boardAction(a, k, l) {
  const w = bench();
  if (a === "new")
    return show(
      "Nova investigação",
      '<input id="wbName" placeholder="Nome da mesa" maxlength="40"><textarea id="wbQ" placeholder="O que precisamos descobrir?" maxlength="160"></textarea>' +
        b("wb:create", "Criar mesa", "solid"),
    );
  if (a === "create") {
    const name = $("#wbName").value.trim();
    if (!name) return boardAction("new");
    benchIndex =
      benches.push({ name, q: $("#wbQ").value.trim() || name, keys: [] }) - 1;
  }
  if (a === "image")
    return show(
      "Captura",
      '<a href="/img/' +
        esc(k) +
        '" target="_blank" rel="noopener"><img src="/img/' +
        esc(k) +
        '" style="width:100%"></a>',
    );
  if (a === "generated") {
    arVersions = wbHistory.length ? wbHistory : arVersions;
    arId = k;
    arDraft = null;
    arSecond = "";
    arWide = false;
    return act("build");
  }
  if ((a === "add" || a === "bring" && +k > 1) && w.keys.length >= 2) {
    const isAdd = a === "add";
    return show(isAdd ? "Em qual painel abrir o material?" : "Abrir " + wbItem(w.keys[+k]).t, [0, 1].map(i =>
      row(isAdd ? "wb:swap:" + i : "wb:place:" + k + ":" + i, wbSide(i),
        "Substituir " + wbItem(w.keys[i]).t, "Columns2")).join(""));
  }
  if (a === "add" || a === "swap") {
    const side = a === "swap" ? +k : w.keys.length;
    show(
      "Escolher material · " + wbSide(side),
      '<input id="wbFind" placeholder="Buscar tela, pesquisa, rodada, componente…"><div id="wbHits"></div>',
    );
    const el = $("#wbFind");
    const keys = distinct([
      ...w.keys,
      ...scopedStories().map((t) => "stories/" + t.id),
      ...wbHistory.map((y) => "generated/" + y.id),
      ...Object.keys(D.diagrams).map((id) => "arch/" + id),
      ...Object.keys(items),
    ]);
    el.oninput = () => {
      $("#wbHits").innerHTML =
        keys
          .filter((key) =>
            norm(
              [
                items[key]?.t || wbItem(key).t,
                key,
                sections[key.split("/")[0]],
              ].join(" "),
            ).includes(norm(el.value)),
          )
          .slice(0, 60)
          .map((key) =>
            row(
              "wb:use:" + key + ":" + side,
              items[key]?.t || wbItem(key).t,
              key.startsWith("stories/")
                ? "Story"
                : sections[key.split("/")[0]] || "Archify",
            ),
          )
          .join("") || text("Sem resultados.");
    };
    return el.oninput();
  }
  if (a === "use") wbPlace(w, k, +l);
  if (a === "place") wbPlace(w, w.keys[+k], +l);
  if (a === "pick") benchIndex = +k;
  if (a === "remove") w.keys.splice(+k, 1);
  if (a === "bring") {
    document.querySelectorAll(".wbPane")[+k]?.querySelector(".wbEnd")?.focus();
    return;
  }
  writeBench();
  render();
}
