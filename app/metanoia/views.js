let viewMode = "stories",
  chosen = null,
  detailOpen = false;
const viewNames = {
  stories: "Story Map",
  camadas: "Camadas",
  evolucao: "Evolução",
  map: "Mapa mental",
  matriz: "Lacunas",
  fluxo: "Fluxo de telas",
};
const viewGlyph = [
  "PanelsTopLeft",
  "Layers",
  "GitBranch",
  "Waypoints",
  "LayoutGrid",
  "Smartphone",
];
function entity(j, s, l) {
  const [t, d] = describe(j, s, l),
    u = paths[j][5][s],
    id =
      l === 1 ? "j" + j : l === 2 ? "s" + keyOf(j, s) : l + "-" + keyOf(j, s);
  const key =
    l === 6
      ? "screens/" + sid(u[0]).id
      : [10, 5, 7].includes(l)
        ? l + "/" + norm(t)
        : l === 4
          ? "cap/" + u[0]
          : [0, 1].includes(l)
            ? l + "/" + j
            : id;
  return { j, s, l, t, d, id, key };
}
function inspect(n) {
  if (!n || n.l < 0) return act("chapter:0");
  chosen = entity(n.j, n.s, n.l);
  M.focus = n.j;
  if ($("#smPlane")) smSetFocus(n.j);
  detailOpen = true;
  if (typeof typedInspect === "function") typedInspect(n);
  else {
    $("#inspect").hidden = false;
    $("#inspect").innerHTML = b("atlas:close", "Fechar") + h(n.t) + text(n.d);
  }
  document
    .querySelectorAll(".pvSel")
    .forEach((el) => el.classList.remove("pvSel"));
  document
    .querySelectorAll('[data-id="' + n.id + '"]')
    .forEach((el) => el.classList.add("pvSel"));
}
function pvCard(j, s, l, small = false) {
  const n = entity(j, s, l),
    sc = sid(paths[j][5][s][0]);
  return (
    '<div data-id="' +
    n.id +
    '" style="--tone:' +
    hues[l] +
    '" class="pvCell ' +
    (chosen?.id === n.id ? "pvSel" : "") +
    '">' +
    b(
      "pv:see:" + n.id,
      (l === 6 && !small ? img(screenPhoto(sc)) : "") +
        "<strong>" +
        esc(n.t) +
        "</strong>" +
        (small ? "" : text(n.d)),
      "pvCard",
    ) +
    "</div>"
  );
}
function pvMatrix() {
  return (
    '<table class="pvTable"><thead><tr><th>Jornada e passo</th>' +
    [
      "Story",
      "Interface",
      "Capturas¹",
      "Pesquisa²",
      "Rodadas",
      "Escolhas",
      "Aceite proposto",
      "Arquitetura proposta",
    ]
      .map((x) => "<th>" + x + "</th>")
      .join("") +
    "</tr></thead><tbody>" +
    paths
      .map((p, j) =>
        !scopedStories().some((t) => t.j === j)
          ? ""
          : '<tr class="pvTitle"><td colspan="9">' +
            b(
              "pv:target:" + j,
              num(j) + "　" + esc(p[0]) + ic("ArrowUpRight"),
            ) +
            "</td></tr>" +
            p[5]
              .map((u, s) => {
                if (!rlStep(j, s).length) return "";
                const sc = sid(u[0]),
                  rs = screenRounds(sc);
                return (
                  '<tr class="' +
                  (chosen?.j === j && chosen.s === s ? "pvRow" : "") +
                  '"><td>' +
                  b("pv:see:s" + j + "-" + s, esc(u[1])) +
                  "</td>" +
                  [
                    [3, rlStep(j, s).length],
                    [6, title(sc)],
                    [
                      6,
                      distinct(
                        L.surfaces
                          .filter((v) => v.screen === sc.id)
                          .flatMap((v) => v.images || []),
                      ).length,
                    ],
                    [9, findNotes(sc).length],
                    [6, rs.length],
                    [6, rs.filter(selected).length],
                    [8, rlStep(j, s).filter((t) => t.accept?.trim()).length],
                    [7, rlStep(j, s).filter((t) => t.tech?.trim()).length],
                  ]
                    .map(
                      ([l, x]) =>
                        "<td>" +
                        b(
                          "pv:see:" + entity(j, s, l).id,
                          x ? (typeof x === "string" ? ic("Check") : x) : "—",
                          x ? "pvYes" : "",
                          String(x || "Sem vínculo"),
                        ) +
                        "</td>",
                    )
                    .join("") +
                  "</tr>"
                );
              })
              .join(""),
      )
      .join("") +
    "</tbody></table>"
  );
}
function pvFlow() {
  return (
    '<div class="pvFlow">' +
    paths[M.focus][5]
      .map((u, s) => {
        if (!rlStep(M.focus, s).length) return "";
        const sc = sid(u[0]),
          rs = screenRounds(sc);
        return (
          "<div>" +
          tag(num(s) + " · " + u[1]) +
          pvCard(M.focus, s, 6) +
          text(stepIntent[M.focus][s]) +
          group(
            rlCount(rlStep(M.focus, s).length),
            rlStep(M.focus, s)
              .map((t) => row("rel:story:" + t.id, t.title, rlName(t.release)))
              .join(""),
          ) +
          link("item:screens/" + sc.id, "Abrir interface") +
          (rs.length ? link("work:" + sc.id, "Ver estudos") : "") +
          "</div>"
        );
      })
      .filter(Boolean)
      .join(ic("ArrowRight")) +
    "</div>"
  );
}
function projectionPage() {
  if (isVista()) return vPage();
  const j = M.focus,
    p = paths[j],
    v = viewMode;
  const nav =
    '<div class="pvNav">' +
    Object.entries(viewNames)
      .map(([k, t], i) =>
        b("pv:view:" + k, ic(viewGlyph[i]) + t, k === v ? "pvActive" : ""),
      )
      .join("") +
    (scopeActive()
      ? rlScopeBar()
      : b("rel:compare", ic("Columns2") + "Comparar releases", "pvArch")) +
    "</div>";
  if (v === "camadas") return nav + planesPage();
  if (v === "evolucao") return nav + rlEvolution();
  if (scopeActive() && !scopedStories().length)
    return (
      nav +
      '<div class="smEmpty">' +
      h("Nenhuma story neste recorte") +
      text(
        "Registre uma evidência na ficha de uma story ou escolha outra perspectiva.",
      ) +
      (rlCurrent()
        ? b("rel:assign:" + rlScope.id, "Adicionar stories", "solid")
        : "") +
      b("rel:clear", "Ver todas") +
      '</div><div id="inspect" hidden></div>'
    );
  if (v === "map") return nav + '<div class="pvMap">' + mapView() + "</div>";
  if (v === "stories") return nav + storyPage();
  return (
    nav +
    '<div class="pvWrap"><div class="pvHead"><div>' +
    tag(
      v === "matriz"
        ? "Diagnóstico de documentação"
        : "Jornada " + num(j) + " / 07　·　" + p[2],
    ) +
    (v === "matriz"
      ? h("Onde faltam vínculos?") +
        text(
          "¹ Capturas por tela　 ² Pesquisas da área　 — Sem vínculo registrado. Aceite e arquitetura são propostas.",
        )
      : b("pv:pick", h(p[0]) + ic("ChevronDown")) + text(p[1])) +
    "</div><div>" +
    '</div></div><div class="pvScroll">' +
    {
      matriz: pvMatrix,
      fluxo: pvFlow,
    }[v]() +
    '</div></div><div id="inspect" hidden></div>'
  );
}
function mountProjection() {
  if (isVista()) return vMount();
  if ($(".smEmpty") && !$("#smPlane")) return;
  if (viewMode === "camadas") mountPlanes();
  if (viewMode === "map") {
    mountAtlas();
    if (chosen)
      document
        .querySelector('[data-id="' + chosen.id + '"]')
        ?.classList.add("pvSel");
  }
  if (chosen && detailOpen && chosen.j === M.focus)
    inspect(viewMode === "map" ? getNode(chosen.id) || chosen : chosen);
  if (viewMode === "stories") return mountStory();
  if (chosen && !detailOpen && viewMode !== "map")
    $(".pvSel,.pvRow")?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function projectionAction(op, k) {
  if (op === "pick")
    return show(
      "Jornadas",
      paths.map((p, j) => row("pv:target:" + j, p[0], p[1])).join(""),
    );
  if (op === "see") {
    const [j, s] = k
        .replace(/^(s|\d+-)/, "")
        .split("-")
        .map(Number),
      l = k.startsWith("s") ? 2 : +k.split("-")[0];
    return inspect(entity(j, s, l));
  }
  if (op === "view") {
    if (["stories", "camadas"].includes(k)) {
      V.layers = k === "camadas";
      viewMode = "stories";
      return render();
    }
    if (chosen?.j !== M.focus) chosen = null;
    viewMode = k;
    detailOpen = false;
    if (
      k === "map" &&
      !M.overview &&
      (!M.opened.has(M.focus) || chosen?.j === M.focus)
    ) {
      M.opened.add(M.focus);
      M.overview = false;
      M.ready = false;
    }
  }
  if (op === "target") {
    M.focus = +k;
    M.ready = false;
    M.overview = false;
    chosen = null;
    detailOpen = false;
  }
  if (op === "target" && viewMode === "matriz") viewMode = "stories";
  render();
}
const sm = {
  canvas: true,
  progress: true,
  open: new Set(),
  only: new Set(),
  q: "",
  actor: "",
  proof: "",
  camera: null,
  last: null,
  extra: new Set(),
  order: [6, 5, 7, 4, 9, 10, 0],
};
const smHas = (l) => (l === 8 ? sm.extra.has(l) : M.layers.has(l));
function smGroups() {
  const scope = scopedStories();
  return paths.flatMap((p, j) => {
    if ((sm.only.size && !sm.only.has(j)) || (sm.actor && sm.actor !== p[2]))
      return [];
    if (!scope.some((t) => t.j === j)) return [];
    const steps = p[5].flatMap((u, s) => {
      const sc = sid(u[0]);
      if (
        sm.q &&
        !norm(
          [
            p[0],
            p[2],
            ...u,
            title(sc),
            sc.route,
            ...scope.filter((t) => t.j === j && t.s === s).map((t) => t.title),
          ].join(" "),
        ).includes(norm(sm.q))
      )
        return [];
      if (
        (sm.proof === "accept" &&
          !rlStep(j, s).some((t) => !t.accept?.trim())) ||
        (sm.proof === "arch" && !rlStep(j, s).some((t) => !t.tech?.trim())) ||
        (sm.proof === "choice" && screenRounds(sc).some(selected)) ||
        (sm.proof === "research" && !findNotes(sc).length) ||
        (sm.proof === "gap" && findNotes(sc).length) ||
        (sm.proof === "decision" && !screenRounds(sc).some(selected))
      )
        return [];
      return [s];
    });
    return steps.length ? [{ j, steps }] : [];
  });
}
function smJourney({ j, steps }) {
  const p = paths[j],
    expanded = (s) => !sm.progress || sm.open.has(keyOf(j, s));
  const layers = sm.order.filter(smHas);
  return (
    '<section class="smJourney" data-j="' +
    j +
    '" style="--n:' +
    steps.length +
    '">' +
    b(
      "sm:focus:" + j,
      tag("Jornada " + num(j) + "　·　" + p[2]) +
        h(p[0]) +
        text(p[1]) +
        "<div>" +
        steps
          .map((s) => "<span>" + num(s) + "　" + esc(p[5][s][1]) + "</span>")
          .join("") +
        "</div>",
      "smSummary",
    ) +
    '<div class="smTitle">' +
    tag("Jornada " + num(j) + "　·　" + p[2]) +
    b("sm:focus:" + j, h(p[0]) + ic("Focus"), "", "Enquadrar " + p[0]) +
    text(p[1]) +
    "</div>" +
    '<div class="smRows"><div class="smLabel">' +
    ic("CircleDot") +
    " Passo</div>" +
    steps
      .map(
        (s) =>
          '<div class="smStep" data-step="' +
          keyOf(j, s) +
          '" data-id="s' +
          keyOf(j, s) +
          '">' +
          b(
            "pv:see:s" + keyOf(j, s),
            "<small>" + num(s) + "</small>" + esc(p[5][s][1]),
          ) +
          (sm.progress
            ? b(
                "sm:expand:" + j + ":" + s,
                ic(expanded(s) ? "Minus" : "Plus"),
                "smPlus",
                expanded(s) ? "Recolher passo" : "Aprofundar passo",
              )
            : "") +
          "</div>",
      )
      .join("") +
    rlCut(j, steps, expanded) +
    layers
      .map(
        (l) =>
          '<div class="smLabel" style="color:' +
          hues[l] +
          '">' +
          ic(mIcons[l]) +
          names[l] +
          "</div>" +
          steps
            .map((s) => {
              if (!rlStep(j, s).length) return '<div class="rlVoid">—</div>';
              const u = p[5][s],
                sc = sid(u[0]),
                n = entity(j, s, l);
              const more =
                l === 3
                  ? prose("Regra", u[5]) +
                    (smHas(8)
                      ? prose("Evento esperado", events[u[0]])
                      : prose("Exemplo de aceite", u[6]))
                  : l === 6
                    ? text(fiSummary(sc)) +
                      link("item:screens/" + sc.id, "Abrir interface")
                    : l === 7
                      ? link("fromstep:" + j + ":" + s, "Desenhar no Archify")
                      : l === 9
                        ? links(
                            findNotes(sc)
                              .slice(0, 3)
                              .map((v) => v.id),
                          )
                        : l === 5
                          ? prose("Evento", events[u[0]])
                          : "";
              return (
                '<div class="smTile ' +
                (expanded(s) ? "smOpen" : "") +
                '" data-node="' +
                n.id +
                '">' +
                pvCard(j, s, l) +
                (expanded(s) && more
                  ? '<div class="smMore">' + more + "</div>"
                  : "") +
                "</div>"
              );
            })
            .join(""),
      )
      .join("") +
    "</div></section>"
  );
}
function storyPage() {
  const groups = smGroups(),
    count = groups.reduce((a, g) => a + g.steps.length, 0),
    filtered = sm.only.size || sm.q || sm.actor || sm.proof;
  if (groups.length && !groups.some((g) => g.j === M.focus))
    M.focus = groups[0].j;
  return (
    '<div class="smRoot ' +
    (sm.canvas ? "" : "smList") +
    '"><div class="smBar"><div>' +
    b(
      "sm:jump",
      ic("Route") + esc(paths[M.focus][0]) + ic("ChevronDown"),
      "smJump",
    ) +
    b(
      "sm:filter",
      ic("Filter") + "Filtros" + (filtered ? " · " + count : ""),
      filtered ? "smOn" : "",
    ) +
    b(
      "sm:layers",
      ic("Layers") + "Detalhes · " + sm.order.filter(smHas).length,
    ) +
    "</div><div>" +
    b(
      "sm:progress",
      ic(sm.progress ? "CircleCheck" : "CircleDot") + "Revelar aos poucos",
      sm.progress ? "smOn" : "",
      "Alternar revelação progressiva",
    ) +
    '<div class="smSwitch">' +
    b("sm:canvas", ic("Waypoints") + "Canvas", sm.canvas ? "smActive" : "") +
    b("sm:grid", ic("LayoutGrid") + "Grade", !sm.canvas ? "smActive" : "") +
    "</div></div></div>" +
    (count
      ? '<div id="smPlane" tabindex="0" aria-label="Story Map"><div id="smWorld">' +
        groups.map(smJourney).join("") +
        "</div></div>" +
        (sm.canvas
          ? '<div class="dock smDock">' +
            b("sm:all", ic("LayoutGrid") + "Panorama") +
            b("sm:fitJourney", ic("Focus") + "Jornada", "smFit") +
            b("sm:out", ic("Minus"), "", "Afastar") +
            b("sm:one", "100%", "smScale", "Escala de leitura") +
            b("sm:in", ic("Plus"), "", "Aproximar") +
            "</div>"
          : "")
      : '<div class="smEmpty">' +
        h("Nenhum passo neste recorte") +
        b("sm:clear", "Limpar filtros", "solid") +
        "</div>") +
    '</div><div id="inspect" hidden></div>'
  );
}
function smPaint() {
  const c = sm.camera,
    w = $("#smWorld");
  if (!w || !sm.canvas || !c) return;
  w.style.transform =
    "translate(" + c.x + "px," + c.y + "px) scale(" + c.z + ")";
  w.classList.toggle("smOverview", sm.progress && c.z < 0.4 && !sm.exact);
  w.classList.toggle("smFar", sm.progress && c.z < 0.65);
  w.classList.toggle("smNear", sm.progress && c.z >= 1.14);
  $(".smScale").textContent = Math.round(c.z * 100) + "%";
  $("#smPlane").style.backgroundPosition = c.x + "px " + c.y + "px";
}
function smFit(j, exact = false) {
  const p = $("#smPlane"),
    w = $("#smWorld"),
    node = j == null ? w : $('.smJourney[data-j="' + j + '"]');
  if (!node) return;
  if (!sm.canvas) {
    p.scrollTo({ left: 0, top: node.offsetTop - 24 });
    return;
  }
  sm.exact = exact;
  const all = node === w;
  w.classList.remove("smFar", "smNear", "smOverview");
  if (all && sm.progress) w.classList.add("smOverview");
  let z = Math.min(
    1.03,
    (p.clientWidth - 64) / node.offsetWidth,
    (p.clientHeight - 108) / node.offsetHeight,
  );
  if (w.classList.contains("smOverview")) z = Math.min(0.39, z);
  else if (all) z = Math.max(0.04, z);
  else if (exact) z = Math.max(0.12, z);
  else
    z = Math.max(
      p.clientWidth < 680
        ? 0.83
        : Math.min(0.88, (p.clientWidth - 50) / node.offsetWidth),
      z,
    );
  if (!exact && !all && p.clientWidth < 900) z = 0.86;
  sm.camera = {
    x:
      Math.max(22, (p.clientWidth - node.offsetWidth * z) / 2) -
      node.offsetLeft * z -
      (p.clientWidth < 680 && !all ? 111 : 0),
    y:
      Math.max(18, (p.clientHeight - 60 - node.offsetHeight * z) / 2) -
      node.offsetTop * z,
    z,
  };
  smPaint();
}
function smZoom(f, x, y) {
  const p = $("#smPlane"),
    c = sm.camera;
  x ??= p.clientWidth / 2;
  y ??= p.clientHeight / 2;
  const z = Math.max(0.055, Math.min(2.25, c.z * f));
  sm.exact = false;
  const world = $("#smWorld");
  const anchor = [...world.children]
    .map((el) => ({
      el,
      x: el.offsetLeft,
      y: el.offsetTop,
      w: el.offsetWidth,
      h: el.offsetHeight,
    }))
    .sort((a, b) => {
      const distance = (o) =>
        Math.hypot(
          Math.max(0, Math.abs((x - c.x) / c.z - o.x - o.w / 2) - o.w / 2),
          Math.max(0, Math.abs((y - c.y) / c.z - o.y - o.h / 2) - o.h / 2),
        );
      return distance(a) - distance(b);
    })[0];
  const rx = ((x - c.x) / c.z - anchor.x) / anchor.w,
    ry = ((y - c.y) / c.z - anchor.y) / anchor.h;
  c.z = z;
  smPaint();
  c.x = x - (anchor.el.offsetLeft + rx * anchor.el.offsetWidth) * z;
  c.y = y - (anchor.el.offsetTop + ry * anchor.el.offsetHeight) * z;
  smPaint();
}
function mountStory() {
  const p = $("#smPlane");
  if (!p) return;
  rlBindDrag();
  if (!sm.canvas) {
    smFit(M.focus);
    return;
  }
  if (!sm.camera || sm.last !== M.focus) smFit(M.focus);
  else smPaint();
  sm.last = M.focus;
  const pts = new Map();
  let moved = false;
  p.onscroll = () => {
    if (p.scrollTop || p.scrollLeft) {
      sm.camera.x -= p.scrollLeft;
      sm.camera.y -= p.scrollTop;
      p.scrollTo(0, 0);
      smPaint();
    }
  };
  p.onwheel = (e) => {
    e.preventDefault();
    const r = p.getBoundingClientRect();
    if (e.shiftKey || (!e.ctrlKey && Math.abs(e.deltaX) > 1)) {
      sm.camera.x -= e.deltaX || (e.shiftKey ? e.deltaY : 0);
      if (!e.shiftKey) sm.camera.y -= e.deltaY;
      smPaint();
    } else
      smZoom(
        Math.exp(-e.deltaY * (e.ctrlKey ? 0.009 : 0.002)),
        e.clientX - r.left,
        e.clientY - r.top,
      );
  };
  p.onpointerdown = (e) => {
    if (
      e.button !== 0 ||
      (e.target.closest("[data-story]") && e.pointerType === "mouse")
    )
      return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 1) moved = false;
  };
  p.onpointermove = (e) => {
    const last = pts.get(e.pointerId);
    if (!last) return;
    const dx = e.clientX - last[0],
      dy = e.clientY - last[1];
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    p.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      const other = [...pts].find(([id]) => id !== e.pointerId)[1],
        r = p.getBoundingClientRect();
      smZoom(
        Math.hypot(e.clientX - other[0], e.clientY - other[1]) /
          Math.max(1, Math.hypot(last[0] - other[0], last[1] - other[1])),
        (e.clientX + other[0]) / 2 - r.left,
        (e.clientY + other[1]) / 2 - r.top,
      );
    } else {
      sm.camera.x += dx;
      sm.camera.y += dy;
      smPaint();
    }
  };
  p.onpointerup = p.onpointercancel = (e) => pts.delete(e.pointerId);
  p.onclick = (e) => {
    if (moved && e.detail) {
      e.stopPropagation();
      return;
    }
    if (!e.target.closest("button")) closeInspect();
  };
  p.onkeydown = (e) => {
    const c = sm.camera;
    if (["+", "=", "-", "0"].includes(e.key))
      smZoom(e.key === "0" ? 1 / c.z : e.key === "-" ? 0.82 : 1.22);
    else if (e.key.startsWith("Arrow")) {
      c.x += { ArrowLeft: 70, ArrowRight: -70 }[e.key] || 0;
      c.y += { ArrowUp: 70, ArrowDown: -70 }[e.key] || 0;
      smPaint();
    } else return;
    e.preventDefault();
  };
}
function smFilters() {
  const opts = (list, val) =>
    '<option value="">Todos</option>' +
    list
      .map(
        ([k, t]) =>
          '<option value="' +
          esc(k) +
          '" ' +
          (val === k ? "selected" : "") +
          ">" +
          esc(t) +
          "</option>",
      )
      .join("");
  show(
    "Filtrar passos",
    '<form id="smFilters"><input name="q" placeholder="Passo, story, domínio, tela…" value="' +
      esc(sm.q) +
      '"><div><label>Ator<select name="actor">' +
      opts(
        distinct(paths.map((p) => p[2])).map((a) => [a, a]),
        sm.actor,
      ) +
      '</select></label><label>Evidência<select name="proof">' +
      opts(
        [
          ["research", "Com pesquisa na área"],
          ["gap", "Sem pesquisa na área"],
          ["accept", "Falta exemplo de aceite"],
          ["arch", "Falta dependência técnica"],
          ["choice", "Sem escolha de design"],
          ["decision", "Com escolha de design"],
        ],
        sm.proof,
      ) +
      "</select></label></div>" +
      tag("Jornadas · vazio inclui todas") +
      paths
        .map(
          (p, j) =>
            '<label><input type="checkbox" name="j" value="' +
            j +
            '" ' +
            (sm.only.has(j) ? "checked" : "") +
            ">" +
            esc(p[0]) +
            "</label>",
        )
        .join("") +
      '<div><button class="solid">Aplicar filtros</button>' +
      '<button type="button" data-a="sm:clear">Limpar</button>' +
      "</div></form>",
  );
  $("#smFilters").onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    sm.q = f.get("q").trim();
    sm.actor = f.get("actor");
    sm.proof = f.get("proof");
    sm.only = new Set(f.getAll("j").map(Number));
    $("dialog").close();
    sm.camera = null;
    detailOpen = false;
    render();
  };
}
function smSetFocus(j) {
  M.focus = j;
  sm.last = j;
  $(".smJump").innerHTML = ic("Route") + esc(paths[j][0]) + ic("ChevronDown");
}
function storyAction(op, k, l) {
  if (op === "filter") return smFilters();
  if (op === "jump")
    return show(
      "Ir para uma jornada",
      smGroups()
        .map(({ j, steps }) =>
          row(
            "sm:focus:" + j,
            paths[j][0],
            paths[j][2] + " · " + steps.length + (steps.length === 1 ? " passo" : " passos"),
          ),
        )
        .join("") + link("sm:filter", "Alterar filtros"),
    );
  if (op === "layers")
    return show(
      "Camadas do Story Map",
      sm.order
        .map((i) =>
          row(
            "sm:toggle:" + i,
            names[i],
            "",
            smHas(i) ? "CircleCheck" : "CircleDot",
          ),
        )
        .join(""),
    );
  if (op === "fitJourney") return smFit(M.focus, true);
  if (op === "focus") {
    smSetFocus(+k);
    closeInspect();
    return smFit(+k);
  }
  if (op === "all") {
    closeInspect();
    return smFit();
  }
  if (["one", "out", "in"].includes(op))
    return smZoom(op === "one" ? 1 / sm.camera.z : op === "out" ? 0.8 : 1.25);
  const p = $("#smPlane"),
    prev = p && [p.scrollLeft, p.scrollTop];
  const ref = op === "expand" ? +k : M.focus;
  const origin = $('.smJourney[data-j="' + ref + '"]')?.getBoundingClientRect();
  if (op === "toggle") {
    const set = +k === 8 ? sm.extra : M.layers;
    set.has(+k) ? set.delete(+k) : set.add(+k);
  }
  if (op === "clear") {
    sm.only.clear();
    sm.q = sm.actor = sm.proof = "";
    sm.camera = null;
  }
  if (op === "canvas" || op === "grid") sm.canvas = op === "canvas";
  if (op === "progress") sm.progress = !sm.progress;
  if (op === "expand") {
    smSetFocus(+k);
    const id = keyOf(+k, +l);
    sm.open.has(id) ? sm.open.delete(id) : sm.open.add(id);
  }
  detailOpen = false;
  render();
  if (sm.canvas && origin && ["progress", "expand", "toggle"].includes(op)) {
    const after = $('.smJourney[data-j="' + ref + '"]').getBoundingClientRect();
    sm.camera.x += origin.left - after.left;
    sm.camera.y += origin.top - after.top;
    smPaint();
  }
  if (!sm.canvas && prev && ["expand", "progress", "toggle"].includes(op))
    $("#smPlane").scrollTo(...prev);
  if (op === "toggle") storyAction("layers");
}

