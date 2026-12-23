// A câmera e as expansões manuais são independentes.
const M = {
  x: 0,
  y: 0,
  k: 1,
  opened: new Set([0]),
  branches: new Set(),
  pinned: new Set(),
  layers: new Set([3, 6]),
  focus: 0,
  filters: false,
  ready: false,
  diagram: "",
  nodes: [],
  w: 0,
  h: 0,
  search: "",
};
const names = [
  "Necessidade",
  "Jornada",
  "Passo",
  "Story",
  "Capacidade",
  "Domínio",
  "Interface",
  "Arquitetura",
  "Aceite",
  "Pesquisa",
  "Ator",
];
const hues = [
  "#7b6734",
  "#235a47",
  "#347568",
  "#a24c2e",
  "#775698",
  "#725030",
  "#35658c",
  "#395375",
  "#7b6331",
  "#9a4261",
  "#9a4261",
];
const verbs = [
  "motiva",
  "organiza",
  "inclui",
  "atende",
  "viabiliza",
  "rege",
  "realiza",
  "sustenta",
  "verifica",
  "investiga",
  "participa",
];
const mIcons = [
  "Lightbulb",
  "Route",
  "CircleDot",
  "FileText",
  "Layers",
  "GitBranch",
  "Smartphone",
  "Network",
  "ShieldCheck",
  "NotebookPen",
  "Compass",
];
function mapView() {
  return (
    '<div id="plane"><div id="board"></div></div><div class="mbar"><div>' +
    b(
      "atlas:jump",
      ic("Route") + esc(paths[M.focus][0]) + ic("ChevronDown"),
      "jump",
    ) +
    b("atlas:layers", ic("SlidersHorizontal") + "Camadas", "layerButton") +
    "</div><div>" +
    b(
      "flow:" + M.focus,
      ic("Smartphone") + "Telas",
      "",
      "Sequência de interfaces",
    ) +
    b("diagrams", ic("GitBranch") + "Diagramas") +
    b("atlas:find", ic("Search"), "", "Localizar no mapa") +
    '</div></div><div id="legend"></div><div class="dock">' +
    b("atlas:overview", ic("LayoutGrid") + "Panorama") +
    b("atlas:focus", ic("Focus") + "Jornada") +
    b("atlas:minus", ic("Minus"), "", "Afastar") +
    b("atlas:scale", "100%", "scale", "Escala de leitura") +
    b("atlas:plus", ic("Plus"), "", "Aproximar") +
    b("atlas:fit", ic("Maximize"), "", "Enquadrar ramos abertos") +
    '</div><div id="navigator"></div><div id="inspect" hidden></div>'
  );
}
const keyOf = (j, s) => j + "-" + s;
function describe(j, s, l) {
  const p = paths[j],
    u = p[5][s],
    sc = sid(u[0]);
  const result = [
    [p[3], p[1]],
    [p[0], p[1]],
    [u[1], stepIntent[j][s]],
    [
      u[2],
      "Como " +
        p[2] +
        ", quero " +
        u[2][0].toLowerCase() +
        u[2].slice(1) +
        " para " +
        u[3] +
        ".",
    ],
    [capNames[u[0]], u[2] + " para " + u[3] + "."],
    [u[4], u[5]],
    [title(sc), sc.route + " · " + screenRounds(sc).length + " rodadas"],
    [u[7], "Ligação proposta · ver diagramas"],
    ["Exemplo de aceite", u[6]],
    [
      "Investigações da área",
      findNotes(sc).length + " registros associados à área de " + title(sc),
    ],
    [p[2], p[4]],
  ];
  if (l === 3) {
    const ts = rlStep(j, s);
    return [rlCount(ts.length), ts.map((t) => t.title).join(" · ")];
  }
  return result[l];
}
function findNotes(sc) {
  return lists.research.filter((v) =>
    secFor(sc).some((x) => x.id === v.x.section),
  );
}
function overviewLayout() {
  const coordinates = [
    [0, 0],
    [0, 221],
    [0, 442],
    [0, 663],
    [812, 95],
    [812, 323],
    [812, 551],
  ];
  M.nodes = paths.map((p, j) => ({
    j,
    s: 0,
    l: 1,
    x: coordinates[j][0],
    y: coordinates[j][1] + 95,
    id: "j" + j,
    t: p[0],
    d: p[1],
  }));
  M.nodes = M.nodes.filter((n) => scopedStories().some((t) => t.j === n.j));
  const center = {
    j: -1,
    s: 0,
    l: -1,
    x: 405,
    y: 405,
    id: "root",
    t: labEdition.legacyName,
    d:
      distinct(scopedStories().map((t) => t.j)).length +
      " jornadas · " +
      rlCount(scopedStories().length),
  };
  M.edges = M.nodes.map((n, i) => (i < 4 ? [n, center] : [center, n]));
  M.nodes.push(center);
  M.h = 853;
  M.w = 1440;
}
function layout() {
  if (M.overview) return overviewLayout();

  let ns = [],
    edges = [],
    top = 0;
  function node(j, s, l, x, y, t, d, parent) {
    const id =
      l === 1 ? "j" + j : l === 2 ? "s" + keyOf(j, s) : l + "-" + keyOf(j, s);
    const n = {
      j,
      s,
      l,
      x,
      y,
      id,
      t,
      d,
      key: l < 0 ? "product" : entity(j, s, l).key,
    };
    ns.push(n);
    if (parent) edges.push([parent, n]);
    return n;
  }
  const allLayers = [10, 0, 3, 4, 5, 6, 7, 8, 9],
    gap = 332;
  paths.forEach((p, j) => {
    if (scopeActive() && !scopedStories().some((t) => t.j === j)) return;
    const start = top,
      root = node(j, 0, 1, 0, 0, p[0], p[1]);
    if (M.opened.has(j)) {
      p[5].forEach((u, s) => {
        if (!rlStep(j, s).length) return;
        let key = keyOf(j, s),
          expanded = M.branches.has(key);
        const visible =
          expanded || M.layers.size === 9
            ? [10, 3, 5, 0, 4, 7, 9, 6, 8]
            : allLayers.filter((l) => M.layers.has(l));
        const lines = Math.max(1, Math.ceil(visible.length / 3)),
          mid = top + (lines * 178) / 2;
        const step = node(j, s, 2, gap, mid, ...describe(j, s, 2), root);

        visible.forEach((l, i) => {
          const col = Math.floor(i / lines),
            idx = i % lines,
            len = Math.min(lines, visible.length - col * lines);
          node(
            j,
            s,
            l,
            (2 + col) * gap,
            mid + (idx - (len - 1) / 2) * 178,
            ...describe(j, s, l),
            step,
          );
        });
        top += lines * 178 + 14;
      });
      root.y = (top + start - 14) / 2;
    } else {
      root.y = top + 91;
      top += 182;
    }
    top += 50;
  });
  const core = node(
    -1,
    0,
    -1,
    -gap,
    top / 2,
    labEdition.legacyName,
    distinct(scopedStories().map((t) => t.j)).length +
      " jornadas · " +
      rlCount(scopedStories().length),
  );
  ns.filter((n) => n.l === 1).forEach((n) => edges.push([core, n]));
  M.nodes = ns;
  M.edges = edges;
  M.h = top;
  M.w = Math.max(...ns.map((n) => n.x)) + gap + 270;
}
function getNode(id) {
  return M.nodes.find((n) => n.id === id);
}
function paint() {
  M.drawnOverview = !!M.overview;
  layout();
  const board = $("#board");
  let svg = '<svg class="wires" width="1" height="1">';
  M.edges.forEach(([p, n]) => {
    const x = p.x + (M.overview ? 296 : 268),
      X = n.x,
      c = (x + X) / 2;
    if (p.l === 2 && X - x > 200) {
      const lane = n.y - 86;
      svg +=
        '<path data-ends="' +
        p.id +
        " " +
        n.id +
        '" d="M' +
        x +
        " " +
        p.y +
        " h25 V" +
        lane +
        " H" +
        (X - 22) +
        " V" +
        n.y +
        " H" +
        X +
        '"/>';
      return;
    }
    svg +=
      '<path data-ends="' +
      p.id +
      " " +
      n.id +
      '" d="M' +
      x +
      " " +
      p.y +
      " C" +
      c +
      " " +
      p.y +
      " " +
      c +
      " " +
      n.y +
      " " +
      X +
      " " +
      n.y +
      '"/><circle cx="' +
      X +
      '" cy="' +
      n.y +
      '" r="3"/>';
  });
  const connected = new Map();
  for (const n of M.nodes.filter((v) => [5, 6, 10].includes(v.l))) {
    let k = n.key,
      u = connected.get(k);
    if (u && u.j !== n.j) {
      const x = Math.max(n.x, u.x) + 292;
      svg +=
        '<path class="across" data-ends="' +
        u.id +
        " " +
        n.id +
        '" d="M' +
        (u.x + 268) +
        " " +
        u.y +
        " H" +
        x +
        " V" +
        n.y +
        " H" +
        (n.x + 268) +
        '"/>';
    }
    connected.set(k, n);
  }
  board.innerHTML =
    svg +
    "</svg>" +
    M.nodes
      .map((n) => {
        const { id, j, s, l, x, y, t, d } = n,
          root = l === 1,
          step = l === 2,
          pinned = M.pinned.has(id),
          opened = root ? M.opened.has(j) : M.branches.has(keyOf(j, s));
        if (M.overview) {
          const fixed = [...M.pinned].some(
            (pin) => pin === id || pin.startsWith("s" + j + "-"),
          );
          return (
            '<article class="mn overCard ' +
            (root ? "" : "brandCard") +
            '" style="left:' +
            x +
            "px;top:" +
            y +
            'px">' +
            b(
              root ? "atlas:target:" + j : "chapter:0",
              (root
                ? tag("Jornada " + num(j) + (fixed ? "　·　Fixada" : ""))
                : art()) +
                h(t) +
                text(d) +
                (root
                  ? '<div class="meta">' +
                    ic("Compass") +
                    esc(paths[j][2]) +
                    "　·　" +
                    paths[j][5].length +
                    " passos" +
                    ic("ArrowRight") +
                    "</div>"
                  : ""),
              "overBody",
            ) +
            "</article>"
          );
        }
        const preview =
          l === 6 ? file(screenPhoto(sid(paths[j][5][s][0]))) : null;
        const type =
          l === -1
            ? "Produto"
            : names[l] + (step ? " " + num(s) : root ? " " + num(j) : "");
        return (
          '<article class="mn kind' +
          l +
          (M.focus === j ? " inFocus" : "") +
          '" style="--tone:' +
          (hues[l] || "#244835") +
          ";left:" +
          x +
          "px;top:" +
          y +
          'px" data-id="' +
          id +
          '">' +
          b(
            "atlas:node:" + id,
            '<span class="nodeType">' +
              ic(mIcons[l] || "BookOpen") +
              type +
              "</span><strong>" +
              esc(t) +
              '</strong><span class="sentence">' +
              esc(d) +
              "</span>" +
              (preview ? '<img src="/img/' + preview + '" alt="">' : "") +
              (root || step
                ? '<span class="nodeFoot">' +
                  (root ? paths[j][5].length + " passos" : "9 dimensões") +
                  "　" +
                  (opened ? "Recolher" : "Expandir") +
                  "</span>"
                : ""),
            "mnBody",
          ) +
          (root || step
            ? b(
                "atlas:pin:" + id,
                ic(pinned ? "PinOff" : "Pin"),
                pinned ? "pinNode fixed" : "pinNode",
                pinned ? "Soltar expansão" : "Fixar expansão",
              )
            : "") +
          b(
            "atlas:read:" + id,
            ic("ArrowUpRight"),
            "readNode",
            "Abrir ficha de " + esc(t),
          ) +
          "</article>"
        );
      })
      .join("");
  $("#navigator").innerHTML =
    '<svg viewBox="-355 -15 ' +
    (M.w + 30) +
    " " +
    (M.h + 30) +
    '" preserveAspectRatio="none">' +
    M.nodes
      .map(
        (n) =>
          '<rect x="' +
          n.x +
          '" y="' +
          (n.y - 55) +
          '" width="265" height="110" fill="' +
          (hues[n.l] || "#abc") +
          '"/>',
      )
      .join("") +
    '<rect id="window" fill="#335c3912" stroke="#173c33" stroke-width="16"/></svg>';
  camera();
}
function camera() {
  const el = $("#board"),
    p = $("#plane");
  if (!el || !p) return;
  el.style.transform =
    "translate(" + M.x + "px," + M.y + "px) scale(" + M.k + ")";
  p.style.backgroundPosition = M.x + "px " + M.y + "px";
  el.className =
    M.k < 0.44
      ? "far"
      : M.k < 0.73
        ? "middle"
        : M.k >= 1.12
          ? "near"
          : "normal";
  $(".scale").textContent = Math.round(M.k * 100) + "%";
  const rect = $("#window");
  for (const [k, v] of Object.entries({
    x: -M.x / M.k,
    y: -M.y / M.k,
    width: p.clientWidth / M.k,
    height: p.clientHeight / M.k,
  }))
    rect.setAttribute(k, v);
  document.querySelector('.mbar [data-a^="flow:"]').dataset.a =
    "flow:" + M.focus;
  $(".jump").innerHTML =
    ic("Route") + esc(paths[M.focus][0]) + ic("ChevronDown");
}
function frame(nodes = M.nodes, max = 1.08) {
  if (!nodes.length) return;
  const el = $("#plane"),
    w = el.clientWidth,
    h = el.clientHeight;
  if (w < 760 && !M.overview && nodes.length !== M.nodes.length)
    return centre(nodes[0], 0.92);
  const left = Math.min(...nodes.map((n) => n.x)),
    right = Math.max(...nodes.map((n) => n.x)) + 268,
    top = Math.min(...nodes.map((n) => n.y)) - 86,
    bt = Math.max(...nodes.map((n) => n.y)) + 86;
  M.k = Math.min(max, (w - 55) / (right - left), (h - 155) / (bt - top));
  M.x = (w - (right + left) * M.k) / 2;
  M.y = (h - (top + bt) * M.k) / 2;
  camera();
}
function centre(n, k = 1.05) {
  if (!n) return;
  M.k = k;
  M.x = $("#plane").clientWidth / 2 - (n.x + 134) * k;
  M.y = $("#plane").clientHeight / 2 - n.y * k;
  camera();
}
function nearest(px, py) {
  const dist = (n) =>
    Math.hypot(M.x + (n.x + 134) * M.k - px, M.y + n.y * M.k - py);
  return M.nodes.reduce((n, m) => (dist(n) < dist(m) ? n : m));
}
function changeAt(n, fn) {
  const prevX = n.x * M.k + M.x,
    prevY = n.y * M.k + M.y;
  fn();
  paint();
  let next = getNode(n.id) || getNode("j" + n.j);
  if (next) {
    M.x = prevX - next.x * M.k;
    M.y = prevY - next.y * M.k;
  }
  camera();
}
function setOpen(n, on) {
  if (n.l === 1) {
    if (on) M.opened.add(n.j);
    else if (
      !M.pinned.has(n.id) &&
      ![...M.pinned].some((id) => id.startsWith("s" + n.j + "-"))
    )
      M.opened.delete(n.j);
  } else if (n.l === 2) {
    const key = keyOf(n.j, n.s);
    if (on) {
      M.opened.add(n.j);
      M.branches.add(key);
    } else if (!M.pinned.has(n.id)) M.branches.delete(key);
  }
}
function zoomBoard(
  f,
  px = $("#plane").clientWidth / 2,
  py = $("#plane").clientHeight / 2,
) {
  const old = M.k,
    k = Math.min(1.86, Math.max(0.08, old * f)),
    n = nearest(px, py);
  M.x = px - ((px - M.x) * k) / old;
  M.y = py - ((py - M.y) * k) / old;
  M.k = k;
  if (M.overview && n.j < 0 && k > 1.14) return atlasAction("focus");
  if (!M.overview && old >= 0.46 && k < 0.46) return atlasAction("overview");
  if (n.j >= 0) {
    M.focus = n.j;
    if (M.overview && k > 1.14) {
      M.overview = false;
      M.opened.add(n.j);
      paint();
      return frame(M.nodes.filter((v) => v.j === n.j));
    }

    if (M.overview) {
      camera();
      return;
    }
    if (old < 0.74 && k >= 0.74 && !M.opened.has(n.j))
      changeAt(n, () => setOpen(getNode("j" + n.j), true));
    if (old < 1.14 && k >= 1.14 && n.l === 2)
      changeAt(n, () => setOpen(n, true));
    if (old >= 0.58 && k < 0.58)
      changeAt(n, () => {
        for (const v of M.nodes) if (v.l === 2) setOpen(v, false);
      });
    if (old >= 0.38 && k < 0.38)
      changeAt(getNode("j" + n.j), () => {
        for (const v of M.nodes) if (v.l === 1) setOpen(v, false);
      });
  }
  camera();
}
function mountAtlas() {
  const flip = M.drawnOverview !== M.overview;
  paint();
  if (!M.ready || Math.abs(M.width - innerWidth) > 120 || flip) {
    M.ready = true;
    M.width = innerWidth;
    if (M.overview) frame();
    else frame(M.nodes.filter((n) => n.j === M.focus));
  } else camera();
  const p = $("#plane"),
    pointers = new Map();
  let moved = false,
    dist = 0;
  p.onpointerover = (e) => {
    const card = e.target.closest(".mn");
    p.querySelectorAll("path[data-ends]").forEach((path) =>
      path.classList.toggle(
        "glow",
        !!card && path.dataset.ends.split(" ").includes(card.dataset.id),
      ),
    );
  };
  p.onpointerdown = (e) => {
    if (e.button !== 0) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    moved = false;
    dist = 0;
  };
  p.onpointermove = (e) => {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    let dx = e.clientX - last[0],
      dy = e.clientY - last[1];
    if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return;
    moved = true;
    p.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()],
        d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (dist)
        zoomBoard(
          d / dist,
          (a[0] + b[0]) / 2,
          (a[1] + b[1]) / 2 - p.getBoundingClientRect().top,
        );
      dist = d;
    } else {
      M.x += dx;
      M.y += dy;
      camera();
    }
  };
  p.onpointerup = p.onpointercancel = (e) => pointers.delete(e.pointerId);
  p.onclick = (e) => {
    if (moved) e.stopPropagation();
    else if (!e.target.closest("button")) closeInspect();
  };
  p.onwheel = (e) => {
    e.preventDefault();
    if (e.shiftKey) {
      M.x -= e.deltaY + e.deltaX;
      camera();
    } else
      zoomBoard(
        Math.exp(-e.deltaY * (e.ctrlKey ? 0.009 : 0.002)),
        e.clientX,
        e.clientY - p.getBoundingClientRect().top,
      );
  };
  $("#navigator").onclick = (e) => {
    const box = $("#navigator svg").getBoundingClientRect();
    M.x =
      p.clientWidth / 2 -
      (((e.clientX - box.left) / box.width) * (M.w + 30) - 355) * M.k;
    M.y =
      p.clientHeight / 2 -
      (((e.clientY - box.top) / box.height) * (M.h + 30) - 15) * M.k;
    camera();
  };
  M.drawnOverview = M.overview;
  if (M.filters) layerPanel();
}
function closeInspect() {
  const storyOpen = storyMap.isActive() && !!storyMap.state.selected && !$("#inspect")?.hidden;
  if (storyMap.isActive()) storyMap.close();
  detailOpen = false;
  if ($("#inspect")) $("#inspect").hidden = true;
  document.querySelector(".mn.sel")?.classList.remove("sel");
  if (storyOpen) {
    storyMap.state.selected = "";
    storyMap.highlight();
    auditSyncView();
    auditRestoreOrigin(auditInspectorOrigin, $(".vStep.vPicked") || $("#vPlane"));
    auditInspectorOrigin = null;
  }
}
function layerPanel() {
  $("#legend").innerHTML = M.filters
    ? '<div class="popover">' +
      tag("Exibir junto aos passos") +
      [10, 0, 3, 4, 5, 6, 7, 8, 9]
        .map((i) =>
          b(
            "atlas:toggle:" + i,
            ic(M.layers.has(i) ? "CircleCheck" : "CircleDot") + names[i],
            M.layers.has(i) ? "enabled" : "",
          ),
        )
        .join("") +
      "<div>" +
      b("atlas:all", "Todas") +
      b("atlas:simple", "Essenciais") +
      "</div><small>Ramos expandidos individualmente mantêm todas as dimensões.</small></div>"
    : "";
}
function atlasAction(kind, id) {
  const n = getNode(id),
    p = $("#plane");
  if (kind === "close") return closeInspect();
  if (kind === "read") return inspect(n);
  if (kind === "jump" || kind === "find") {
    show(
      "Localizar no mapa",
      '<input id="needle" placeholder="Jornada, pessoa, tela, domínio…"><div id="matches"></div>',
    );
    const input = $("#needle");
    input.oninput = () => {
      const q = norm(input.value);
      $("#matches").innerHTML =
        paths
          .map((v, j) => {
            const match = v[5]
              .map((s, k) =>
                norm([s, title(sid(s[0])), v[2]].join(" ")).includes(q) && q
                  ? row("atlas:locate:" + j + "-" + k, s[1], v[0])
                  : "",
              )
              .join("");
            return (
              (norm(v[0]).includes(q)
                ? row("atlas:target:" + j, v[0], v[1])
                : "") + match
            );
          })
          .join("") || text("Nenhum resultado.");
    };
    input.oninput();
    return;
  }
  if (kind === "layers") {
    closeInspect();
    M.filters = !M.filters;
    layerPanel();
    return;
  }
  if (["toggle", "simple", "all"].includes(kind)) {
    M.overview = false;
    M.opened.add(M.focus);
    if (kind === "toggle") {
      M.layers.has(+id) ? M.layers.delete(+id) : M.layers.add(+id);
    } else
      M.layers = new Set(
        kind === "all" ? [0, 3, 4, 5, 6, 7, 8, 9, 10] : [3, 6],
      );
    paint();
    layerPanel();
    return frame(M.nodes.filter((v) => v.j === M.focus));
  }
  closeInspect();
  if (kind === "fit") return frame();
  if (["target", "focus", "locate", "all", "toggle", "simple"].includes(kind))
    M.overview = false;
  if (kind === "overview") {
    M.overview = true;
    paint();
    return frame();
  }
  if (kind === "focus" || kind === "target") {
    M.overview = false;
    M.focus = kind === "target" ? +id : M.focus;
    M.opened.add(M.focus);
    paint();
    return frame(M.nodes.filter((v) => v.j === M.focus));
  }
  if (kind === "locate") {
    M.overview = false;
    const [j, s] = id.split("-").map(Number);
    M.focus = j;
    M.opened.add(j);
    paint();
    centre(getNode("s" + id), 1);
    return inspect(getNode("s" + id));
  }
  if (kind === "scale")
    return centre(nearest(p.clientWidth / 2, p.clientHeight / 2), 1);
  if (kind === "plus" || kind === "minus")
    return zoomBoard(kind === "plus" ? 1.22 : 1 / 1.22);
  if (!n) return;
  if (n.j >= 0) M.focus = n.j;
  if (kind === "pin") {
    changeAt(n, () => {
      if (M.pinned.has(id)) M.pinned.delete(id);
      else {
        M.pinned.add(id);
        setOpen(n, true);
      }
    });
    return;
  }
  if (![1, 2].includes(n.l)) return inspect(n);
  if (M.pinned.has(id)) M.pinned.delete(id);
  const opening =
    n.l === 1 ? !M.opened.has(n.j) : !M.branches.has(keyOf(n.j, n.s));
  changeAt(n, () => setOpen(n, opening));
  if (opening) {
    const ns = M.nodes.filter(
      (v) => v.j === n.j && (n.l === 1 || (v.s === n.s && v.l !== 1)),
    );
    frame(ns);
  }
}
window.addEventListener("resize", () => {
  if ($("#plane") && pos.p === "map") {
    M.width = innerWidth;
    frame(M.overview ? M.nodes : M.nodes.filter((n) => n.j === M.focus));
  }
});
