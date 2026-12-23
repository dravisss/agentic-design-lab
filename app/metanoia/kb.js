let KB = { pages: [], revision: 0 },
  kbBusy = false,
  kbClosed = false,
  kbEdit = false,
  kbDrag = null,
  kbFilter = "",
  kbView = "list";
const kbNames = {
    records: "Registros",
    product: "Produto",
    library: "Biblioteca",
    design: "Design",
  },
  kbRoutes = { product: "home", library: "biblioteca", design: "design" },
  kbRoots = { product: "produto", design: "marca", library: "investigacoes" };
const kbOpen = new Set(["produto"]),
  kbArea = () =>
    ({ home: "product", biblioteca: "library", design: "design" })[pos.p],
  kbFind = (id) => KB.pages.find((p) => p.id === id),
  kbChildren = (parent, area = kbArea()) =>
    KB.pages.filter(
      (p) => p.area === area && p.parent === parent && !p.archived,
    );
const kbPage = () =>
  kbChildren(null).find((p) => p.id === pos.kb) ||
  KB.pages.find((p) => p.id === pos.kb && p.area === kbArea() && !p.archived) ||
  kbChildren(null)[0];
const kbId = () => crypto.randomUUID(),
  kbButton = (op, icon, name, css = "") => b("kb:" + op, ic(icon), css, name);