const nativePlanSelection = { journey: "", step: "", story: "", only: false };
const nativePlanScroll = new Map();
let nativePlanCache;
const nativePlanEnabled = () => {
  const base = kbFind("db-journeys");
  return base?.source === "databases" && base.sourceKey === "journeys" && !base.archived;
};
const nativePlanActive = () => pos.p === "map" && ["native-stories", "native-camadas"].includes(viewMode);
const nativePlanMode = () => viewMode === "native-camadas" ? "camadas" : "stories";
const nativePlanLinks = (record) => (record.properties9 || []).filter((field) => field.type === "relation");
const nativePlanLinkTo = (record, id, name) =>
  nativePlanLinks(record).find((field) => field.id === id || (name && field.name === name))?.target;
const nativePlanValue = (record, id) => (record?.properties9 || []).find((field) => field.id === id)?.value;

function nativePlanRecords(pages) {
  const records = pages.filter((page) => !page.archived);
  const byId = new Map(records.map((page) => [page.id, page]));
  const stepsByJourney = new Map();
  const storiesByStep = new Map();
  const append = (map, key, value) => {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(value);
  };
  for (const step of records.filter((page) => page.source === "steps")) {
    if (byId.get(step.parent)?.source === "journeys") append(stepsByJourney, step.parent, step);
  }
  for (const story of records.filter((page) => page.source === "stories")) {
    const targets = new Set([story.parent, ...nativePlanLinks(story).map((field) => field.target)]);
    for (const target of targets) {
      const step = byId.get(target);
      if (step?.source === "steps" && byId.get(step.parent)?.source === "journeys")
        append(storiesByStep, target, story);
    }
  }
  const journeys = records.filter((page) => page.area === "records" && page.source === "journeys")
    .map((record) => {
      const steps = stepsByJourney.get(record.id) || [];
      const primary = new Map();
      for (const step of steps) {
        for (const story of storiesByStep.get(step.id) || []) {
          if (!primary.has(story.id) || story.parent === step.id) primary.set(story.id, step.id);
        }
      }
      const minimum = new Set(
        nativePlanLinks(record)
          .filter((field) => field.id.startsWith("first-test-") || field.name === "Story do primeiro ensaio")
          .map((field) => field.target)
          .filter((id) => primary.has(id)),
      );
      return {
        record,
        job: byId.get(nativePlanLinkTo(record, "job", "Job de origem")) ||
          nativePlanLinks(record).map((field) => byId.get(field.target)).find((page) => page?.source === "jobs"),
        roles: [...new Set(nativePlanLinks(record).map((field) => byId.get(field.target)))]
          .filter((page) => page?.source === "roles"),
        steps: steps.map((step) => ({
          record: step,
          stories: (storiesByStep.get(step.id) || []).map((story) => ({
            record: story,
            primary: primary.get(story.id) === step.id,
            minimum: minimum.has(story.id),
          })),
        })),
        primary,
        minimum,
      };
    });
  return { byId, journeys };
}

