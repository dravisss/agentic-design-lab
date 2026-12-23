// Every plane uses the same coordinates: journey along y, step along x.
const plState = { step: 2, lastJourney: 0, shown: [], observer: null };
function plData() {
  const stories = scopedStories(),
    rs = releases(),
    j = M.focus,
    p = paths[j];
  if (j !== plState.lastJourney || !p[5][plState.step]) {
    plState.step = 0;
    plState.lastJourney = j;
  }
  const s = plState.step;
  const withData = rs.filter((r) => stories.some((t) => t.release === r.id));
  const available = stories.length === allStories().length ? rs : withData;
  plState.shown = plState.shown.filter((id) =>
    available.some((r) => r.id === id),
  );
  const visible = plState.shown.length
    ? available.filter((r) => plState.shown.includes(r.id))
    : available;
  const rows = visible.map((r) => {
    const slice = stories.filter((t) => t.release === r.id);
    const here = slice.filter((t) => t.j === j);
    return {
      r,
      slice,
      steps: new Set(here.map((t) => t.s)).size,
      here,
      selected: here.filter((t) => t.s === s),
    };
  });
  return { stories, available, rows, p, j, s };
}
function plChip(r) {
  return '<i class="plDot" style="--color:' + esc(r.color) + '"></i>';
}
function planesPage() {
  const { stories, available, rows, p, j, s } = plData();
  const count = rows.reduce((n, x) => n + x.slice.length, 0);
  const tabs =
    b(
      "pl:all",
      ic("Layers") + "Todas <small>" + stories.length + "</small>",
      !plState.shown.length ? "plPicked" : "",
    ) +
    available
      .map((r) =>
        b(
          "pl:slice:" + r.id,
          plChip(r) +
            esc(r.title) +
            "<small>" +
            stories.filter((t) => t.release === r.id).length +
            "</small>",
          plState.shown.includes(r.id) ? "plPicked" : "",
          "Alternar " + r.title,
        ),
      )
      .join("");
  const nav = paths
    .map(
      (path, i) =>
        '<div class="plGroup ' +
        (j === i ? "plCurrent" : "") +
        '">' +
        b(
          "pl:journey:" + i,
          "<small>" +
            num(i) +
            "</small><span>" +
            esc(path[0]) +
            "</span>" +
            ic(j === i ? "ChevronDown" : "ChevronRight"),
          "plJourney",
        ) +
        (i === j
          ? path[5]
              .map((u, a) =>
                b(
                  "pl:step:" + a,
                  "<span>" +
                    esc(u[1]) +
                    "</span><small>" +
                    rows.reduce(
                      (n, x) => n + x.here.filter((t) => t.s === a).length,
                      0,
                    ) +
                    "</small>",
                  a === s ? "plStep plHere" : "plStep",
                ),
              )
              .join("")
          : "") +
        "</div>",
    )
    .join("");
  const cards = rows
    .map(({ r, steps, here, selected, slice }) => {
      const target = selected.length ? s : (here[0]?.s ?? slice[0]?.s ?? s);
      const journey = here.length ? j : (slice[0]?.j ?? j);
      return (
        '<div class="plRelease ' +
        (selected.length ? "plIn" : "") +
        '" style="--color:' +
        esc(r.color) +
        '">' +
        b(
          "rel:focus:" + r.id + ":" + journey + ":" + target,
          "<strong>" +
            esc(r.title) +
            "</strong>" +
            ic("ArrowUpRight") +
            "<small><b>" +
            steps +
            "/" +
            p[5].length +
            "</b> passos · " +
            here.length +
            (here.length === 1 ? " story" : " stories") +
            '</small><span><i style="width:' +
            (100 * steps) / p[5].length +
            '%"></i></span>',
          "",
          "Abrir " + r.title + " no Story Map",
        ) +
        "</div>"
      );
    })
    .join("");
  return (
    '<div class="plRoot"><div class="plTabs">' +
    tabs +
    '</div><div class="plLayout"><aside class="plRail">' +
    tag("Jornadas · " + paths.length) +
    nav +
    '</aside><div class="plMain"><div class="plHead"><div>' +
    tag("Jornada " + num(j) + "　·　" + p[2]) +
    h(p[0]) +
    "</div><small>" +
    count +
    " stories no recorte<br>" +
    p[5].length +
    " passos nesta jornada</small></div>" +
    (rows.length
      ? '<div class="plViewport"><div class="plDiagram" style="--layers:' +
        rows.length +
        '"><div id="plArt"></div><div class="plLegend">' +
        cards +
        "</div></div></div>"
      : '<div class="plEmpty">' +
        h("Sem stories neste recorte") +
        text("Altere o filtro de release ou a perspectiva do produto.") +
        "</div>") +
    '<div class="plFooter"><div>' +
    tag("Passo " + num(s)) +
    b("pl:choose", h(p[5][s][1]) + ic("ChevronDown"), "plChoose") +
    '</div><div class="plStoryList">' +
    (rows
      .flatMap((x) =>
        x.selected.map((t) =>
          b(
            "rel:story:" + t.id,
            plChip(x.r) + esc(t.title),
            "",
            x.r.title + " · " + t.title,
          ),
        ),
      )
      .join("") || text("Nenhuma story deste passo nas camadas visíveis.")) +
    '</div></div></div></div><div id="plTip" hidden></div><div id="inspect" hidden></div></div>'
  );
}
function plDraw(el) {
  const { rows, j, s } = plData();
  const w = el.clientWidth,
    h = el.clientHeight;
  if (!w || !h || !rows.length) return;
  const height = h / rows.length;
  const dx = Math.min(w * 0.18, 145),
    left = w * 0.04,
    end = w * 0.946;
  const span = end - left - dx,
    rise = Math.min(height * 0.49, 64),
    depth = Math.min(height * 0.72, 115);
  const base = (y) => height * (y + 0.5) + (rise - depth) / 2;
  const xScale = span / 800,
    yScale = depth / 244;
  const centers = [];
  let layers = "";
  const cell = (a, k) => ({
    x: 42 + k * (749 / paths[a][5].length),
    y: 12 + a * 32,
    width: 749 / paths[a][5].length - 9,
  });
  rows.forEach(({ r, slice, selected }, i) => {
    const color = rlScope.sum && r.id !== rlScope.id ? "#859183" : esc(r.color),
      y = base(i);
    const transform =
      "matrix(" +
      [xScale, -rise / 800, dx / 244, yScale, left, y].join(" ") +
      ")";
    const rect = '<rect width="800" height="244" rx="18"/>';
    layers +=
      '<g style="color:' +
      color +
      '" class="plSheet"><path d="M ' +
      (end - dx * 0.45) +
      " " +
      (y - rise + depth * 0.55) +
      " Q " +
      end +
      " " +
      (y - rise + depth * 0.55) +
      " " +
      (w - 6) +
      " " +
      height * (i + 0.5) +
      " H " +
      w +
      '" stroke="currentColor" opacity=".52" fill="none"/><g transform="translate(0 6)"><g transform="' +
      transform +
      '" fill="currentColor" opacity=".24">' +
      rect +
      '</g></g><g transform="' +
      transform +
      '"><g fill="#fffefa" opacity=".92">' +
      rect +
      '</g><g fill="currentColor" fill-opacity=".058" stroke="currentColor" stroke-width="2.5" stroke-opacity=".48">' +
      rect +
      "</g>";
    paths.forEach((p, a) => {
      const focus = a === j;
      layers +=
        '<circle cx="22" cy="' +
        (25 + 32 * a) +
        '" r="8" fill="currentColor" opacity="' +
        (focus ? 1 : 0.25) +
        '"/>';
      if (focus)
        layers +=
          '<rect x="35" y="' +
          (7 + 32 * a) +
          '" width="754" height="34" rx="9" fill="currentColor" opacity=".15"/>';
      p[5].forEach((u, k) => {
        const { x, y: ty, width } = cell(a, k),
          hits = slice.filter((t) => t.j === a && t.s === k),
          active = focus && s === k;
        const fill = hits.length ? "currentColor" : "#fff";
        layers +=
          '<g class="plBlock" data-a="pl:at:' +
          a +
          ":" +
          k +
          '"><rect x="' +
          x +
          '" y="' +
          ty +
          '" width="' +
          width +
          '" height="24" rx="6" fill="' +
          fill +
          '" fill-opacity="' +
          (hits.length ? (focus ? 0.35 : 0.14) : 0.65) +
          '" stroke="currentColor" stroke-opacity=".35" stroke-width="1.5"/>';
        hits.forEach((t, index) => {
          const tile = (width - 8) / hits.length;
          layers +=
            '<rect x="' +
            (x + 4 + index * tile) +
            '" y="' +
            (ty + 3) +
            '" width="' +
            Math.max(1, tile - 3) +
            '" height="18" rx="4" fill="currentColor" opacity="' +
            (focus ? 0.96 : 0.48) +
            '"/>';
        });
        if (active)
          layers +=
            '<rect x="' +
            x +
            '" y="' +
            ty +
            '" width="' +
            width +
            '" height="24" rx="6" fill="none" stroke="#183c32" stroke-width="4"/>';
        layers += "</g>";
      });
    });
    layers += "</g></g>";
    const anchor = cell(j, s),
      cx = anchor.x + anchor.width / 2,
      cy = anchor.y + 12;
    centers.push({
      x: left + cx * xScale + (dx * cy) / 244,
      y: y - (rise * cx) / 800 + cy * yScale,
      color,
      full: selected.length > 0,
    });
  });
  const lines =
    '<g pointer-events="none"><path d="M' +
    centers.map((pt) => pt.x + " " + pt.y).join(" L") +
    '" stroke="#173e34" stroke-dasharray="4 5" stroke-width="1.5" opacity=".82" fill="none"/>' +
    centers
      .map(
        (pt) =>
          '<circle cx="' +
          pt.x +
          '" cy="' +
          pt.y +
          '" r="6" fill="' +
          (pt.full ? pt.color : "#fff") +
          '" stroke="' +
          (pt.full ? "#fff" : pt.color) +
          '" stroke-width="2.5"/>',
      )
      .join("") +
    "</g>";
  el.innerHTML =
    '<svg width="' +
    w +
    '" height="' +
    h +
    '" viewBox="0 0 ' +
    w +
    " " +
    h +
    '" role="img" aria-label="Planos de releases, faixas por jornada e blocos por story">' +
    layers +
    lines +
    "</svg>";
}
function mountPlanes() {
  plState.observer?.disconnect();
  const el = $("#plArt");
  if (!el) return;
  plState.observer = new ResizeObserver(() => {
    if (el.isConnected) plDraw(el);
    else plState.observer.disconnect();
  });
  plState.observer.observe(el);
  plDraw(el);
  const { rows } = plData();
  // The selected layer opens frontally before yielding to the editable story map.
  const legend = $(".plLegend");
  legend.onclick = async (e) => {
    const btn = e.target.closest("button[data-a]");
    if (!btn || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const i = [...legend.querySelectorAll("button")].indexOf(btn);
    const sheet = el.querySelectorAll(".plSheet")[i];
    if (!sheet || !sheet.animate) return;
    e.stopPropagation();
    if (legend.dataset.opening) return;
    legend.dataset.opening = "1";
    const panel = sheet.lastElementChild;
    const w = el.clientWidth,
      h = el.clientHeight;
    const opts = {
      duration: 240,
      easing: "cubic-bezier(.22,.7,.25,1)",
      fill: "forwards",
    };
    const start = getComputedStyle(panel).transform;
    const top = el.parentElement.parentElement.scrollTop;
    const hh = Math.min(h, el.parentElement.parentElement.clientHeight);
    for (const peer of el.querySelectorAll(".plSheet"))
      if (peer !== sheet) peer.animate([{ opacity: 1 }, { opacity: 0 }], opts);
    for (const peer of [...sheet.children]
      .slice(0, -1)
      .concat(sheet.parentElement.lastElementChild))
      peer.animate([{ opacity: 1 }, { opacity: 0 }], opts);
    await panel
      .animate(
        [
          { transform: start },
          {
            transform:
              "matrix(" +
              [
                (w * 0.9) / 800,
                0,
                0,
                (hh * 0.73) / 244,
                w * 0.05,
                top + hh * 0.12,
              ].join(",") +
              ")",
          },
        ],
        opts,
      )
      .finished.catch(() => {});
    if (legend.isConnected) act(btn.dataset.a);
  };
  const tip = $("#plTip");
  el.onpointerleave = () => (tip.hidden = true);
  el.onpointermove = (e) => {
    const target = e.target.closest(".plBlock");
    if (!target || e.pointerType !== "mouse") {
      tip.hidden = true;
      return;
    }
    const [, , a, k] = target.dataset.a.split(":").map(Number);
    if (tip.hidden || tip.dataset.key !== target.dataset.a) {
      tip.dataset.key = target.dataset.a;
      tip.innerHTML =
        "<small>" +
        esc(paths[a][0]) +
        "</small><strong>" +
        esc(paths[a][5][k][1]) +
        "</strong><div>" +
        rows
          .map(
            ({ r, slice }) =>
              "<span>" +
              plChip(r) +
              slice.filter((t) => t.j === a && t.s === k).length +
              "</span>",
          )
          .join("") +
        "</div>";
      tip.hidden = false;
    }
    const root = $(".plRoot").getBoundingClientRect();
    tip.style.left =
      Math.min(root.width - tip.offsetWidth - 10, e.clientX - root.left + 14) +
      "px";
    const y = e.clientY - root.top;
    tip.style.top =
      (y + tip.offsetHeight + 20 < root.height
        ? y + 16
        : y - tip.offsetHeight - 12) + "px";
  };
}
function planesAction(str) {
  const [, op, id, k] = str.split(":");
  if (op === "choose")
    return show(
      paths[M.focus][0],
      paths[M.focus][5].map((u, s) => row("pl:step:" + s, u[1], u[2])).join(""),
    );
  if (op === "all") plState.shown = [];
  if (op === "slice")
    plState.shown = plState.shown.includes(id)
      ? plState.shown.filter((a) => a !== id)
      : [...plState.shown, id];
  if (op === "journey" || op === "at") {
    M.focus = plState.lastJourney = +id;
    plState.step = k == null ? 0 : +k;
  }
  if (op === "step") plState.step = +id;
  const save = [".plRail", ".plTabs", ".plViewport"].map((sel) => [
    $(sel)?.scrollLeft || 0,
    $(sel)?.scrollTop || 0,
  ]);
  render();
  [".plRail", ".plTabs", ".plViewport"].forEach((sel, i) =>
    $(sel)?.scrollTo(...save[i]),
  );
  const rail = $(".plRail"),
    step = $(".plHere");
  if (step?.offsetHeight && rail) {
    const a = rail.getBoundingClientRect(),
      b = step.getBoundingClientRect();
    if (b.bottom > a.bottom) rail.scrollTop += b.bottom - a.bottom;
    else if (b.top < a.top) rail.scrollTop -= a.top - b.top;
  }
}