const kbKind = {
  canvas: "Mapa ou camadas",
  "journey-flow": flowKind,
  embed: "Documento incorporado",
  html: "HTML incorporado",
  body: "Documento",
  hero: "Capa",
  brand: "Destaque de marca",
  text: "Texto",
  palette: "Paleta",
  ref: "Referência de página",
  children: "Subpáginas",
  collection: "Coleção",
  link: "Link",
  image: "Imagem",
  story: "Story compartilhada",
  action: "Atalho",
};
const kbSrc = {
  screens: "Interfaces",
  components: "Componentes",
  studies: "Estudos",
  tokens: "Tokens",
  rounds: "Rodadas",
  brand: "Marca",
  diagrams: "Diagramas",
  history: "Histórico",
  journeys: "Jornadas",
  steps: "Passos",
  stories: "Stories",
  roles: "Papéis",
  jobs: "Jobs",
};
function kbParents(p) {
  const out = [];
  while (p?.parent) {
    p = kbFind(p.parent);
    if (!p || out.includes(p)) break;
    out.unshift(p);
  }
  return out;
}
async function kbApi(path = "", body) {
  const res = await fetch("/api/lab/pages" + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok)
    throw Object.assign(
      Error(out.error || "Não foi possível salvar. Verifique o serviço local."),
      { status: res.status },
    );
  return out;
}
async function kbStart() {
  KB = await kbApi();
  if (!KB.pages.length) {
    if (!D.runtime.demo) throw Error("Projeto sem páginas iniciais.");
    const pages = await kbSeed();
    try {
      KB = await kbApi("", { revision: KB.revision, pages });
    } catch (e) {
      KB = await kbApi();
      if (!KB.pages.length) throw e;
    }
  }
  await init8();
  await initObjects9();
  setInterval(async () => {
    if (window.adlProjectStopped) return;
    if (kbBusy || (!kbArea() && !isVista() && !nativePlanActive() && !["journey-flow", "board", "interface-versions"].includes(pos.p)) || kbDrag || $("dialog").open)
      return;
    try {
      const next = await kbApi("?revision=" + KB.revision);
      if (!kbBusy && !$("dialog").open && next.revision > KB.revision) {
        KB = next;
        refresh8();
        updateDrawer8();
      }
    } catch {}
  }, 1450);
}
function kbRoute() {
  const slug = location.hash.slice(1);
  const id =
    {
      "": "produto",
      design: "marca",
      biblioteca: "investigacoes",
      experiencia: "journeys",
    }[slug] || slug.replace(/^p\//, "");
  // Story links are handled by the map.
  if (["story", "pagina", "camadas", "stories", "mapa", "500"].includes(slug))
    return false;
  const page = kbFind(id);
  if (!page) return false;
  if (page.area === "records") {
    pos.p = "home";
    pos.kb = "produto";
    render();
    record8(id);
    return true;
  }
  pos = { ...pos, p: kbRoutes[page.area], kb: id };
  render();
  return true;
}
function kbGo(id, push = true) {
  const page = kbFind(id);
  if (!page || page.archived)
    return liveNotice("Página arquivada ou indisponível.");
  if (page.area === "records") return record8(id);
  rClose();
  if (push) stack.push({ ...pos, y: scrollY });
  pos = { ...pos, p: kbRoutes[page.area], kb: id };
  kbEdit = false;
  kbFilter = "";
  kbView = "list";
  render();
  window.scrollTo(0, 0);
}
async function kbSave(edit, after, revision = KB.revision, { merge = true } = {}) {
  if (kbBusy) return false;
  kbBusy = true;
  window.adlTabPending?.(kbSave, "Aguarde o salvamento da página.");
  try {
    const pages = structuredClone(KB.pages),
      p = pages.find((x) => x.id === kbPage()?.id);
    edit(pages, p);
    try {
      KB = await kbApi("", { revision, pages });
    } catch (err) {
      if (err.status !== 409 || !merge) throw err;
      const fresh = await kbApi(),
        tail = pages.slice(KB.pages.length);
      const changes = pages.filter(
        (p, i) => JSON.stringify(p) !== JSON.stringify(KB.pages[i]),
      );
      if (
        KB.pages.some((p, i) => p.id !== pages[i]?.id) ||
        changes.some(
          (p) =>
            JSON.stringify(kbFind(p.id)) !==
            JSON.stringify(fresh.pages.find((q) => q.id === p.id)),
        )
      )
        throw err;
      const merged = fresh.pages.map(
        (p) => changes.find((t) => t.id === p.id) || p,
      );
      KB = await kbApi("", {
        revision: fresh.revision,
        pages: merged.concat(tail),
      });
    }
    if ($("dialog").open) $("dialog").close();
    project8();
    if (after) after();
    else kbRefresh();
    return true;
  } catch (e) {
    kbFail(e);
    return false;
  } finally {
    kbBusy = false;
    window.adlTabPending?.(kbSave);
  }
}
function kbFail(e) {
  if ($("dialog").open) {
    let err = $("#kbError");
    if (!err) {
      err = document.createElement("p");
      err.id = "kbError";
      $("dialog").append(err);
    }
    err.textContent = e.message;
    err.scrollIntoView();
  } else liveNotice(e.message);
}
function kbPatchBlock(id, patch) {
  return kbSave((pages, p) =>
    Object.assign(
      p.blocks.find((t) => t.id === id),
      patch,
    ),
  );
}
function kbTree(parent = null, depth = 0) {
  return kbChildren(parent)
    .map((p) => {
      const n = kbChildren(p.id).length,
        active = p.id === kbPage()?.id;
      return (
        '<div class="kbBranch" data-page="' +
        p.id +
        '"><div class="kbLeaf ' +
        (active ? "current" : "") +
        '" style="--depth:' +
        depth +
        '" draggable="true" data-pid="' +
        p.id +
        '">' +
        (n
          ? kbButton(
              "fold:" + p.id,
              kbOpen.has(p.id) ? "ChevronDown" : "ChevronRight",
              "Expandir ou recolher",
              "kbFold",
            )
          : "<i></i>") +
        b(
          "kb:go:" + p.id,
          ic(p.icon || "FileText") +
            "<span>" +
            esc(p.title) +
            "</span>" +
            (n ? "<small>" + n + "</small>" : ""),
          "kbGo",
          p.title,
        ) +
        kbButton(
          "menu:" + p.id,
          "Ellipsis",
          "Organizar " + p.title,
          "kbLeafMore",
        ) +
        "</div>" +
        (kbOpen.has(p.id) ? kbTree(p.id, depth + 1) : "") +
        "</div>"
      );
    })
    .join("");
}
function kbSide() {
  return (
    '<div class="kbSideHead"><h2>' +
    kbNames[kbArea()] +
    "</h2>" +
    kbButton("new", "Plus", "Nova página") +
    kbButton("side", "X", "Fechar navegação", "kbHideMobile") +
    '</div><div class="kbTree">' +
    kbTree() +
    '</div><div class="kbBottom">' +
    b("kb:search", ic("Search") + "Buscar páginas") +
    b("kb:trash", ic("Archive") + "Arquivadas") +
    "</div>"
  );
}
function kbBar(p) {
  return (
    '<div class="kbPath">' +
    kbButton("side", "PanelLeft", "Mostrar ou ocultar páginas") +
    (stack.length
      ? b(
          "back",
          ic("ArrowLeft") + (stack.at(-1).p === "live" ? "Caderno" : ""),
          "kbBack",
          "Voltar",
        )
      : "") +
    kbParents(p)
      .slice(-2)
      .map((q) => b("kb:go:" + q.id, esc(q.title)) + "<span>/</span>")
      .join("") +
    "<span>" +
    esc(p?.title || kbNames[kbArea()]) +
    '</span></div><div class="kbActions">' +
    (p
      ? b(
          "kb:arrange",
          ic(kbEdit ? "Check" : "SlidersHorizontal") +
            (kbEdit ? "Concluir" : "Organizar"),
          kbEdit ? "on" : "",
        ) +
        b("audit:copy", ic("Link"), "", "Copiar link") +
        kbButton("add", "Plus", "Adicionar bloco") +
        b("invoke9:" + p.id, ic("Waypoints"), "", "Conectar objeto") +
        kbButton("comment", "MessageCircle", "Comentários") +
        kbButton("versions", "History", "Histórico da página") +
        kbButton("menu:" + p.id, "Ellipsis", "Opções da página")
      : "") +
    "</div>"
  );
}
function kbMount() {
  const p = kbPage();
  kbParents(p).forEach((q) => kbOpen.add(q.id));
  if (p) pos.kb = p.id;
  kbEdit = false;
  kbFilter = "";
  if (p?.id === "produto") kbView = "grid";
  else kbView = "list";
  $("main").innerHTML =
    '<div id="kbDesk" class="' +
    (kbClosed ? "kbClosed" : "") +
    '"><aside id="kbSide"></aside><div id="kbSheet"><div id="kbBar"></div><div id="kbPaper"><div id="audit-page-context"></div><div id="kbHeading"></div><div id="kbBlocks"></div><div id="kbEnd"></div></div></div></div>';
  $("#audit-page-context").innerHTML = p ? auditPageIntro(p) : "";
  kbRefresh();
}
function kbRefresh() {
  if (!$("#kbDesk")) return;
  const p = kbPage();
  if (p) {
    pos.kb = p.id;
    const hash = "#p/" + p.id;
    if (location.hash !== hash && !$("#rDrawer"))
      history.replaceState(null, "", hash);
  }
  const side = $("#kbSide"),
    y = side.scrollTop;
  side.innerHTML = kbSide();
  side.scrollTop = y;
  $("#kbBar").innerHTML = kbBar(p);
  $("#kbDesk").classList.toggle("kbArrange", kbEdit);
  $("#kbDesk").classList.toggle("kbFlowPage", p?.kind === flowKind);
  if (!p) {
    $("#kbPaper").innerHTML = b(
      "kb:new",
      ic("Plus") + "Criar a primeira página",
      "solid",
    );
    return;
  }
  if (!$("#kbBlocks")) return kbMount();
  const hero = p.blocks.some((x) => x.type === "hero");
  const heading = $("#kbHeading");
  if (hero) heading.replaceChildren();
  else if (heading.firstElementChild?.dataset.owner9 !== p.id)
    heading.innerHTML = pageTitle9(p, false);
  else syncTitle9(heading, p);
  const blocks = $("#kbBlocks"),
    keep = new Set();
  p.blocks.forEach((x, i) => {
    let el = [...blocks.children].find((t) => t.dataset.block === x.id);
    if (!el) {
      el = document.createElement("section");
      el.dataset.block = x.id;
      el.className = "kbBlock kb-" + x.type;
      el.innerHTML =
        '<div class="kbHandle"></div><div class="kbContent"></div>';
      blocks.append(el);
    }
    keep.add(el);
    if (blocks.children[i] !== el) {
      if (blocks.moveBefore) blocks.moveBefore(el, blocks.children[i]);
      else blocks.insertBefore(el, blocks.children[i]);
    }
    el.querySelector(".kbHandle").innerHTML =
      '<div draggable="true" data-grip="' +
      esc(x.id) +
      '">' +
      kbButton(
        "block:" + x.id,
        "GripVertical",
        "Opções do bloco ou arraste para mover",
      ) +
      "</div>";
    const c = el.querySelector(".kbContent");
    if (
      x.type === "body" &&
      c.querySelector("iframe")?.dataset.doc === p.docId
    ) {
      c.querySelector(".kbBlockTitle").innerHTML = kbBlockTitle(x);
      return;
    }
    if (["canvas", "journey-flow"].includes(x.type) && c.dataset.signature === JSON.stringify(x))
      return;
    if (x.type === "html" && c.dataset.signature === JSON.stringify(x))
      return;
    if (
      x.type === "hero" &&
      c.dataset.signature === JSON.stringify(x) &&
      c.querySelector("[data-owner9]")?.dataset.owner9 === p.id
    ) {
      syncTitle9(c, p);
      return;
    }
    c.dataset.signature = JSON.stringify(x);
    c.innerHTML = kbContent(x, p);
    if (x.type === "html") kbLoadHtml(c, x.url);
  });
  for (const el of [...blocks.children]) if (!keep.has(el)) el.remove();
  const parent9 = hero ? blocks.querySelector(".kb-hero .kbContent") : heading;
  if (parent9 && !parent9.querySelector("[data-object9]")) {
    const properties = document.createElement("div");
    properties.dataset.object9 = p.id;
    parent9.append(properties);
  }
  if (typeof mount9 === "function") mount9();
  sizeSide9();
  mountFlows();
  const refs = KB.pages.filter(
    (t) =>
      !t.archived &&
      t.blocks.some(
        (x) => ["ref", "embed"].includes(x.type) && x.target === p.id,
      ),
  );
  $("#kbEnd").innerHTML =
    '<div class="kbAdd">' +
    b("kb:add", ic("Plus") + "Adicionar bloco") +
    b("kb:new:" + p.id, ic("FilePlus2") + "Nova subpágina") +
    "</div>" +
    (refs.length
      ? '<div class="kbIncoming">' +
        tag("Referenciada em") +
        refs
          .map((r) => b("kb:go:" + r.id, ic("Link") + esc(r.title)))
          .join("") +
        "</div>"
      : "");
  document
    .querySelectorAll("#kbDesk [data-a]")
    .forEach((el) => (el.dataset.node = el.dataset.a));
  document.title = [...new Set([p.title, D.runtime.label, "Design Lab"])].join(" · ");
  window.adlState = { area: p.area, page: p.id, revision: KB.revision };
}
function refreshPage9() {
  kbRefresh();
}
function kbBlockTitle(x) {
  return x.title
    ? b(
        "kb:editblock:" + x.id,
        "<h2>" + esc(x.title) + "</h2>" + ic("PenTool"),
        "kbTitle",
        "Editar bloco",
      )
    : "";
}
const kbHtmlUrl = (url) => /^\/api\/blob\/[a-f0-9]{64}$/.test(url || "");
async function kbLoadHtml(host, url, { legacy = false } = {}) {
  const frame = host.querySelector(".kbHtmlFrame");
  if (!frame || !(kbHtmlUrl(url) || legacy && /^\/round\/[a-zA-Z0-9_-]+$/.test(url || ""))) return;
  const status = host.querySelector(".kbHtmlStatus");
  try {
    const response = await fetch(url);
    if (!response.ok) throw Error("Arquivo indisponível");
    const html = await response.text();
    if (!frame.isConnected) return;
    const policy = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' blob:; style-src \'unsafe-inline\'; img-src data: blob:; font-src data:; form-action \'none\'; base-uri \'none\'">';
    // The outer frame's restriction is inherited by its descendants. Existing
    // Projeto previews used an extra sandbox when mounted as standalone HTML.
    const content = legacy ? html.replace('sandbox:"allow-scripts",srcDoc:', 'srcDoc:') : html;
    const markup = content.replace(/^\s*<!doctype[^>]*>/i, "");
    const head = /^([\s\S]*?<head\b[^>]*>)/i;
    frame.srcdoc = "<!doctype html>" + (head.test(markup)
      ? markup.replace(head, "$1" + policy)
      : "<head>" + policy + "</head>" + markup);
    status.hidden = true;
    frame.hidden = false;
  } catch {
    status.textContent = "A prévia não abriu. Baixe o arquivo para consultar o HTML.";
  }
}
function kbContent(x, p) {
  const title =
      '<div class="kbBlockTitle">' +
      kbBlockTitle(x) +
      "</div>",
    edit = "kb:editblock:" + x.id;
  switch (x.type) {
    case "embed":
      return title + embed8(kbFind(x.target));
    case "html": {
      if (!kbHtmlUrl(x.url)) return title + text("Arquivo HTML indisponível.");
      const name = x.filename || "exploracao.html";
      return title +
        '<div class="kbHtmlView"><div class="kbHtmlTools"><a href="' + esc(x.url) +
        '?name=' + encodeURIComponent(name) + '">' + ic("Download") + "Baixar HTML</a>" +
        kbButton("fullscreen:" + x.id, "Maximize", "Tela cheia", "kbExpand") +
        kbButton("fullscreen:" + x.id, "X", "Sair da tela cheia", "kbCollapse") + "</div>" +
        '<p class="kbHtmlStatus" role="status">Carregando exploração…</p>' +
        '<iframe class="kbHtmlFrame" hidden sandbox="allow-scripts allow-downloads" title="' +
        esc(x.title || name) + '"></iframe></div>';
    }
    case "canvas":
      return title + canvas8(x);
    case "journey-flow":
      return (x.title ? title : "") + '<div data-flow-key="' + esc(p.id + "/" + x.id) +
        '" data-flow-journey="' + esc(x.journey || "") + '"></div>';
    case "body":
      return (
        title +
        '<iframe class="kbEditor" data-doc="' +
        esc(p.docId) +
        '" title="Documento colaborativo" src="/lab-editor.html?doc=' +
        encodeURIComponent(p.docId) +
        '&compact=1"></iframe>'
      );
    case "hero":
      return (
        '<div class="hero"><div>' +
        pageTitle9(p, true) +
        (x.action ? link("kb:go:" + x.action, "Ler o caderno") : "") +
        "</div><figure>" +
        (x.url
          ? '<img class="print" alt="" src="' + esc(x.url) + '">'
          : art()) +
        "<figcaption>" +
        esc(x.caption) +
        "</figcaption></figure></div>"
      );
    case "brand": {
      const r = lookup(x.round);
      return (
        '<div class="daBrand"><div>' +
        tag("Brandbook · escolha registrada") +
        kbBlockTitle(x) +
        text(x.text) +
        (r
          ? b("open:" + r.id, "Abrir brandbook " + ic("ArrowUpRight"), "solid")
          : "") +
        "</div>" +
        (r ? b("open:" + r.id, thumb(r), "daCover") : "") +
        "</div>"
      );
    }
    case "palette":
      return (
        title +
        '<div class="kbSwatches">' +
        x.colors
          .map((c, i) =>
            b(
              edit,
              '<span style="background:' +
                (/^#[a-f0-9]{6}$/i.test(c) ? c : "#fff") +
                '"></span>' +
                esc(c),
              "",
              "Editar paleta",
            ),
          )
          .join("") +
        "</div>"
      );
    case "children":
      return (
        '<div class="kbChildrenHead">' +
        title +
        kbButton("new:" + p.id, "Plus", "Adicionar subpágina") +
        '</div><div class="kbFilter">' +
        ic("Search") +
        '<input placeholder="Filtrar páginas…" aria-label="Filtrar páginas" oninput="kbList(this)" value="' +
        esc(kbFilter) +
        '">' +
        kbButton(
          "view",
          kbView === "list" ? "LayoutGrid" : "List",
          "Alternar lista e grade",
        ) +
        '</div><div class="kbChildren">' +
        kbListing(p) +
        "</div>"
      );
    case "ref": {
      const q = kbFind(x.target);
      return q && !q.archived
        ? b(
            "kb:go:" + q.id,
            ic("Link") +
              "<span>" +
              tag(kbNames[q.area] + " · " + (q.kind || "Página")) +
              "<strong>" +
              esc(q.title) +
              "</strong><small>" +
              esc(q.summary) +
              "</small></span>" +
              ic("ArrowUpRight"),
            "kbRef",
          )
        : b("kb:trash", ic("Archive") + "Página arquivada");
    }
    case "collection":
      return title + kbCollection(x);
    case "story":
      return rLink(kbFind(LIVE_ID));
    case "text":
      return title + '<div class="kbPlain">' + esc(x.text) + "</div>";
    case "action":
      return row(x.action, x.title, x.text || "", "ArrowUpRight");
    case "image":
      return (
        title +
        '<figure class="kbImage"><img alt="' +
        esc(x.caption) +
        '" src="' +
        esc(x.url) +
        '"><small>' +
        esc(x.caption) +
        "</small></figure>"
      );
    case "link":
      return (
        '<a class="kbLink" target="_blank" rel="noopener noreferrer" href="' +
        esc(/^https?:\/\//.test(x.url) ? x.url : "#") +
        '">' +
        ic("Link") +
        esc(x.title) +
        ic("ArrowUpRight") +
        "</a>"
      );
    default:
      return title;
  }
}
function kbListing(p) {
  const list = kbChildren(p.id).filter((q) =>
    norm([q.title, q.kind, q.summary].join(" ")).includes(norm(kbFilter)),
  );
  return (
    '<div class="kbResults ' +
    kbView +
    '">' +
    list
      .map(
        (q) =>
          '<div class="kbResult" draggable="true" data-pid="' +
          q.id +
          '">' +
          row(
            "kb:go:" + q.id,
            q.title,
            q.summary || q.kind,
            q.icon || "FileText",
          ) +
          kbButton("menu:" + q.id, "Ellipsis", "Opções de " + q.title) +
          "</div>",
      )
      .join("") +
    "</div>" +
    (!list.length
      ? text(
          kbFilter
            ? "Nenhum resultado."
            : "Crie a primeira subpágina nesta seção.",
        )
      : "")
  );
}
function kbList(input) {
  kbFilter = input.value;
  input.closest(".kbContent").querySelector(".kbChildren").innerHTML =
    kbListing(kbPage());
}
function kbField(key, label, val = "", mode = "input", extra = "") {
  return (
    "<label>" +
    esc(label) +
    (mode === "textarea"
      ? '<textarea name="' +
        key +
        '" rows="4" ' +
        extra +
        ">" +
        esc(val) +
        "</textarea>"
      : '<input name="' + key + '" value="' + esc(val) + '" ' + extra + ">") +
    "</label>"
  );
}
function kbSelect(key, label, val, items, form = "") {
  return (
    "<label>" +
    esc(label) +
    '<select name="' +
    key +
    '"' + (form ? ' form="' + esc(form) + '"' : "") + '>' +
    items
      .map(
        ([id, t]) =>
          '<option value="' +
          esc(id) +
          '" ' +
          (id === val ? "selected" : "") +
          ">" +
          esc(t) +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
function kbForm(title, fields, save, submit = "Salvar") {
  panel9(
    title,
    '<form id="kbForm">' +
      fields +
      '<div class="kbSubmit"><button type="submit" class="solid">' +
      esc(submit) +
      "</button>" +
      b("close", "Cancelar") +
      "</div></form>",
  );
  $('#kbForm [data-a="close"]').type = "button";
  $("#kbForm").onsubmit = async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    const btn = e.target.querySelector("[type=submit]");
    btn.disabled = true;
    try {
      await save(data);
    } catch (err) {
      kbFail(err);
    } finally {
      btn.disabled = false;
    }
  };
}
function kbPageForm(p, parent = null, kind = "Nota") {
  function focusTitle() {
    const field = $('#kbPaper [data-field9="title"]');
    if (!field) return;
    field.focus();
    const range = document.createRange();
    range.selectNodeContents(field);
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }
  if (p) {
    if (kbPage().id !== p.id) kbGo(p.id);
    $("#kbDesk").classList.remove("kbShow");
    return focusTitle();
  }
  const id = kbId(),
    area = parent ? kbFind(parent).area : kbArea();
  return kbSave(
    (pages) => {
      pages.push({
        id,
        area,
        parent,
        title: kind === flowKind ? flowKind : "Sem título",
        summary: "",
        kind,
        icon: kind === flowKind ? "Route" : "FileText",
        markdown: "",
        blocks: [{ id: kbId(), type: kind === flowKind ? "journey-flow" : "body", title: "" }],
      });
      if (parent) {
        const owner = pages.find((q) => q.id === parent);
        if (!owner.blocks.some((x) => x.type === "children"))
          owner.blocks.push({
            id: kbId(),
            type: "children",
            title: "Subpáginas",
          });
      }
    },
    () => {
      kbGo(id);
      focusTitle();
    },
  );
}
function kbPageMenu(p) {
  const item = (op, t, i) => row("kb:" + op + ":" + p.id, t, "", i);
  panel9(
    p.title,
    item("edit", "Editar título e descrição", "PenTool") +
      item("new", "Nova subpágina", "FilePlus2") +
      item("move", "Mover para…", "Folder") +
      item("up", "Mover para cima", "ArrowUp") +
      item("down", "Mover para baixo", "ArrowDown") +
      item("copy", "Copiar link", "Link") +
      item("hide", "Arquivar página", "Archive"),
  );
}
function kbMove(p, parent, area, anchor, after) {
  if (parent === p.id || kbParents(kbFind(parent)).some((q) => q.id === p.id))
    return liveNotice("Escolha uma página fora desta ramificação.");
  const family = [
    p,
    ...KB.pages.filter((t) => kbParents(t).some((q) => q.id === p.id)),
  ].map((q) => q.id);
  return kbSave(
    (pages) => {
      const k = pages.findIndex((t) => t.id === p.id),
        [entry] = pages.splice(k, 1);
      entry.parent = parent;
      entry.area = area;
      pages.forEach((t) => {
        if (family.includes(t.id)) t.area = area;
      });
      if (parent) {
        const owner = pages.find((q) => q.id === parent);
        if (!owner.blocks.some((x) => x.type === "children"))
          owner.blocks.push({
            id: kbId(),
            type: "children",
            title: "Subpáginas",
          });
      }
      if (anchor)
        pages.splice(
          pages.findIndex((t) => t.id === anchor) + (after ? 1 : 0),
          0,
          entry,
        );
      else pages.push(entry);
    },
    () => {
      if (parent) kbOpen.add(parent);
      if (family.includes(pos.kb) && area !== kbArea()) kbGo(pos.kb, false);
      else kbRefresh();
    },
  );
}
function kbShift(p, dir) {
  const sib = kbChildren(p.parent, p.area),
    a = sib[sib.indexOf(p) + dir];
  if (a) return kbMove(p, p.parent, p.area, a.id, dir > 0);
  liveNotice("A página já está no limite da seção.");
}
function kbMoveForm(p) {
  const options = Object.entries(kbNames)
    .filter(([key]) => key !== "records")
    .flatMap(([a, n]) => [
      ["@" + a, n + " · raiz"],
      ...KB.pages
        .filter(
          (q) =>
            q.area === a &&
            !q.archived &&
            q.id !== p.id &&
            !kbParents(q).includes(p),
        )
        .map((q) => [q.id, n + " / " + q.title]),
    ]);
  kbForm(
    "Mover página",
    text(p.title) +
      kbSelect("dest", "Destino", p.parent || "@" + p.area, options),
    ({ dest }) =>
      kbMove(
        p,
        dest.startsWith("@") ? null : dest,
        kbFind(dest)?.area || dest.slice(1),
      ),
    "Mover",
  );
}
function kbArchive(p, archive) {
  const current = kbPage();
  return kbSave(
    (pages) => {
      for (const t of pages) {
        if (t.id === p.id || kbParents(t).includes(p)) {
          if (archive && !t.archived) {
            t.archived = true;
            t.archivedBy = p.id;
          }
          if (!archive && t.archivedBy === p.id) {
            t.archived = false;
            delete t.archivedBy;
          }
        }
      }
      if (!archive)
        for (const a of kbParents(p)) {
          const owner = pages.find((t) => t.id === a.id);
          owner.archived = false;
          delete owner.archivedBy;
        }
    },
    () => {
      if (!archive) kbGo(p.id);
      else if (current === p || kbParents(current).includes(p)) {
        pos.kb = null;
        render();
      } else kbRefresh();
    },
  );
}
function kbSearch() {
  const rows = (hits = []) =>
    KB.pages
      .filter(
        (p) =>
          !p.archived &&
          (hits.includes(p.docId) ||
            norm(
              [
                p.title,
                p.summary,
                p.kind,
                ...p.blocks.map((t) => t.text || ""),
              ].join(" "),
            ).includes(norm($("#kbQ").value))),
      )
      .slice(0, 80)
      .map((p) =>
        row(
          "kb:go:" + p.id,
          p.title,
          kbNames[p.area] + " · " + p.kind,
          p.icon || "FileText",
        ),
      )
      .join("") || text("Nenhuma página encontrada.");
  panel9(
    "Buscar nas três áreas",
    '<input id="kbQ" type="search" placeholder="Título, tipo ou trecho do documento"><div id="kbHits"></div>',
  );
  let pause;
  const input = $("#kbQ");
  input.oninput = () => {
    const q = input.value.trim();
    clearTimeout(pause);
    $("#kbHits").innerHTML = rows();
    if (q.length > 1)
      pause = setTimeout(async () => {
        try {
          const r = await fetch("/api/search?q=" + encodeURIComponent(q));
          const hits = await r.json();
          if (r.ok && $("#kbQ") === input && input.value.trim() === q)
            $("#kbHits").innerHTML = rows(hits.map((t) => t.id));
        } catch {}
      }, 220);
  };
  input.oninput();
}
function kbShiftBlock(id, target, after) {
  return kbSave((pages, p) => {
    const blocks = p.blocks,
      [entry] = blocks.splice(
        blocks.findIndex((t) => t.id === id),
        1,
      );
    blocks.splice(
      blocks.findIndex((t) => t.id === target) + (after ? 1 : 0),
      0,
      entry,
    );
  });
}
async function kbFullscreen(id) {
  const block = [...document.querySelectorAll("#kbBlocks > .kb-html")].find(el => el.dataset.block === id);
  const view = block?.querySelector(".kbHtmlView");
  if (!view) return;
  if (document.fullscreenElement === view) return document.exitFullscreen();
  if (view.classList.contains("kbExpanded")) return view.classList.remove("kbExpanded");
  try {
    await view.requestFullscreen();
  } catch {
    view.classList.add("kbExpanded");
  }
}
document.addEventListener("keydown", e => {
  if (e.key === "Escape") $(".kbHtmlView.kbExpanded")?.classList.remove("kbExpanded");
});
window.addEventListener("blur", () => {
  if (document.activeElement?.matches("iframe")) $("dialog[open]:has(.kbBlockTools)")?.close();
});
function kbBlocksMenu(x, confirming = false) {
  const page = kbPage(), blocks = page.blocks, index = blocks.indexOf(x);
  const item = (op, icon, name) => b(op, ic(icon) + "<span>" + esc(name) + "</span>");
  const action = (op, icon, name) => item("kb:" + op + ":" + x.id, icon, name);
  const tools = confirming
    ? action("drop", "Check", "Confirmar remoção da página") + action("block", "X", "Cancelar remoção")
    : action("comment", "MessageCircle", "Comentar bloco") +
      item("connect9:" + page.id + ":" + x.id, "Link", "Conectar bloco") +
      (x.type === "collection" ? item("rec:db-" + x.source, "Database", "Abrir base") : "") +
      action("editblock", "PenTool", "Editar bloco") +
      (index > 0 ? action("earlier", "ArrowUp", "Mover para cima") : "") +
      (index < blocks.length - 1 ? action("later", "ArrowDown", "Mover para baixo") : "") +
      action("add", "Plus", "Inserir abaixo") +
      action("remove", "Trash2", "Remover bloco");
  const grip = [...document.querySelectorAll("#kbBlocks [data-grip]")].find(el => el.dataset.grip === x.id);
  const rect = grip?.getBoundingClientRect() || anchor9;
  panel9(kbKind[x.type], '<div class="kbBlockTools" role="group" aria-label="Ações do bloco">' + tools + '</div>');
  const d = $("dialog");
  if (rect) {
    const left = Math.max(8, rect.right + 4);
    d.style.setProperty("--x9", Math.min(innerWidth - d.offsetWidth - 8, left) + "px");
    d.style.setProperty("--y9", Math.max(8, Math.min(innerHeight - d.offsetHeight - 8, rect.top - 4)) + "px");
  }
  d.querySelector(confirming ? ".kbBlockTools button:last-child" : ".kbBlockTools button").focus({preventScroll:true});
}
function kbAdd(after) {
  const p = kbPage();
  panel9(
    "Adicionar bloco",
    Object.entries(kbKind)
      .filter(
        ([type]) =>
          type !== "html" &&
          (!["hero", "story", "children", "body"].includes(type) ||
            !p.blocks.some((x) => x.type === type)),
      )
      .map(([k, n]) =>
        row(
          "kb:insert:" + k + ":" + (after || ""),
          k === "body" ? "Recolocar documento" : n,
          "",
          {
            body: "FileText",
            embed: "FileText",
            canvas: "Layers",
            "journey-flow": "Route",
            ref: "Link",
            image: "Image",
            palette: "Palette",
            collection: "LayoutGrid",
            brand: "BookOpen",
            children: "Folder",
            story: "Layers",
            text: "FileText",
            link: "ArrowUpRight",
            action: "Route",
          }[k],
        ),
      )
      .join(""),
  );
}
function kbBlockForm(x, insert = false, after = "") {
  const type = x.type;
  let fields = ["hero", "ref", "story"].includes(type)
    ? ""
    : kbField("title", "Título do bloco", x.title);
  const allPages = KB.pages
    .filter((q) => !q.archived && q.id !== kbPage().id)
    .map((q) => [
      q.id,
      (q.area === "records" ? q.kind : kbNames[q.area]) + " / " + q.title,
    ]);
  if (type === "journey-flow")
    fields += kbSelect("journey", "Jornada inicial", x.journey, [
      ["", "Todas as jornadas"],
      ...nativePlanData().journeys.map(({ record }) => [record.id, record.title]),
    ]);
  if (type === "canvas")
    fields += kbSelect("mode", "Visualização", x.mode, [
      ["stories", "Story map"],
      ["camadas", "Camadas"],
    ]);
  if (type === "hero")
    fields =
      kbField("caption", "Legenda da ilustração", x.caption) +
      kbSelect("action", "Abrir pelo destaque", x.action, [
        ["", "Sem link"],
        ...allPages,
      ]);
  if (type === "ref" || type === "embed")
    fields =
      '<label>Filtrar por título ou tipo<input type="search" placeholder="Buscar entre páginas e registros" oninput="filter8(this)"></label>' +
      kbSelect("target", "Página vinculada", x.target, allPages) +
      text(
        type === "embed"
          ? "Edite o texto aqui ou na origem. A conversa acompanha o documento."
          : "O título e a descrição acompanham a página de origem.",
      );
  if (type === "story")
    fields = text(
      "Visualizar narrativas no mapa · ficha compartilhada de Ana e Léo.",
    );
  if (type === "text" || type === "brand" || type === "action")
    fields += kbField("text", "Texto", x.text, "textarea");
  if (type === "brand")
    fields += kbSelect(
      "round",
      "Rodada em destaque",
      x.round,
      R.map((r) => [r.id, r.title]),
    );
  if (type === "palette")
    fields += kbField(
      "colors",
      "Cores hexadecimais, separadas por espaço",
      (x.colors || ["#193c32", "#faf9f4", "#aa4727"]).join(" "),
      "textarea",
    );
  if (type === "link")
    fields += kbField(
      "url",
      "Endereço",
      x.url,
      "input",
      'required placeholder="https://…"',
    );
  if (type === "image")
    fields =
      kbField("title", "Título", x.title) +
      kbField("caption", "Legenda", x.caption);
  if (type === "image" || type === "hero")
    fields +=
      '<label>Imagem do computador<input name="file" accept="image/png,image/jpeg,image/webp" type="file"></label>' +
      kbField(
        "url",
        type === "hero"
          ? "Imagem da capa · opcional"
          : "Ou imagem local do acervo",
        x.url,
      );
  if (type === "collection")
    fields += kbSelect("source", "Fonte", x.source, Object.entries(kbSrc));
  if (type === "action")
    fields += kbSelect("action", "Abrir", x.action, [
      ...new Map(
        [
          [x.action, x.action],
          ["map", "Mapa"],
          ["board", "Mesa"],
          ["build", "Archify"],
          ["library", "Acervo"],
          ["studio", "Estúdio"],
          ["biblioteca", "Biblioteca"],
          ["design", "Design"],
        ].filter((t) => t[0]),
      ).entries(),
    ]);
  kbForm(
    (insert ? "Adicionar · " : "Editar · ") + kbKind[type],
    fields,
    async (data) => {
      if (data.file?.size) {
        const file = data.file;
        if (
          !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
          file.size > 12 * 1024 * 1024
        )
          throw Error("Use um PNG, JPEG ou WebP de até 12 MB.");
        const key = Array.from(
          new Uint8Array(
            await crypto.subtle.digest("SHA-256", await file.arrayBuffer()),
          ),
          (x) => x.toString(16).padStart(2, "0"),
        ).join("");
        const res = await fetch("/api/blob/" + key, {
          method: "PUT",
          body: file,
          headers: { "Content-Type": file.type },
        });
        if (!res.ok) throw Error("Não foi possível gravar a imagem.");
        data.url = "/api/blob/" + key;
      }
      delete data.file;
      if (type === "image" && !data.url) throw Error("Escolha uma imagem.");
      if (
        (type === "image" || type === "hero") &&
        data.url &&
        !/^\/(img\/[a-f0-9]+\.(png|jpe?g|webp)|api\/blob\/[a-f0-9]{64})$/.test(
          data.url,
        )
      )
        throw Error(
          "Use um arquivo do computador ou uma imagem local do acervo.",
        );

      if (type === "palette") {
        data.colors = data.colors.trim().split(/[ ,;\n]+/);
        if (!data.colors.every((c) => /^#[A-Fa-f0-9]{6}$/.test(c)))
          throw Error("Use cores com seis dígitos, como #193c32.");
      }
      if (
        type === "link" &&
        data.url &&
        !/^https?:\/\//.test(data.url) &&
        !/^\/img\/[a-f0-9]+\.(png|jpe?g|webp)$/.test(data.url)
      )
        throw Error("Use um endereço http ou https.");
      if (type === "collection" && data.source !== x.source)
        Object.assign(data, { items: null, overrides: {} });
      if (!insert) return kbPatchBlock(x.id, data);
      return kbSave(
        (pages, p) => {
          p.blocks.splice(
            after
              ? p.blocks.findIndex((t) => t.id === after) + 1
              : p.blocks.length,
            0,
            { ...x, ...data },
          );
        },
        () => {
          kbRefresh();
          document
            .querySelector('[data-block="' + x.id + '"]')
            ?.scrollIntoView({ block: "center" });
        },
      );
    },
    insert ? "Inserir" : "Salvar",
  );
}
async function kbVersions() {
  const p = kbPage(),
    { versions } = await kbApi("/" + p.id + "/versions");
  panel9(
    "Histórico da página",
    b("kb:snapshot", ic("Plus") + "Salvar versão atual", "solid") +
      text(
        "Guarde o texto e a composição desta página. O conteúdo das referências continua ligado à origem.",
      ) +
      versions
        .map((v) =>
          row(
            "kb:restore:" + v.id,
            v.label,
            v.author + " · " + new Date(v.at).toLocaleString("pt-BR"),
            "History",
          ),
        )
        .join("") +
      '<section class="audit-history-section"><h3>Autoria e atividade</h3>' +
      auditActivitySlot() + '</section>',
  );
  auditActivities($("dialog"), p);
}
async function kbAction(op, key, extra) {
  if (
    ["insert", "menu", "move", "edit", "new", "newtype", "editblock", "versions"].includes(
      op,
    ) &&
    !kbBusy
  ) {
    try {
      const now = await kbApi();
      if (now.revision > KB.revision) {
        KB = now;
        project8();
        kbRefresh();
      }
    } catch (e) {
      return kbFail(e);
    }
  }
  const p = kbPage(),
    q = kbFind(key),
    x = p?.blocks.find((t) => t.id === key);
  switch (op) {
    case "comment":
      return talk8(p, key || "", x?.title || "");
    case "go":
      return kbGo(key);
    case "side":
      if ($("#kbDesk").classList.contains("kbFlowPage")) $("#kbDesk").classList.toggle("kbShow");
      else if (innerWidth <= 820) $("#kbDesk").classList.toggle("kbShow");
      else {
        kbClosed = !kbClosed;
        $("#kbDesk").classList.toggle("kbClosed", kbClosed);
      }
      return;
    case "arrange":
      kbEdit = !kbEdit;
      return kbRefresh();
    case "fold":
      kbOpen.has(key) ? kbOpen.delete(key) : kbOpen.add(key);
      $("#kbSide").innerHTML = kbSide();
      return;
    case "view":
      kbView = kbView === "list" ? "grid" : "list";
      return kbRefresh();
    case "menu":
      return kbPageMenu(q);
    case "new":
      return panel9(key ? "Nova subpágina" : "Nova página",
        row("kb:newtype:note:" + (key || ""), "Nota", "", "FileText") +
        row("kb:newtype:flow:" + (key || ""), flowKind, "", "Route"));
    case "newtype":
      if ($("dialog").open) $("dialog").close();
      return kbPageForm(null, extra || null, key === "flow" ? flowKind : "Nota");
    case "edit":
      return kbPageForm(q);
    case "up":
    case "down":
      return kbShift(q, op === "up" ? -1 : 1);
    case "move":
      return kbMoveForm(q);
    case "hide":
      return panel9(
        "Arquivar página?",
        text(
          "A página e suas subpáginas poderão ser recuperadas em Arquivadas.",
        ) + b("kb:archive:" + key, "Arquivar", "solid"),
      );
    case "archive":
    case "unarchive":
      return kbArchive(q, op === "archive");
    case "trash":
      return panel9(
        "Páginas arquivadas",
        KB.pages
          .filter((t) => t.archived && t.archivedBy === t.id)
          .map((t) =>
            row(
              "kb:unarchive:" + t.id,
              t.title,
              "Restaurar em " + kbNames[t.area],
              "ArchiveRestore",
            ),
          )
          .join("") || text("Nenhuma página arquivada."),
      );
    case "copy":
      return navigator.clipboard
        .writeText(location.origin + "/#p/" + key)
        .then(() => liveNotice("Link copiado."))
        .catch(() =>
          panel9("Link da página", text(location.origin + "/#p/" + key)),
        );
    case "search":
      return kbSearch();
    case "fullscreen":
      return kbFullscreen(key);
    case "block":
      return kbBlocksMenu(x);
    case "earlier":
    case "later": {
      const next = p.blocks[p.blocks.indexOf(x) + (op === "later" ? 1 : -1)];
      return next
        ? kbShiftBlock(key, next.id, op === "later")
        : liveNotice("O bloco já está no limite da página.");
    }
    case "add":
      return kbAdd(key);
    case "insert":
      if (key === "body") return kbSave((_, page) => {
        if (page.blocks.some(t => t.type === "body")) return;
        const at = page.blocks.findIndex(t => t.id === extra);
        page.blocks.splice(at < 0 ? page.blocks.length : at + 1, 0,
          page.detachedBody || {type:"body", title:"", id:kbId()});
        delete page.detachedBody;
      });
      return kbBlockForm(
        { type: key, title: kbKind[key], id: kbId() },
        true,
        extra,
      );
    case "editblock":
      return kbBlockForm(x);
    case "remove":
      return kbBlocksMenu(x, true);
    case "drop":
      return kbSave((_, page) => {
        if (x.type === "body") page.detachedBody = x;
        page.blocks = page.blocks.filter(t => t.id !== key);
      });
    case "versions":
      return kbVersions().catch(kbFail);
    case "snapshot":
      return kbForm(
        "Salvar versão",
        kbField(
          "label",
          "Nome da versão",
          "Versão de " + new Date().toLocaleDateString("pt-BR"),
        ),
        async (data) => {
          await kbApi("/" + p.id + "/snapshot", {
            revision: KB.revision,
            ...data,
          });
          $("dialog").close();
          return kbVersions();
        },
      );
    case "restore":
      return panel9(
        "Restaurar versão?",
        text(
          "O Lab guarda uma cópia da versão atual antes de restaurar o conteúdo. A página permanece na mesma pasta.",
        ) + b("kb:recover:" + key, "Restaurar", "solid"),
      );
    case "recover":
      return kbApi("/" + p.id + "/restore", {
        revision: KB.revision,
        versionId: key,
      })
        .then((state) => {
          KB = state;
          project8();
          render();
          liveNotice("Versão restaurada.");
        })
        .catch(kbFail);
  }
}
function kbKeys(e) {
  if ((e.metaKey || e.ctrlKey) && e.key === "k") {
    e.preventDefault();
    kbSearch();
    return true;
  }
  if (e.key === "Escape" && kbEdit) {
    kbAction("arrange");
    return true;
  }
  return false;
}
document.addEventListener("dragstart", (e) => {
  const t = e.target.closest("[data-pid],[data-grip]");
  if (!t) return;
  kbDrag = { page: t.dataset.pid, block: t.dataset.grip };
  e.dataTransfer.setData("text/plain", kbDrag.page || kbDrag.block);
});
function kbCleanDrag() {
  document
    .querySelectorAll(".kbBefore,.kbAfter,.kbInside")
    .forEach((t) => t.classList.remove("kbBefore", "kbAfter", "kbInside"));
}
function kbTarget(e) {
  if (!kbDrag) return;
  kbCleanDrag();
  const t = e.target.closest(kbDrag.page ? "[data-pid]" : "[data-block]");
  if (
    !t ||
    (t.dataset.pid === kbDrag.page && kbDrag.page) ||
    (t.dataset.block === kbDrag.block && kbDrag.block)
  )
    return;
  const r = t.getBoundingClientRect(),
    pct = (e.clientY - r.top) / r.height;
  const inside = kbDrag.page && pct > 0.3 && pct < 0.7;
  t.classList.add(inside ? "kbInside" : pct < 0.5 ? "kbBefore" : "kbAfter");
  e.preventDefault();
  return { t, inside, after: pct >= 0.5 };
}
document.addEventListener("dragover", kbTarget);
document.addEventListener("drop", (e) => {
  const dest = kbTarget(e);
  if (!dest) return;
  const { t, inside, after } = dest;
  if (kbDrag.block) kbShiftBlock(kbDrag.block, t.dataset.block, after);
  else {
    const q = kbFind(t.dataset.pid);
    kbMove(
      kbFind(kbDrag.page),
      inside ? q.id : q.parent,
      q.area,
      inside ? null : q.id,
      after,
    );
  }
  kbCleanDrag();
  kbDrag = null;
});
document.addEventListener("dragend", () => {
  kbDrag = null;
  kbCleanDrag();
});
window.addEventListener("message", (e) => {
  if (
    e.origin !== location.origin ||
    e.data?.type !== "lab-editor" ||
    e.data.event !== "ready"
  )
    return;
  const frame = $(".kbEditor");
  if (!frame || frame.contentWindow !== e.source) return;
  const doc = frame.contentDocument;
  const style = doc.createElement("style");
  style.textContent =
    "html body,#root {background:#faf9f4!important} #root affine-editor-container{--affine-editor-side-padding:2px!important}";
  doc.head.append(style);
  const el =
    doc.querySelector("affine-note") ||
    doc.querySelector(".affine-note-block-container");
  if (el) {
    new ResizeObserver(() => {
      frame.style.height =
        Math.min(1350, Math.max(235, el.offsetHeight + 100)) + "px";
    }).observe(el);
  }
});
window.addEventListener("adl:restore", (e) => {
  if (kbFind(e.detail?.page)) kbGo(e.detail.page);
});

function sizeSide9() {
  const side = $("#kbSide");
  if (!side || innerWidth <= 820) return;
  const h = Math.max(0, $("header").getBoundingClientRect().bottom);
  side.style.setProperty("--head9", h + "px");
}
window.addEventListener("scroll", sizeSide9, { passive: true });
window.addEventListener("resize", sizeSide9);
const kinds9 = {
  FileText: "Página",
  NotebookPen: "Pesquisa",
  Layers: "Camadas",
  Palette: "Paleta",
  BookOpen: "Livro",
  Compass: "Bússola",
  Route: "Jornada",
  Link: "Link",
  Folder: "Pasta",
  Image: "Imagem",
  GitBranch: "Arquitetura",
  Star: "Estrela",
  MessageCircle: "Conversa",
  Target: "Alvo",
  Lightbulb: "Ideia",
  ScanEye: "Revisão",
};
function pageTitle9(p, hero) {
  const edit = (k, t, placeholder) =>
    '<span contenteditable="plaintext-only" role="textbox" data-field9="' +
    k +
    '" aria-label="' +
    t +
    '" data-placeholder="' +
    placeholder +
    '">' +
    esc(p[k]) +
    "</span>";
  return (
    '<div class="' +
    (hero ? "cover9" : "kbHeading") +
    '" data-owner9="' +
    esc(p.id) +
    '"><div class="eyebrow meta9"><button class="icon9" title="Alterar ícone" aria-label="Alterar ícone">' +
    ic(p.icon || "FileText") +
    "</button>" +
    (hero || kbNames[p.area] === p.kind
      ? ""
      : esc(kbNames[p.area]) + "<i>/</i>") +
    edit("kind", "Tipo", "Página") +
    '<small role="status"></small></div><h1>' +
    edit("title", "Título", "Sem título") +
    (hero ? "." : "") +
    '</h1><p class="' +
    (hero ? "lead" : "") +
    '">' +
    edit("summary", "Descrição curta", "Adicionar descrição…") +
    "</p></div>"
  );
}
function syncTitle9(parent, p) {
  const box = parent.querySelector("[data-owner9]");
  if (!box) return;
  box.querySelectorAll("[data-field9]").forEach((field) => {
    if (
      document.activeElement !== field &&
      !field.pending9 &&
      field.textContent !== (p[field.dataset.field9] || "")
    )
      field.textContent = p[field.dataset.field9] || "";
  });
  box.querySelector(".icon9").innerHTML = ic(p.icon || "FileText");
}
function fieldTask9(el) {
  return "heading:" + el.closest("[data-owner9]").dataset.owner9 + ":" + el.dataset.field9;
}
async function saveField9(el) {
  clearTimeout(el.timer9);
  const owner = el.closest("[data-owner9]"),
    id = owner.dataset.owner9,
    key = el.dataset.field9;
  let value = el.innerText.trim();
  if (!value && key !== "summary") {
    if (document.activeElement === el) return;
    value = kbFind(id)[key] || "Sem título";
    el.textContent = value;
  }
  const status = owner.querySelector("[role=status]");
  if (value === el.sent9) return;
  if (!el.pending9 && value === (kbFind(id)[key] || "")) {
    window.adlTabPending?.(fieldTask9(el));
    return;
  }
  el.sent9 = value;
  el.pending9 = true;
  status.textContent = "Salvando…";
  const expected = el.before9;
  el.before9 = { [key]: value };
  const ok = await patch9(id, { [key]: value }, expected).catch(() => false);
  if (el.sent9 !== value) return;
  el.pending9 = false;
  delete el.sent9;
  status.textContent = ok === false ? "Não salvo" : "";
  if (el.innerText.trim() === value)
    window.adlTabPending?.(fieldTask9(el), ok === false ? "O cabeçalho da página não foi salvo. Revise a alteração nesta aba." : "");
}
document.addEventListener("focusin", (e) => {
  const t = e.target.closest("[data-field9]");
  if (t && !t.pending9) {
    const id = t.closest("[data-owner9]").dataset.owner9;
    t.before9 = kbFind(id);
  }
});
document.addEventListener("input", (e) => {
  const t = e.target.closest("[data-field9]");
  if (!t) return;
  window.adlTabPending?.(fieldTask9(t), "Aguarde o salvamento do cabeçalho da página.");
  if (e.isComposing) return;
  clearTimeout(t.timer9);
  t.timer9 = setTimeout(() => saveField9(t), 390);
});
document.addEventListener("focusout", (e) => {
  const t = e.target.closest("[data-field9]");
  if (t) saveField9(t);
});
document.addEventListener(
  "keydown",
  (e) => {
    const t = e.target.closest("[data-field9]");
    if (!t) return;
    e.stopImmediatePropagation();
    if (e.isComposing) return;
    if (e.key === "Escape" || (e.key === "Enter" && !e.shiftKey)) {
      e.preventDefault();
      t.blur();
    }
  },
  true,
);
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".icon9");
  if (!btn) return;
  const id = btn.closest("[data-owner9]").dataset.owner9;
  panel9(
    "Ícone",
    '<div class="icons9">' +
      Object.entries(kinds9)
        .filter(([k]) => D.icons[k])
        .map(
          ([k, n]) =>
            '<button data-icon9="' +
            k +
            '" title="' +
            n +
            '" aria-label="' +
            n +
            '">' +
            ic(k) +
            "</button>",
        )
        .join("") +
      "</div>",
  );
  $(".icons9").onclick = (ev) => {
    const icon = ev.target.closest("[data-icon9]")?.dataset.icon9;
    if (icon) {
      $("dialog").close();
      patch9(id, { icon });
    }
  };
});
let anchor9 = null;
document.addEventListener(
  "click",
  (e) => {
    const el = e.target.closest("[data-a],.icon9");
    if (el) anchor9 = el.getBoundingClientRect();
  },
  true,
);
function panel9(title, content) {
  const d = $("dialog");
  if (d.open) d.close();
  d.innerHTML =
    '<div class="heading">' +
    h(title) +
    b("close", ic("X"), "", "Fechar") +
    "</div>" +
    content;
  d.classList.remove("sideMenu9");
  d.classList.add("panel9");
  d.show();
  d.scrollTop = 0;
  const r = anchor9 || {
    left: innerWidth - 28,
    top: 25,
    bottom: 25,
    right: innerWidth - 20,
  };
  const x = Math.min(
    innerWidth - d.offsetWidth - 12,
    Math.max(12, r.left < innerWidth / 2 ? r.left : r.right - d.offsetWidth),
  );
  const y =
    r.bottom + d.offsetHeight + 18 < innerHeight
      ? r.bottom + 6
      : Math.max(
          12,
          Math.min(
            innerHeight - d.offsetHeight - 12,
            r.top - d.offsetHeight - 6,
          ),
        );
  const originX = Math.max(0, Math.min(d.offsetWidth, (r.left + r.right) / 2 - x));
  d.style.transformOrigin = originX + "px " + (y >= r.bottom ? "top" : "bottom");
  d.style.setProperty("--x9", x + "px");
  d.style.setProperty("--y9", y + "px");
  d.querySelector("input,textarea")?.focus({ preventScroll: true });
}
document.querySelector("dialog").addEventListener("close", (e) => {
  if (!e.target.open || e.target.matches(":modal"))
    e.target.classList.remove("panel9");
});
document.addEventListener(
  "pointerdown",
  (e) => {
    const d = $("dialog.panel9[open]");
    if (d && !d.contains(e.target)) d.close();
  },
  true,
);
document.addEventListener(
  "keydown",
  (e) => {
    const d = $("dialog.panel9[open]");
    if (e.key === "Escape" && d) {
      e.stopImmediatePropagation();
      e.preventDefault();
      d.close();
    }
  },
  true,
);