function nativePlanData() {
  if (nativePlanCache?.revision !== KB.revision) {
    nativePlanCache = { revision: KB.revision, ...nativePlanRecords(KB.pages) };
  }
  return nativePlanCache;
}

function nativePlanHash(mode, selection = nativePlanSelection) {
  const params = new URLSearchParams();
  for (const [key, value] of [["jornada", selection.journey], ["passo", selection.step], ["story", selection.story]]) {
    if (value) params.set(key, value);
  }
  if (selection.only) params.set("recorte", "minimo");
  if (selection.reading) params.set("leitura","1");
  return "#" + mode + (params.size ? "?" + params.toString() : "");
}

function nativePlanRoute() {
  const [route, query] = location.hash.slice(1).split("?");
  if (!["stories", "camadas", "mapa"].includes(route) || !nativePlanEnabled()) return false;
  const params = new URLSearchParams(query);
  if (paths.length && !params.has("leitura")) return mapRoute(route, params);
  Object.assign(nativePlanSelection, {
    journey: params.get("jornada") || "",
    step: params.get("passo") || "",
    story: params.get("story") || "",
    only: params.get("recorte") === "minimo",
    reading:true,
  });
  viewMode = route === "camadas" ? "native-camadas" : "native-stories";
  pos.p = "map";
  render();
  return true;
}

