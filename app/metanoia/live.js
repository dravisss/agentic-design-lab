const LIVE_ID = "story-0-2-1",
  liveReview = location.hostname.endsWith("-rev.localhost") ||
    (location.hostname === "127.0.0.1" && Number(location.port) % 2 === 1),
  liveOther = location.hostname.endsWith(".localhost")
    ? location.origin.replace(/(-rev)?\.localhost:/, liveReview ? ".localhost:" : "-rev.localhost:")
    : "http://127.0.0.1:" + (Number(location.port) ^ 1);
let live = null,
  liveBusy = false,
  liveOnline = false;
function liveFields() {
  if (!live) return {};
  const { title, description, rule, accept, release } = live;
  return { title, description, rule, accept, release };
}
function liveBadge() {
  return b(
    "co:people",
    "<i></i>" + esc(live?.user.name || "Offline"),
    "coBadge" + (liveOnline ? "" : " off"),
    "Colaboração local",
  );
}
async function liveRequest(url = "story", body, method) {
  const r = await fetch("/api/lab/" + url, {
    method: method || (body ? "POST" : "GET"),
    headers: { "content-type": "application/json" },
    body: body && JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(7000),
  });
  if (!r.ok) {
    const d = await r.json().catch(() => ({}));
    throw new Error(d.error || "Não foi possível sincronizar a ficha.");
  }
  return r.json();
}
async function liveConnect() {
  const session = await liveRequest("session", {});
  live = D.runtime.demo ? await liveRequest() : {user:session.user};
  liveOnline = true;
}
function liveNotice(message) {
  const el = $("#toast");
  clearTimeout(timer);
  el.textContent = message;
  el.className = "show";
  timer = setTimeout(() => (el.className = ""), 4200);
}
async function liveStart() {
  try {
    await liveConnect();
  } catch {
    liveNotice("Caderno indisponível. Consulte os serviços locais.");
  }
  setInterval(async () => {
    if (window.adlProjectStopped || liveBusy || (!D.runtime.demo && liveOnline)) return;
    try {
      const was = liveOnline,
        rev = live?.revision;
      if (!was) await liveConnect();
      if (!D.runtime.demo) return header();
      const next = await liveRequest();
      if (liveBusy || next.revision < live.revision) return;
      if (!was || next.revision !== rev || next.title !== live?.title) {
        live = next;
        liveUpdate();
        if (!was) header();
      }
    } catch {
      if (liveOnline) {
        liveOnline = false;
        header();
        liveNotice("Conexão interrompida. Tentando reconectar…");
      }
    }
  }, 1300);
}
function liveOpenButton() {
  return b(
    "live",
    ic("NotebookPen") +
      "<span>Abrir caderno" +
      (live?.proposal?.status === "pending" ? " · 1 proposta" : "") +
      "</span>" +
      ic("ArrowUpRight"),
    "coOpen",
  );
}
function liveRefreshPanel() {
  const panel = $("#inspect");
  if (!panel || panel.hidden || !panel.querySelector(".coOpen")) return;
  const y = panel.scrollTop,
    opened = panel.querySelector("details")?.open;
  rlOpen(LIVE_ID);
  if (opened && panel.querySelector("details"))
    panel.querySelector("details").open = true;
  panel.scrollTop = y;
}
function liveUpdate() {
  if (storyMap.isActive()) {
    if ($("#inspect .coOpen") && !$("#inspect").hidden) liveRefreshPanel();
    else {
      storyMap.body();
      storyMap.tools();
    }
  }
  if (kbArea()) {
    kbRefresh();
    return;
  }
  if (pos.p === "live" && $("#coDoc")) {
    $("#coHead").innerHTML = liveHead();
    $("#coSide").innerHTML = liveSide();
    $("#coRule").innerHTML = liveRule();
  } else if (pos.p === "live" || pos.p === "design" || pos.p === "biblioteca")
    render();
}
async function liveSave(patch, route = "story", rev = live?.revision) {
  if (!live || liveBusy) return false;
  liveBusy = true;
  try {
    const next = await liveRequest(
      route,
      { ...patch, revision: rev },
      route === "story" ? "PATCH" : "POST",
    );
    live = next;
    liveUpdate();
    return true;
  } catch (e) {
    const el = $("#coError");
    if (el) el.textContent = e.message;
    else liveNotice(e.message);
    return false;
  } finally {
    liveBusy = false;
  }
}
async function liveMove(id) {
  const from = live?.release;
  if (await liveSave({ release: id })) {
    liveNotice("Story movida para " + rlBy(id).title + "  ");
    $("#toast").insertAdjacentHTML(
      "beforeend",
      b("rel:undo:" + LIVE_ID + ":" + from, "Desfazer"),
    );
  }
}
function liveEdit() {
  if (!live) return liveNotice("Caderno indisponível");
  const base = live.revision,
    fields = [
      ["title", "Título"],
      ["description", "Em uma frase"],
      ["rule", "Regra"],
      ["accept", "Exemplo de aceite"],
    ];
  show(
    "Editar story",
    '<form id="coForm">' +
      fields
        .map(
          ([k, n]) =>
            "<label>" +
            n +
            '<textarea required rows="' +
            (k === "title" ? 1 : 3) +
            '" maxlength="' +
            (k === "title" ? 180 : 4000) +
            '" name="' +
            k +
            '">' +
            esc(live[k]) +
            "</textarea></label>",
        )
        .join("") +
      '<p role="alert" id="coError"></p><button class="solid" type="submit">Salvar alterações</button></form>',
  );
  const original = live;
  $("#coForm").onsubmit = async (e) => {
    e.preventDefault();
    const patch = Object.fromEntries(
      [...new FormData(e.target)].filter(([k, v]) => original[k] !== v),
    );
    if (!Object.keys(patch).length || (await liveSave(patch, "story", base)))
      $("dialog").close();
  };
}
function liveEmbed() {
  if (!live) return "";
  return (
    '<section class="coEmbed">' +
    tag("Story vinculada · " + rlBy(live.release).title) +
    b("live", "<span>" + esc(live.title) + "</span>" + ic("ArrowUpRight")) +
    text(live.description) +
    b("co:map", ic("PanelsTopLeft") + " Ver no mapa", "link") +
    "</section>"
  );
}
function liveHead() {
  return (
    '<div class="coMeta">' +
    tag("Story　/　Explorar o mapa") +
    b("co:edit", ic("PenTool") + "Editar ficha", "coText") +
    "</div><h1>" +
    esc(live.title) +
    "</h1>" +
    text(live.description)
  );
}
function liveRule() {
  const q = live.proposal;
  return (
    '<section class="coCriteria"><div>' +
    tag("Regra") +
    text(live.rule) +
    "</div><div>" +
    tag("Exemplo de aceite") +
    text(live.accept) +
    "</div></section>" +
    (q?.status === "pending"
      ? '<div class="coReview">' +
        tag(
          "Sugestão · " +
            q.author +
            (q.source === "cli" ? " · CLI" : " · regras locais"),
        ) +
        text(
          q.text.startsWith(live.accept)
            ? q.text.slice(live.accept.length)
            : q.text,
        ) +
        b("co:yes", "Aceitar", "solid") +
        b("co:no", "Rejeitar", "coText") +
        "</div>"
      : '<div class="coSuggest">' +
        b(
          "co:propose",
          ic("Sparkles") + "Sugerir exemplo de aceite",
          "coText",
          "Agente local com regras predefinidas",
        ) +
        "<small>" +
        (q
          ? q.status === "accepted"
            ? "Sugestão aceita"
            : "Sugestão rejeitada"
          : "Agente local · regras") +
        "</small></div>")
  );
}
function liveSide() {
  const t = rlStoryBy(LIVE_ID),
    r = rlBy(t.release);
  return (
    "<section>" +
    tag("Entrega") +
    b(
      "rel:move:" + LIVE_ID,
      storyBadge(t.release) +
        "<strong>" +
        esc(r.title) +
        "</strong>" +
        ic("ChevronDown"),
      "coRel",
    ) +
    b("co:map", ic("PanelsTopLeft") + "Abrir no Story Map", "coText") +
    "</section>" +
    "<section>" +
    tag("Conexões") +
    b(
      "co:design",
      ic("Layers") + "<span>Design · Experiência</span>" + ic("ArrowUpRight"),
      "coLine",
    ) +
    b(
      "item:screens/" + t.screen,
      ic("Smartphone") + "<span>Mapa de narrativas</span>" + ic("ArrowUpRight"),
      "coLine",
    ) +
    live.links
      .map((l, i) =>
        b(
          "co:read:" + i,
          ic(l.type === "architecture" ? "GitBranch" : "NotebookPen") +
            "<span>" +
            esc(l.title) +
            "</span>" +
            ic("ArrowUpRight"),
          "coLine",
        ),
      )
      .join("") +
    b("co:links", ic("Plus") + "Vincular pesquisa ou diagrama", "coText") +
    "</section>" +
    "<section>" +
    tag("Atividade da ficha") +
    live.history
      .slice(0, 4)
      .map(
        (z) =>
          '<div class="coEntry"><strong>' +
          esc(z.author) +
          "</strong><small>" +
          new Date(z.at).toLocaleTimeString("pt-BR", {
            hour: "2-digit",
            minute: "2-digit",
          }) +
          "</small><span>" +
          esc(z.action) +
          "</span></div>",
      )
      .join("") +
    '</section><a class="coPair" href="' +
    liveOther +
    '/#pagina" target="_blank" rel="noopener">' +
    ic("ArrowUpRight") +
    "Abrir como " +
    (!liveReview ? "Léo" : "Ana") +
    "</a>"
  );
}
function livePage() {
  if (!live) return back() + h("Aguardando o servidor do caderno…");
  const prev = stack.at(-1);
  return (
    '<div id="coDoc"><div class="coCrumbs">' +
    b(
      "back",
      ic("ArrowLeft") +
        (prev?.p === "map"
          ? prev.inspectorReturn?.state.layers
            ? "Camadas"
            : "Story Map"
          : "Voltar"),
      "coText",
    ) +
    '<span>/</span>Da fala ao relatório<span>/</span>Explorar o mapa</div><div class="coGrid"><article><div id="coHead">' +
    liveHead() +
    '</div><div id="coRule">' +
    liveRule() +
    '</div><div class="coMeta coWrite">' +
    tag("Caderno colaborativo") +
    '<small id="coSync">Conectando…</small></div><iframe id="coEditor" title="Editor colaborativo MetanoiaDocs" src="/lab-editor.html?doc=' +
    encodeURIComponent(live.docId) +
    '&compact=1"></iframe></article><aside id="coSide">' +
    liveSide() +
    "</aside></div></div>"
  );
}
function liveAfterRender() {
  if (stack.at(-1)?.p === "live" && pos.p !== "live") {
    const prev = $("main .back");
    if (prev) prev.innerHTML = ic("ArrowLeft") + "Voltar ao caderno";
    else if (!$("main .coBack"))
      $("main").insertAdjacentHTML(
        "afterbegin",
        b("back", ic("ArrowLeft") + "Voltar ao caderno", "coBack coText"),
      );
  }
}
async function liveLinks() {
  const diagrams = await fetch("/generated")
    .then((r) => r.json())
    .catch(() => []);
  const choices = [
    ...lists.research.map((x) => ({
      type: "research",
      id: x.x.id,
      title: x.t,
    })),
    ...diagrams.map((x) => ({
      type: "architecture",
      id: x.id,
      title: x.title,
    })),
  ];
  const rev = live.revision;
  show(
    "Conexões da story",
    '<form id="coLinks">' +
      ["research", "architecture"]
        .map(
          (type) =>
            tag(
              type === "research"
                ? "Investigações da Biblioteca"
                : "Diagramas do Archify",
            ) +
            choices
              .map((x, i) =>
                x.type === type
                  ? '<label><input type="checkbox" value="' +
                    i +
                    '" ' +
                    (live.links.some((l) => l.id === x.id) ? "checked" : "") +
                    ">" +
                    esc(x.title) +
                    "</label>"
                  : "",
              )
              .join(""),
        )
        .join("") +
      '<div><p id="coError"></p><button type="submit" class="solid">Salvar conexões</button></div></form>',
  );
  $("#coLinks").onsubmit = async (e) => {
    e.preventDefault();
    const links = [...e.target.querySelectorAll(":checked")].map(
      (el) => choices[el.value],
    );
    if (await liveSave({ links }, "story", rev)) $("dialog").close();
  };
}
function liveAction(v, k) {
  if (v === "people")
    return show(
      "Colaboração local",
      text(
        "Você está como " +
          (live?.user.name || "visitante") +
          ". A story do mapa de narrativas e seu caderno são compartilhados. As demais stories continuam locais.",
      ) +
        '<a class="coPartner" href="' +
        liveOther +
        '/#pagina" target="_blank" rel="noopener">Abrir como ' +
        (!liveReview ? "Léo" : "Ana") +
        " ↗</a>" +
        row(
          "co:map",
          "Ver story compartilhada",
          "Da fala ao relatório · Explorar o mapa",
        ),
    );
  if (v === "edit") return liveEdit();
  if (v === "map") {
    if (
      pos.p === "live" &&
      stack.at(-1)?.p === "map" &&
      !stack.at(-1).inspectorReturn?.state.layers
    )
      return act("back");
    storyMap.apply({ j: 0, s: 2, level: 2, selected: LIVE_ID });
    rlOpen(LIVE_ID);
    return;
  }
  if (v === "design") {
    return kbGo("journeys");
  }
  if (v === "links") return liveLinks();
  if (v === "read") {
    const l = live.links[+k];
    if (l.type === "architecture") return act("rel:diagram:" + l.id);
    const source = KB.pages.find((p) => !p.archived && p.researchId === l.id);
    if (source) return kbGo(source.id);
    daState.book = "paper";
    daState.q = daState.filter = "";
    daState.reader = lists.research.find((a) => a.x.id === l.id)?.id;
    return act("biblioteca");
  }
  if (v === "propose") return liveSave({}, "propose");
  if (v === "yes" || v === "no")
    return liveSave({ accept: v === "yes" }, "decide");
}
window.addEventListener("message", (e) => {
  if (
    e.origin !== location.origin ||
    e.source !== $("#coEditor")?.contentWindow ||
    e.data?.type !== "lab-editor"
  )
    return;
  const node = $("#coSync");
  if (node)
    node.textContent =
      {
        ready: "Edição ao vivo",
        saved: "Edição ao vivo",
        error: "Editor indisponível",
      }[e.data.event] || node.textContent;
});
