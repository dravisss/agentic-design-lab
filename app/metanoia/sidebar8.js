// The tree is a projection of the document graph. Favorites belong to the
// Metanoia user. Reading history and expanded sections belong to this browser.
(() => {
  const storage = `${labEdition.legacyId}.viii.recent`;
  let recent = [];
  try {
    recent = JSON.parse(labStorage.getItem(storage) || "[]").filter(
      (id) => typeof id === "string",
    );
  } catch {
    recent = [];
  }
  const favorites = new Set(),
    expanded = new Set();
  let loaded = false,
    lastArea = "",
    loading = false;
  const areas = ["product", "design", "library"];
  const star =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.65" aria-hidden="true"><path d="m12 2 3.1 6.4 7 1-5.05 4.95 1.2 7L12 18l-6.25 3.35 1.2-7L1.9 9.4l7-1Z"/></svg>';
  const arch =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.65" aria-hidden="true"><path d="M4 9v12h16V9M2 3h20v6H2zM9 13h6"/></svg>';
  function redraw() {
    const side = $("#kbSide");
    if (!side || kbDrag) return;
    const y = side.scrollTop;
    side.innerHTML = kbSide();
    side.scrollTop = y;
  }
  async function sync() {
    if (loading) return;
    loading = true;
    try {
      const response = await fetch("/api/docs", { cache: "no-store" });
      if (!response.ok) return;
      const docs = await response.json();
      favorites.clear();
      docs.filter((d) => d.favorite).forEach((d) => favorites.add(d.id));
      loaded = true;
      redraw();
    } catch {
    } finally {
      loading = false;
    }
  }
  window.addEventListener("focus", () => {
    if ($("#kbSide")) sync();
  });
  const control = (id, label, inner, cls = "", attr = "") =>
    '<button class="' +
    cls +
    '" data-s8="' +
    esc(id) +
    '" aria-label="' +
    esc(label) +
    '" title="' +
    esc(label) +
    '" ' +
    attr +
    ">" +
    inner +
    "</button>";
  const saveButton = (p) => {
    const on = favorites.has(p.docId);
    return control(
      "star:" + p.id,
      (on ? "Remover dos favoritos" : "Adicionar aos favoritos") +
        " · " +
        p.title,
      star,
      "s8Star",
      "aria-pressed=" + on,
    );
  };
  function node(p, depth = 0, alias = false) {
    const children = alias ? [] : kbChildren(p.id, p.area);
    const active = kbPage()?.id === p.id;
    const toggle = children.length
      ? kbButton(
          "fold:" + p.id,
          kbOpen.has(p.id) ? "ChevronDown" : "ChevronRight",
          "Expandir ou recolher " + p.title,
          "kbFold",
        )
      : "<i></i>";
    const title = b(
      "kb:go:" + p.id,
      (ic(p.icon) || ic("FileText")) +
        "<span>" +
        esc(p.title) +
        "</span>" +
        (children.length ? "<small>" + children.length + "</small>" : ""),
      "kbGo",
      p.title,
    );
    const attrs = alias ? "" : 'draggable="true" data-pid="' + esc(p.id) + '"';
    return (
      '<div class="kbBranch" data-page="' +
      esc(p.id) +
      '"><div class="kbLeaf ' +
      (active ? "current" : "") +
      '" style="--depth:' +
      Math.min(depth, 6) +
      '" ' +
      attrs +
      ">" +
      toggle +
      title +
      saveButton(p) +
      (alias
        ? ""
        : kbButton(
            "menu:" + p.id,
            "Ellipsis",
            "Organizar " + p.title,
            "kbLeafMore",
          )) +
      "</div>" +
      (children.length && kbOpen.has(p.id)
        ? '<div class="s8Nest">' +
          children.map((c) => node(c, depth + 1)).join("") +
          "</div>"
        : "") +
      "</div>"
    );
  }
  function group(id, label, icon, body, actions = "", current = false) {
    const open = expanded.has(id);
    return (
      '<div class="s8Group ' +
      (current ? "s8Current" : "") +
      '"><div class="s8GroupBar">' +
      control(
        "toggle:" + id,
        label,
        icon +
          "<span>" +
          label +
          "</span>" +
          ic(open ? "ChevronDown" : "ChevronRight"),
        "s8GroupToggle",
        "aria-expanded=" + open,
      ) +
      actions +
      "</div>" +
      (open ? body() : "") +
      "</div>"
    );
  }
  kbSide = function () {
    const p = kbPage(),
      area = kbArea();
    if (!loaded && !loading) sync();
    if (p && recent[0] !== p.id) {
      recent = [p.id, ...recent.filter((id) => id !== p.id)].slice(0, 10);
      try {
        labStorage.setItem(storage, JSON.stringify(recent));
      } catch {}
    }
    if (area !== lastArea) {
      if (lastArea) expanded.delete(lastArea);
      expanded.add(area);
      lastArea = area;
    }
    const usable = (p) => p && !p.archived && areas.includes(p.area);
    const fav = KB.pages.filter((p) => usable(p) && favorites.has(p.docId));
    const flow = KB.pages.find((page) => usable(page) && page.kind === flowKind);
    const list = (pages, empty) => () =>
      pages.map((p) => node(p, 0, true)).join("") ||
      '<p class="s8Hint">' + empty + "</p>";
    const links = areas
      .map((a) =>
        group(
          a,
          kbNames[a],
          ic(
            {
              product: "NotebookPen",
              library: "LibraryBig",
              design: "Palette",
            }[a],
          ),
          () =>
            '<div class="kbTree">' +
            kbChildren(null, a)
              .map((q) => node(q))
              .join("") +
            "</div>",
          a === area
            ? kbButton("new", "Plus", "Nova página em " + kbNames[a])
            : "",
          a === area,
        ),
      )
      .join("");
    return (
      '<div class="kbSideHead"><h2>' +
      esc(kbNames[area] || D.runtime.label) +
      "</h2>" +
      (p ? saveButton(p) : "") +
      kbButton("side", "X", "Fechar navegação", "kbHideMobile") +
      "</div>" +
      b(
        "kb:search",
        ic("Search") + "Buscar páginas<kbd>⌘ K</kbd>",
        "s8Search",
      ) +
      group(
        "fav",
        "Favoritos",
        star,
        list(fav, "Use a estrela para guardar uma página aqui."),
      ) +
      group(
        "recent",
        "Recentes",
        ic("Clock"),
        list(
          recent.map(kbFind).filter(usable),
          "Abra uma página para começar.",
        ),
      ) +
      '<div class="s8Label">Páginas</div>' +
      links +
      '<div class="s8Label">Visões do produto</div>' +
      '<a class="s8View" href="#stories">' +
      ic("PanelsTopLeft") +
      "Story map" +
      ic("ArrowUpRight") +
      '</a><a class="s8View" href="#camadas">' +
      ic("Layers") +
      "Camadas" +
      ic("ArrowUpRight") +
      "</a>" +
      (flow ? '<a class="s8View" href="#p/' + encodeURIComponent(flow.id) + '"' +
        (p?.id === flow.id ? ' aria-current="page"' : '') + '>' + ic("Route") +
        'Fluxo de jornadas' + ic("ArrowUpRight") + '</a>' : '') +
      '<div class="kbBottom">' +
      b("kb:trash", arch + "Arquivadas") +
      "</div>"
    );
  };
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-s8]");
    if (!btn) return;
    const [cmd, id] = btn.dataset.s8.split(":");
    if (cmd === "toggle") {
      if (expanded.has(id)) expanded.delete(id);
      else expanded.add(id);
      redraw();
    } else if (cmd === "star") {
      const p = kbFind(id);
      if (!p || btn.disabled) return;
      btn.disabled = true;
      const favorite = !favorites.has(p.docId);
      try {
        const res = await fetch("/api/docs/" + p.docId + "/favorite", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ favorite }),
        });
        if (!res.ok) throw Error();
        if (favorite) {
          favorites.add(p.docId);
          expanded.add("fav");
        } else favorites.delete(p.docId);
        redraw();
      } catch {
        btn.disabled = false;
        liveNotice("Não foi possível atualizar seus favoritos.");
      }
    }
  });
})();
document.addEventListener(
  "click",
  (e) => {
    const desk = document.querySelector("#kbDesk.kbShow");
    if (
      desk &&
      !e.target.closest('#kbSide,dialog,[data-a="kb:side"]') &&
      matchMedia("(max-width:820px)").matches
    ) {
      desk.classList.remove("kbShow");
      e.preventDefault();
      e.stopPropagation();
    }
  },
  true,
);
document.addEventListener(
  "keydown",
  (e) => {
    const desk = document.querySelector("#kbDesk.kbShow");
    if (
      e.key === "Escape" &&
      desk &&
      !document.querySelector("dialog[open]") &&
      matchMedia("(max-width:820px)").matches
    ) {
      desk.classList.remove("kbShow");
      e.stopImmediatePropagation();
      document.querySelector('#kbBar [data-a="kb:side"]')?.focus();
    }
  },
  true,
);