function nativePlanOpen(mode, selection = nativePlanSelection) {
  const hash = nativePlanHash(mode, selection);
  if (location.hash === hash) nativePlanRoute();
  else location.hash = hash;
}

function nativePlanRecordRoute(record) {
  const { journeys } = nativePlanData();
  if (record.source === "journeys") {
    return journeys.some((item) => item.record.id === record.id)
      ? { journey: record.id, step: "", story: "", only: false }
      : null;
  }
  if (record.source === "steps") {
    return journeys.some((item) => item.steps.some((step) => step.record.id === record.id))
      ? { journey: record.parent, step: record.id, story: "", only: false }
      : null;
  }
  if (record.source !== "stories") return null;
  const matches = journeys.filter((item) => item.primary.has(record.id));
  const journey = matches.find((item) => item.record.id === nativePlanSelection.journey) ||
    matches.find((item) => item.primary.get(record.id) === record.parent) || matches[0];
  return journey ? {
    journey: journey.record.id, step: journey.primary.get(record.id), story: record.id, only: false,
  } : null;
}

function nativePlanDrawerContext(record) {
  if (!document.querySelector("main.planMain")) return "";
  const { journeys } = nativePlanData();
  const route = nativePlanRecordRoute(record) || nativePlanSelection;
  const journey = journeys.find((item) => item.record.id === route.journey);
  if (!journey) return "";
  const active = nativePlanSelection.story === record.id ? nativePlanSelection.step : route.step;
  const index = journey.steps.findIndex((item) => item.record.id === active);
  return '<div class="rPlanContext">' +
    '<div class="rPlanHeading"><span>' + esc(journey.record.title) + '</span>' +
    (index >= 0 ? '<small>Passo ' + (index + 1) + ' de ' + journey.steps.length + '</small>' : '') +
    '</div><nav class="rPlanSteps" aria-label="Passos da jornada">' +
    journey.steps.map(({ record: step }, i) =>
      '<a href="' + esc(nativePlanHash(nativePlanMode(), {
        ...nativePlanSelection, journey: journey.record.id, step: step.id, story: "",
      })) + '"' + (i === index ? ' aria-current="step"' : '') + '>' +
      '<span aria-hidden="true">' + (i + 1) + '</span>' + esc(step.title) + '</a>').join("") +
    '</nav></div>';
}

