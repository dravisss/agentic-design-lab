// Identity is independent of the view. Reverse edges are derived, never copied.
const sources9 = {
  jobs: "Jobs", roles: "Papéis",
  journeys: "Jornadas",
  steps: "Passos",
  stories: "Stories",
  releases: "Releases",
  screens: "Interfaces",
  components: "Componentes",
  tokens: "Tokens",
  diagrams: "Diagramas",
  rounds: "Rodadas",
  studies: "Estudos",
  brand: "Explorações de marca",
  research: "Investigações",
  documents: "Documentos",
  history: "Histórico",
};
const field9 = (name, target, from, to, type = "relation") => ({
  id: kbId(),
  name,
  target,
  type,
  from: from || "",
  to: to || "",
});
const edge9 = (x) => x.type === "relation" || x.type === "embed";
const propertyKey9 = (name) =>
  name.trim().replace(/\s+/g, " ").normalize("NFC").toLocaleLowerCase("pt-BR");

function propertyGroups9(items, fieldFor) {
  const groups = new Map();
  for (const item of items) {
    const key = propertyKey9(fieldFor(item).name);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return [...groups.values()];
}
async function initObjects9() {
  if (!D.runtime.demo) return project8();
  if (!kbFind("db-history") || !KB.pages.some((p) => p.source === "history")) {
    const pages = structuredClone(KB.pages);
    for (const h of D.history)
      if (!kbFind("asset-history-" + h.id))
        pages.push(
          base8(
            "asset-history-" + h.id,
            "Histórico",
            h.summary || h.type,
            date(h.date) + " · revisão " + h.revision,
            {
              icon: "History",
              source: "history",
              sourceKey: h.id,
              group: h.type,
            },
          ),
        );
    try {
      KB = await kbApi("", { revision: KB.revision, pages });
    } catch (e) {
      KB = await kbApi();
      if (!KB.pages.some((p) => p.source === "history")) throw e;
    }
  }
  if (kbFind("db-stories")) return;
  const pages = structuredClone(KB.pages);
  for (const [source, title] of Object.entries(sources9)) {
    const db = base8("db-" + source, "Base", title, "", {
      source: "databases",
      sourceKey: source,
      icon: "Database",
      group: "Projeto",
    });
    const target = {
      journeys: ["Passos", "steps"],
      steps: ["Stories", "stories"],
      stories: ["Planejadas em", "releases"],
      screens: ["Componentes", "components"],
      studies: ["Rodadas", "rounds"],
      research: ["Documentos", "documents"],
    }[source];
    if (target) db.properties9 = [field9(target[0], "db-" + target[1])];
    pages.push(db);
  }
  const relation = (id, x) => {
    const p = pages.find((q) => q.id === id);
    if (p && pages.some((q) => q.id === x.target))
      (p.properties9 ??= []).push(x);
  };
  relation("journeys", field9("Organiza", "db-journeys"));
  relation(
    "story-0-2-1",
    field9(
      "Evidência",
      "inv-rede-sentimento-campo-v1",
      "body",
      "inv-rede-sentimento-campo-v1-b2",
      "embed",
    ),
  );
  relation("release-r1", field9("Objetivo", "visao"));
  try {
    KB = await kbApi("", { revision: KB.revision, pages });
  } catch (e) {
    KB = await kbApi();
    if (!kbFind("db-stories")) throw e;
  }
  project8();
}
function members9(db) {
  const s = db.sourceKey;
  if (["documents", "research"].includes(s))
    return KB.pages.filter(
      (p) =>
        !p.archived &&
        p.parent === (s === "research" ? "investigacoes" : "documentos"),
    );
  if (s === "brand")
    return kcRows({ source: s })
      .map((r) => r.page || kbFind("asset-rounds-" + r.id))
      .filter(Boolean);
  return KB.pages.filter((p) => !p.archived && !p.simulated && p.source === s);
}
function blockName9(p, x) {
  return x.title || kbKind[x.type] || x.type;
}
function anchorLabel9(p, key) {
  if (!key) return "";
  const block = p.blocks.find((x) => x.id === key);
  if (block) return blockName9(p, block);
  return key.startsWith("y:") ? "Trecho do documento" : "Bloco removido";
}
async function native9(p) {
  const res = await fetch(
    "/api/docs/" + encodeURIComponent(p.docId) + "/text?blocks=1",
    { cache: "no-store" },
  );
  if (!res.ok) throw Error("Documento indisponível");
  return (await res.json()).blocks
    .filter((x) => x.text.trim())
    .map((x) => ({ id: "y:" + x.id, title: x.text }));
}
function propertyRow9(label, items, add = "", id = "") {
  return (
    '<div class="o9row">' +
    (id
      ? '<input class="o9label" aria-label="Nome da propriedade" maxlength="100" data-name9="' +
        esc(id) +
        '" value="' +
        esc(label) +
        '" title="' +
        esc(label) +
        '">'
      : "<span>" + esc(label) + "</span>") +
    '<div class="o9values"><div class="o9valueList" role="list" aria-label="' + esc(label) + '">' +
    items +
    "</div>" +
    add +
    "</div></div>"
  );
}
const btn9 = (action, html, label = "", cls = "") =>
  '<button type="button" class="' +
  cls +
  '" data-o9="' +
  esc(action) +
  '" ' +
  (label ? 'aria-label="' + esc(label) + '" title="' + esc(label) + '"' : "") +
  ">" +
  html +
  "</button>";
function result9(q, block) {
  if (!q || q.archived) return "<small>Objeto arquivado</small>";
  return btn9(
    "open:" + q.id,
    ic(q.icon || "FileText") +
      "<span>" +
      esc(q.title) +
      (block ? "  ›  " + esc(anchorLabel9(q, block)) : "") +
      "</span>" +
      ic("ArrowUpRight"),
    "Abrir " + q.title,
    "o9pill",
  ).replace("data-o9=", 'data-target9="' + esc(block) + '" data-o9=');
}
function dbFilters9(db, rows) {
  // A database link can narrow rows along hierarchy, release or explicit object edges.
  const targets = new Set((db.properties9 || []).filter(edge9).map((f) => f.target));
  const links = [...targets]
    .map((id) => kbFind(id))
    .filter((t) => t?.source === "databases");
  const ids = new Set(rows.map((p) => p.id));
  const options = [];
  for (const dest of links) {
    const buckets = new Map();
    for (const q of members9(dest)) {
      const set = new Set();
      if (ids.has(q.parent)) set.add(q.parent);
      for (const x of [...q.blocks, ...(q.properties9 || [])])
        if (ids.has(x.target)) set.add(x.target);
      for (const p of rows)
        if (
          p.parent === q.id ||
          (q.source === "releases" &&
            p.source === "stories" &&
            p.release === q.sourceKey) ||
          (p.properties9 || []).some((x) => x.target === q.id)
        )
          set.add(p.id);
      if (set.size) buckets.set(q, set);
    }
    if (buckets.size)
      options.push(
        '<optgroup label="' +
          esc(dest.title) +
          '">' +
          [...buckets]
            .map(
              ([q, set]) =>
                '<option value="' +
                esc([...set].join(",")) +
                '">' +
                esc(q.title) +
                " · " +
                set.size +
                "</option>",
            )
            .join("") +
          "</optgroup>",
      );
  }
  return options.length
    ? '<select aria-label="Filtrar por relação"><option value="">Todas as relações</option>' +
        options.join("") +
        "</select>"
    : "";
}
function dbList9(db) {
  const rows = members9(db);
  return (
    '<div class="o9db" data-db="' +
    esc(db.id) +
    '"><div>' +
    ic("Database") +
    "<strong>" +
    esc(db.title) +
    "</strong><small>" +
    rows.length +
    '</small></div><input type="search" placeholder="Filtrar registros…" aria-label="Filtrar registros">' +
    dbFilters9(db, rows) +
    '<div class="o9items">' +
    items9(rows) +
    "</div></div>"
  );
}
function items9(rows, limit = rows.length) {
  return (
    rows
      .slice(0, limit)
      .map((p) =>
        btn9(
          "open:" + p.id,
          ic(p.icon || "FileText") +
            "<span>" +
            esc(p.title) +
            "</span><small>" +
            esc(p.simulated ? "Simulação" : p.kind) +
            "</small>",
        ),
      )
      .join("") +
    (rows.length > limit
      ? "<small>Mostrando 60 de " + rows.length + " · Refine a busca</small>"
      : !rows.length
        ? "<small>Nenhum registro</small>"
        : "")
  );
}
function preview9(q, key) {
  if (!q || q.archived) return "";
  if (key?.startsWith("y:"))
    return (
      '<blockquote data-p9="' +
      esc(q.id) +
      '" data-native="' +
      esc(key) +
      '">Lendo trecho…</blockquote>'
    );
  if (!key && q.source === "databases") return dbList9(q);
  const blk = q.blocks.find((x) => x.id === key);
  if (key && !blk) return "";
  if (!blk || blk.type === "body")
    return (
      '<iframe loading="lazy" class="rEmbedded" title="' +
      esc(q.title) +
      '" src="/lab-editor.html?doc=' +
      encodeURIComponent(q.docId) +
      '&compact=1"></iframe>'
    );
  if (blk.type === "collection" && kbFind("db-" + blk.source))
    return dbList9(kbFind("db-" + blk.source));
  if (blk.type === "canvas") return canvas8(blk);
  if (blk.type === "palette")
    return (
      '<div class="o9colors">' +
      blk.colors
        .filter((c) => /^#[0-9a-f]{6}$/i.test(c))
        .map(
          (c) => '<span style="background:' + c + '" title="' + c + '"></span>',
        )
        .join("") +
      "</div>"
    );
  if (blk.type === "image")
    return (
      '<img class="o9image" src="' +
      esc(blk.url) +
      '" alt="' +
      esc(blk.caption) +
      '">'
    );
  if (blk.target) return result9(kbFind(blk.target));
  return (
    "<blockquote>" + esc(blk.text || q.summary || blk.title) + "</blockquote>"
  );
}
function propertyItem9(p, f) {
  const q = edge9(f) ? kbFind(f.target) : null;
  const value = edge9(f)
    ? result9(q, f.to)
    : '<input type="' +
      esc(f.type === "number" || f.type === "date" ? f.type : "text") +
      '" aria-label="' +
      esc(f.name) +
      '" value="' +
      esc(f.value) +
      '" data-value9="' +
      esc(f.id) +
      '" maxlength="4000">';
  const preview = f.type === "embed" || f.to?.startsWith("y:");
  const full = !edge9(f) || f.from || preview;
  return (
    '<div class="o9item' + (full ? " o9itemFull" : "") + '" role="listitem">' +
    '<div class="o9itemValue">' +
    value +
    btn9("delete:" + f.id, ic("X"), q ? "Remover " + q.title + " de " + f.name : "Remover valor de " + f.name, "o9del") +
    "</div>" +
    (f.from ? '<small class="o9from">' + esc(anchorLabel9(p, f.from)) + "</small>" : "") +
    (preview ? preview9(q, f.to) : "") +
    "</div>"
  );
}
function draw9(el, p) {
  const fields = p.properties9 || [],
    incoming = [];
  for (const q of KB.pages)
    if (!q.archived) {
      for (const f of q.properties9 || [])
        if (f.target === p.id && edge9(f)) incoming.push([q, f]);
      if (p.source === "databases")
        for (const x of q.blocks)
          if (x.type === "collection" && x.source === p.sourceKey)
            incoming.push([q, { name: "Exibida em", from: x.id }]);
    }
  const html = propertyGroups9(fields, (field) => field)
    .map((group) => {
      const first = group[0];
      return '<div class="o9field">' + propertyRow9(
        first.name,
        group.map((f) => propertyItem9(p, f)).join(""),
        btn9("add-item:" + first.id, ic("Plus"), "Adicionar item a " + first.name, "o9plus"),
        first.id,
      ) + "</div>";
    })
    .join("");
  const incomingHTML = propertyGroups9(incoming, ([, field]) => field)
    .map((group) => propertyRow9(group[0][1].name, group
      .map(([q, f]) => '<div class="o9item" role="listitem">' + result9(q, f.from) + "</div>")
      .join("")))
    .join("");
  el.innerHTML =
    html +
    '<div class="o9foot">' +
    btn9("add", ic("Plus") + "Adicionar propriedade") +
    btn9("connect", ic("Link") + "Conectar a outro objeto") +
    (incoming.length
      ? btn9(
          "incoming",
          ic("ArrowDownLeft") +
            incoming.length +
            (incoming.length === 1 ? " referência" : " referências"),
        )
      : "") +
    '</div><div class="o9back" hidden>' +
    incomingHTML +
    "</div>" +
    (p.source === "databases" ? dbList9(p) : "");
  for (const quote of el.querySelectorAll("[data-native]"))
    native9(kbFind(quote.dataset.p9))
      .then(
        (list) =>
          (quote.textContent =
            list.find((x) => x.id === quote.dataset.native)?.title ||
            "Trecho removido na origem."),
      )
      .catch(() => (quote.textContent = "Não foi possível abrir este trecho."));
}
function mount9() {
  document.querySelectorAll("[data-object9]").forEach((el) => {
    const p = kbFind(el.dataset.object9);
    if (
      !p ||
      el.querySelector("input:focus,iframe:focus") ||
      el.dataset.rev == KB.revision
    )
      return;
    const expanded = !!el.querySelector(".o9back:not([hidden])");
    el.dataset.rev = KB.revision;
    draw9(el, p);
    if (expanded) el.querySelector(".o9back").hidden = false;
  });
}
async function mutate9(id, fn) {
  const p = kbFind(id),
    fields = structuredClone(p.properties9 || []);
  fn(fields);
  const ok = await patch9(id, { properties9: fields }, p);
  if (ok) {
    mount9();
    document.querySelectorAll("[data-object9]").forEach((el) => {
      if (el.dataset.object9 === id && el.dataset.rev != KB.revision) {
        el.dataset.rev = KB.revision;
        draw9(el, kbFind(id));
      }
    });
  }
  return ok;
}
function context9() {
  return (
    $("#rDrawer")?.dataset.id ||
    kbPage()?.id ||
    (isVista() ? V.selected || mapJourney() || "produto" : "produto")
  );
}
function anchors9(p) {
  return p.blocks.map((x) => ({ id: x.id, title: blockName9(p, x) }));
}
function options9(list) {
  return list
    .map(
      (x) =>
        '<option value="' +
        esc(x.id) +
        '">' +
        esc(x.title.slice(0, 95)) +
        "</option>",
    )
    .join("");
}
function fill9(select, q, empty, initial) {
  select.innerHTML =
    '<option value="">' + empty + "</option>" + options9(anchors9(q));
  if (initial) select.value = initial;
  native9(q)
    .then((rows) => {
      if (select.isConnected && rows.length)
        select.insertAdjacentHTML(
          "beforeend",
          '<optgroup label="Trechos">' + options9(rows) + "</optgroup>",
        );
    })
    .catch(() => {});
}
function invoke9(id, from, mode = "relation", property) {
  const p = kbFind(id || context9());
  if (!p) return;
  $("#invoke9")?.remove();
  const box = document.createElement("aside");
  box.id = "invoke9";
  box.dataset.owner = p.id;
  const selected = id ? mode : "open";
  box.innerHTML =
    '<div class="o9title">' +
    tag(p.title) +
    btn9("close", ic("X"), "Fechar") +
    '</div><div class="o9tabs">' +
    [
      ["open", "Abrir"],
      ["relation", "Relacionar"],
      ["embed", "Incorporar"],
      ["text", "Propriedade"],
    ]
      .map(([k, v]) => btn9("tab:" + k, v))
      .join("") +
    '</div><form><div class="o9fields"></div><div class="o9hits"></div></form>';
  document.body.append(box);
  const form = box.querySelector("form"),
    fields = form.firstElementChild,
    hits = form.lastElementChild;
  let target;
  let pause;
  const result = (extra = []) => {
    const value = norm(form.elements.q.value);
    const matches = KB.pages.filter(
      (q) =>
        !q.archived && !q.simulated &&
        (q !== p || box.dataset.mode === "open" || from) &&
        (!form.elements.kind.value || q.kind === form.elements.kind.value) &&
        (extra.includes(q.docId) ||
          norm(
            [
              q.title,
              q.kind,
              q.summary,
              q.id,
              ...q.blocks.map((x) => x.text || ""),
            ].join(" "),
          ).includes(value)),
    );
    matches.sort(
      (a, b) =>
        Number(norm(b.title).startsWith(value)) -
          Number(norm(a.title).startsWith(value)) ||
        Number(b.kind === "Base") - Number(a.kind === "Base"),
    );
    hits.innerHTML = items9(matches, 60);
  };
  function tab(k) {
    box.dataset.mode = k;
    target = null;
    for (const el of box.querySelectorAll(".o9tabs button"))
      el.classList.toggle("active", el.dataset.o9 === "tab:" + k);
    const scalar = k === "text";
    fields.innerHTML =
      (k === "open"
        ? ""
        : '<label>Propriedade<input required name="name" maxlength="100" placeholder="Ex. Evidência" value="' +
          esc(property?.name || (k === "relation"
            ? "Relaciona-se com"
            : k === "embed"
              ? "Incorpora"
              : "")) +
          '"' + (property ? ' readonly' : '') + '></label>') +
      (scalar
        ? '<label>Tipo<select name="format"><option value="text">Texto</option><option value="number">Número</option><option value="date">Data</option></select></label><label>Valor<input aria-label="Valor" name="value" maxlength="4000"></label><button class="solid">' +
          (property ? "Adicionar item" : "Adicionar propriedade") + "</button>"
        : (k === "open"
            ? ""
            : '<label>Origem<select name="from"></select></label>') +
          '<div class="o9query"><input name="q" type="search" placeholder="Buscar objeto ou base…" aria-label="Buscar objeto ou base"><select name="kind" aria-label="Filtrar tipo"><option value="">Todos os tipos</option>' +
          [...new Set(KB.pages.map((q) => q.kind).filter(Boolean))]
            .sort()
            .map((t) => "<option>" + esc(t) + "</option>")
            .join("") +
          "</select></div>");
    hits.innerHTML = "";
    if (scalar) {
      const value = form.elements.namedItem("value");
      const format = form.elements.namedItem("format");
      if (property && !edge9(property)) format.value = property.type;
      format.onchange = () => (value.type = format.value);
      format.onchange();
      (property ? value : form.elements.namedItem("name")).focus();
      return;
    }
    if (form.elements.from)
      fill9(form.elements.from, p, "Objeto inteiro", from);
    form.elements.q.oninput = () => {
      result();
      clearTimeout(pause);
      const query = form.elements.q.value.trim();
      if (query.length > 2)
        pause = setTimeout(async () => {
          try {
            const rows = await (
              await fetch("/api/search?q=" + encodeURIComponent(query))
            ).json();
            if (
              box.isConnected &&
              !target &&
              form.elements.q?.value.trim() === query
            )
              result(rows.map((row) => row.id));
          } catch {}
        }, 220);
    };
    form.elements.kind.onchange = () => result();
    form.elements.q.focus();
    result();
  }
  box.onclick = (e) => {
    const action = e.target.closest("[data-o9]")?.dataset.o9;
    if (!action) return;
    e.stopPropagation();
    const [cmd, arg] = action.split(":");
    if (cmd === "close") return box.remove();
    if (cmd === "tab") return tab(arg);
    if (cmd === "again") {
      target = null;
      form.querySelector(".o9query").hidden = false;
      result();
      return;
    }
    if (cmd !== "open") return;
    if (box.dataset.mode === "open") {
      box.remove();
      return kbGo(arg);
    }
    target = kbFind(arg);
    form.querySelector(".o9query").hidden = true;
    hits.innerHTML =
      btn9(
        "again",
        ic("ChevronLeft") + esc(target.title),
        "Alterar destino",
        "o9pick",
      ) +
      '<label>Destino<select name="to"></select></label><button class="solid">' +
      (box.dataset.mode === "embed" ? "Incorporar" : "Conectar") +
      "</button>";
    fill9(form.elements.to, target, "Objeto inteiro");
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!target && box.dataset.mode !== "text")
      return hits.querySelector("[data-o9]")?.click();
    const d = Object.fromEntries(new FormData(form));
    if (!d.name?.trim()) return;
    const field = target
      ? field9(d.name.trim(), target.id, d.from, d.to, box.dataset.mode)
      : { id: kbId(), type: d.format, name: d.name.trim(), value: d.value };
    const exist = (kbFind(p.id)?.properties9 || []).some((item) =>
      propertyKey9(item.name) === propertyKey9(field.name) &&
      item.type === field.type &&
      (edge9(field)
        ? item.target === field.target && (item.from || "") === field.from && (item.to || "") === field.to
        : item.value === field.value)
    );
    if (exist) return liveNotice("Este item já está na propriedade.");
    const submit = form.querySelector(".solid");
    submit.disabled = true;
    if (await mutate9(p.id, (rows) => rows.push(field))) {
      box.remove();
      liveNotice(property ? "Item adicionado a " + property.name : "Propriedade salva em " + p.title);
    } else submit.disabled = false;
  };
  tab(selected);
}
document.addEventListener("click", (e) => {
  const action = e.target.closest("[data-o9]"),
    host = e.target.closest("[data-object9]");
  if (!action || !host) return;
  const [op, key] = action.dataset.o9.split(":"),
    id = host.dataset.object9;
  if (op === "delete")
    return mutate9(id, (list) => {
      const at = list.findIndex((f) => f.id === key);
      if (at !== -1) list.splice(at, 1);
    });
  if (op === "incoming") {
    const refs = host.querySelector(".o9back");
    refs.hidden = !refs.hidden;
    return;
  }
  if (op === "open") {
    const block = action.dataset.target9;
    kbGo(key);
    if (block) reveal9(key, block);
    return;
  }
  if (op === "add-item") {
    const property = kbFind(id)?.properties9?.find((f) => f.id === key);
    if (property) return invoke9(id, "", edge9(property) ? property.type : "text", property);
  }
  if (op === "add" || op === "connect")
    invoke9(id, "", op === "add" ? "text" : "relation");
});
function reveal9(id, key) {
  let tries = 0;
  const seek = () => {
    const host = $("#rDrawer") || $("#kbPaper");
    if (!host) return;
    const native = key.startsWith("y:");
    const frame = host.querySelector(".kbEditor");
    const target = native
      ? frame?.contentDocument?.querySelector(
          '[data-block-id="' + CSS.escape(key.slice(2)) + '"]',
        )
      : host.querySelector('[data-block="' + CSS.escape(key) + '"]') ||
        (key === "body" ? frame : null);
    if (!target) {
      if (++tries < 30) setTimeout(seek, 120);
      return;
    }
    target.scrollIntoView({ block: "center", behavior: "smooth" });
    target.animate(
      [{ backgroundColor: "#f3e0ba" }, { backgroundColor: "transparent" }],
      { duration: 2000 },
    );
  };
  seek();
}
document.addEventListener("input", (e) => {
  if (e.target.closest(".o9db") && e.target.matches("input,select")) {
    const box = e.target.closest(".o9db");
    const ids = box.querySelector("select")?.value;
    const valid = ids ? new Set(ids.split(",")) : null;
    const term = norm(box.querySelector("input").value);
    box.querySelector(".o9items").innerHTML = items9(
      members9(kbFind(box.dataset.db)).filter(
        (p) =>
          (!valid || valid.has(p.id)) &&
          norm([p.title, p.summary].join(" ")).includes(term),
      ),
    );
  }
});
document.addEventListener("change", (e) => {
  const k = e.target.dataset.value9 || e.target.dataset.name9;
  if (!k) return;
  if (e.target.dataset.name9) {
    const id = e.target.closest("[data-object9]").dataset.object9;
    const name = e.target.value.trim();
    const field = kbFind(id)?.properties9?.find((f) => f.id === k);
    if (!field) return;
    if (!name) {
      e.target.value = field.name;
      return;
    }
    const groupKey = propertyKey9(field.name);
    return mutate9(id, (rows) => {
      for (const f of rows)
        if (propertyKey9(f.name) === groupKey) f.name = name;
    });
  }
  mutate9(e.target.closest("[data-object9]").dataset.object9, (arr) => {
    const f = arr.find((x) => x.id === k);
    if (f) f.value = e.target.value;
  });
});
function keys9(e) {
  const box = $("#invoke9");
  if (e.key === "Escape" && box) {
    e.preventDefault();
    e.stopImmediatePropagation();
    box.remove();
    return;
  }
  if ($("dialog").open || $("#talk8")) return;
  if (
    ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") ||
    (e.key === "@" &&
      !e.target.closest("input,textarea,select,[contenteditable]"))
  ) {
    e.preventDefault();
    e.stopImmediatePropagation();
    invoke9(e.key === "@" ? context9() : null);
  }
}
window.addEventListener("keydown", keys9, true);
window.addEventListener("message", (e) => {
  if (
    e.origin !== location.origin ||
    e.data?.type !== "lab-editor" ||
    e.data.event !== "ready"
  )
    return;
  const f = [...document.querySelectorAll("iframe")].find(
    (f) => f.contentWindow === e.source,
  );
  if (f?.src.includes("lab-editor.html"))
    f.contentWindow.addEventListener("keydown", keys9, true);
});
document.addEventListener(
  "pointerdown",
  (e) => {
    const panel = $("#invoke9");
    if (panel && !panel.contains(e.target)) panel.remove();
    const menu = $("dialog.sideMenu9[open]");
    if (menu && !menu.contains(e.target)) menu.close();
  },
  true,
);
window.addEventListener("hashchange", () => $("#invoke9")?.remove());

setInterval(async () => {
  if (document.hidden) return;
  const pending = new Map();
  for (const node of document.querySelectorAll("[data-native]")) {
    const p = kbFind(node.dataset.p9);
    if (!p || node.getBoundingClientRect().top > innerHeight + 300) continue;
    if (!pending.has(p.id))
      pending.set(
        p.id,
        native9(p).catch(() => null),
      );
    const blocks = await pending.get(p.id);
    if (!blocks || !node.isConnected) continue;
    const text =
      blocks.find((t) => t.id === node.dataset.native)?.title ||
      "Trecho removido na origem.";
    if (node.textContent !== text) node.textContent = text;
  }
}, 2100);

let previous9;
new MutationObserver(() => {
  const drawer = $("#rDrawer");
  if (drawer === previous9) return;
  previous9 = drawer;
  if (isVista() && $("#vPlane"))
    requestAnimationFrame(() => {
      if ($("#vPlane")) vLayout(false);
    });
}).observe(document.body, { childList: true });
window.addEventListener(
  "keydown",
  (e) => {
    const panel = $("dialog.sideMenu9[open]");
    if (panel && e.key === "Escape") {
      e.preventDefault();
      e.stopImmediatePropagation();
      panel.close();
    }
  },
  true,
);