function nativePlanKeepInFrame(scroll, item, inset = 0) {
  if (!scroll || !item) return;
  const { left, right } = scroll.getBoundingClientRect();
  const bounds = item.getBoundingClientRect();
  if (bounds.left < left + inset) scroll.scrollLeft += bounds.left - left - inset;
  else if (bounds.right > right) scroll.scrollLeft += bounds.right - right;
}

function nativePlanRevealDrawer(drawer) {
  const path = drawer.querySelector(".rPlanSteps");
  if (path?.clientWidth) {
    nativePlanKeepInFrame(path, path.querySelector('[aria-current="step"]'));
    return;
  }
  const main = document.querySelector("main.planMain");
  const selected = main?.querySelector('.planStory[aria-current="true"]') ||
    main?.querySelector('.planStep[aria-current="true"]');
  if (!selected) return;
  const map = selected.closest(".planScroll");
  nativePlanKeepInFrame(map, selected, map?.querySelector(".planLaneName")?.offsetWidth || 0);
  const y = selected.getBoundingClientRect();
  if (y.bottom > window.innerHeight || y.top < 80) {
    selected.scrollIntoView({ block: "center", inline: "nearest" });
    nativePlanKeepInFrame(map, selected, map?.querySelector(".planLaneName")?.offsetWidth || 0);
  }
}

function nativePlanAnchor(label, changes, css, current = false, attrs = "") {
  return '<a class="' + css + '" href="' +
    esc(nativePlanHash(nativePlanMode(), { ...nativePlanSelection, ...changes })) + '"' +
    (current ? ' aria-current="true"' : "") + attrs + ">" + label + "</a>";
}

function nativePlanCard(entry, stepId) {
  const { record, primary, minimum } = entry;
  const selected = nativePlanSelection.story === record.id && nativePlanSelection.step === stepId;
  const label = '<strong>' + esc(record.title) + '</strong>' +
    (primary ? '<span>' + esc(record.summary || "") + '</span>' : "") +
    '<small>' + (minimum ? "Recorte mínimo" : "Complemento") +
    (record.stage ? " · " + esc(storyStatusName(storyStage(record))) : "") +
    (primary ? "" : " · Também atende a este passo") + "</small>";
  return nativePlanAnchor(label, { step: stepId, story: record.id },
    "planStory" + (minimum ? " planMinimum" : "") + (primary ? "" : " planReference"), selected,
    ' data-story="' + esc(record.id) + '" data-step="' + esc(stepId) + '"');
}

function nativePlanStep(step, expanded = false) {
  const record = step.record;
  const active = nativePlanSelection.step === record.id;
  return nativePlanAnchor(
    (nativePlanValue(record, "path") ? '<small>Desvio</small>' : '') +
    '<strong>' + esc(record.title) + '</strong>' +
    (expanded && record.summary ? '<span>' + esc(record.summary) + '</span>' : ''),
    { step: record.id, story: "" }, "planStep", active, ' data-step="' + esc(record.id) + '"',
  );
}

function nativePlanMap(journey) {
  const group = (minimum, step) => step.stories
    .filter((entry) => entry.minimum === minimum)
    .map((entry) => nativePlanCard(entry, step.record.id)).join("");
  const { steps } = journey;
  if (!steps.length) return '<p class="planEmpty">Os Passos desta jornada aparecerão aqui.</p>';
  const row = (title, css, contents) =>
    '<div class="planLaneName ' + css + '">' + title + '</div>' +
    steps.map((step) => '<div class="planCell ' + css + '">' + contents(step) + '</div>').join("");
  return '<div class="planScroll" tabindex="0" role="region" aria-label="Passos e Stories no mapa">' +
    '<div class="planGrid" style="--columns:' + steps.length + '">' +
    row("Passos", "planAxis", (step) => nativePlanStep(step)) +
    row("Recorte mínimo", "planSliceLane", (step) => group(true, step)) +
    (!nativePlanSelection.only && steps.some((step) => step.stories.some((entry) => !entry.minimum))
      ? row("Complementos", "planExtraLane", (step) => group(false, step))
      : "") +
    '</div></div>';
}

function nativePlanLayers(journey) {
  const { record, job, roles, steps } = journey;
  const origin = '<div class="planLayerOrigin"><div><h3>Job e necessidade</h3>' +
    (job ? b("rec:" + job.id, esc(job.title) + ic("ArrowUpRight"), "planObject") +
      '<p>' + esc(nativePlanValue(job, "need") || "") + '</p>' : "") +
    '</div><div><h3>Papéis</h3>' +
    roles.map((role) => b("rec:" + role.id, esc(role.title), "planObject")).join("") +
    '</div></div>';
  return '<div class="planLayers">' +
    '<section class="planLayer" aria-label="Job, necessidade e Papéis">' + origin + '</section>' +
    '<section class="planLayer"><h3>Jornada</h3><dl class="planBoundary"><div><dt>Gatilho</dt><dd>' +
    esc(record.trigger || "") + '</dd></div><div><dt>Resultado esperado</dt><dd>' +
    esc(record.outcome || "") + '</dd></div></dl></section>' +
    '<section class="planLayer"><h3>Passos e Stories</h3>' +
    (steps.length ? steps.map((step) => '<div class="planLayerStep">' +
      nativePlanStep(step, true) + '<div class="planLayerStories">' +
      step.stories.filter((entry) => !nativePlanSelection.only || entry.minimum)
        .map((entry) => nativePlanCard(entry, step.record.id)).join("") +
      '</div></div>').join("") : '<p>Os Passos desta jornada aparecerão aqui.</p>') +
    '</section></div>';
}

function nativePlanDetail(journey, step, story) {
  if (!step) return "";
  const record = story || step.record;
  const branchLink = (id, label) => {
    const target = journey.steps.find((item) => item.record.id === nativePlanLinkTo(step.record, id, label));
    return target
      ? nativePlanAnchor(esc(label + " " + target.record.title), { step: target.record.id, story: "" }, "planObject")
      : "";
  };
  return '<section class="planDetail" aria-label="' + (story ? "Detalhe da Story" : "Detalhe do Passo") + '">' +
    '<div class="planDetailHead"><div><span>' +
    esc(story ? (journey.minimum.has(story.id) ? "Story do recorte mínimo" : "Story complementar") : "Passo") +
    '</span><h3 tabindex="-1">' + esc(record.title) + '</h3></div>' +
    '<div>' + b("rec:" + record.id, ic("SquarePen") + "Abrir ficha", "planObject") +
    nativePlanAnchor(ic("X"), { step: "", story: "" }, "planClose", false, ' aria-label="Fechar detalhe"') +
    '</div></div>' +
    (record.summary ? '<p>' + esc(record.summary) + '</p>' : "") +
    (story ? nativePlanAnchor(esc("Passo · " + step.record.title), { story: "" }, "planObject") :
      branchLink("depart", "Desvio de") + branchLink("resume", "Retoma em")) +
    (!story && step.record.outcome ? '<h4>Conclui quando</h4><p>' + esc(step.record.outcome) + '</p>' : "") +
    '</section>';
}

function nativePlanRender(main) {
  const mode = nativePlanMode();
  const { journeys, byId } = nativePlanData();
  const journey = journeys.find((item) => item.record.id === nativePlanSelection.journey) || journeys[0];
  main.className = "planMain";
  if (!journey) {
    main.innerHTML = '<h1>Story Map</h1><p>Cadastre Jornadas e Passos em Experiência para começar.</p>' +
      b("kb:go:journeys", "Abrir Experiência", "planObject");
    return;
  }
  const { record, minimum, primary } = journey;
  const previous = main.querySelector(".planScroll");
  if (previous) nativePlanScroll.set(previous.dataset.journey, previous.scrollLeft);
  const previousHref = document.activeElement?.closest("main a")?.getAttribute("href");
  const previousSelection = main.querySelector(".planDetail h3")?.textContent;
  const selectedStory = nativePlanSelection.story;
  if (!minimum.size) nativePlanSelection.only = false;
  if (!primary.has(selectedStory) || (nativePlanSelection.only && !minimum.has(selectedStory)))
    nativePlanSelection.story = "";
  nativePlanSelection.journey = record.id;
  const step = journey.steps.find((item) => item.record.id === nativePlanSelection.step &&
    (!nativePlanSelection.story || item.stories.some((entry) => entry.record.id === nativePlanSelection.story))) ||
    journey.steps.find((item) => item.record.id === primary.get(nativePlanSelection.story));
  nativePlanSelection.step = step?.record.id || "";
  const story = byId.get(nativePlanSelection.story);
  const tabs = ["stories", "camadas"].map((tab) =>
    '<a href="' + esc(nativePlanHash(tab)) + '"' + (mode === tab ? ' aria-current="page"' : "") + '>' +
    ic(tab === "stories" ? "PanelsTopLeft" : "Layers") + (tab === "stories" ? "Story Map" : "Camadas") + "</a>").join("");
  const canvasLink = '<a href="' + esc(nativePlanHash(mode,{...nativePlanSelection,reading:false})) +
    '">' + ic("Expand") + 'Canvas</a>';
  const side = journeys.map((item) => nativePlanAnchor('<strong>' + esc(item.record.title) +
    '</strong><span>' + item.steps.length + (item.steps.length === 1 ? ' passo · ' : ' passos · ') + item.minimum.size + ' no recorte</span>',
    { journey: item.record.id, step: "", story: "" }, "planJourney", item.record.id === record.id)).join("");
  const slice = minimum.size || record.slice
    ? '<section class="planSlice"><div><h3>Recorte mínimo <span>' + minimum.size + '</span></h3>' +
      nativePlanAnchor(nativePlanSelection.only ? "Mostrar complementos" : "Só o recorte",
        { only: !nativePlanSelection.only }, "planObject", nativePlanSelection.only) +
      '</div>' + (record.slice ? '<p>' + esc(record.slice) + '</p>' : "") + '</section>' : "";
  main.innerHTML = '<div class="planBar"><h1>' + (mode === "stories" ? "Story Map" : "Camadas") +
    '</h1><nav aria-label="Vistas do planejamento">' + tabs + canvasLink + '</nav></div>' +
    '<div class="planLayout"><aside class="planRail" aria-label="Jornadas"><h2>Jornadas</h2>' + side +
    '</aside><div class="planContent"><div class="planJourneyHead"><div><h2>' + esc(record.title) + '</h2><p>' +
    esc(record.summary || "") + '</p></div>' + b("rec:" + record.id, ic("SquarePen") + "Abrir jornada", "planObject") +
    '</div>' + slice + '<div class="planWorkspace' + (step ? ' planHasDetail' : '') + '"><div class="planRoute">' +
    (mode === "stories" ? nativePlanMap(journey) : nativePlanLayers(journey)) +
    '</div>' + nativePlanDetail(journey, step, story) + '</div></div></div>';
  const scroll = main.querySelector(".planScroll");
  if (scroll) {
    scroll.dataset.journey = record.id;
    scroll.scrollLeft = nativePlanScroll.get(record.id) || 0;
    if (step) nativePlanKeepInFrame(scroll,
      scroll.querySelector('.planStory[aria-current="true"]') || scroll.querySelector('.planStep[aria-current="true"]'),
      scroll.querySelector(".planLaneName")?.offsetWidth || 0);
  }
  const detailTitle = main.querySelector(".planDetail h3");
  if (detailTitle && detailTitle.textContent !== previousSelection && previousHref &&
      !previousHref.startsWith("#" + (mode === "stories" ? "camadas" : "stories")))
    detailTitle.focus({ preventScroll: false });
  else if (previousHref)
    [...main.querySelectorAll("a")].find((anchor) => anchor.getAttribute("href") === previousHref)?.focus({ preventScroll: true });
}

