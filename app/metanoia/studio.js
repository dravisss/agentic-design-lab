let studyKey = `${labEdition.legacyId}-integral`,
  versionMode = "study",
  mobilePreview = false;
function thumb(r) {
  if (!r) return "";
  const captured = file(
    D.investigations
      .flatMap((v) => v.options)
      .find((o) => optionRound(o)?.id === r.id && o.image)?.image,
  );
  const src = captured
    ? "/img/" + captured
    : D.photos.includes("/photo/" + r.id + "1160")
      ? "/photo/" + r.id + "1160"
      : "/preview/" + r.id;
  return '<img class="thumbnail" loading="lazy" src="' + src + '" alt="">';
}
function roundBand(rs, action = "open") {
  return (
    '<div class="band">' +
    rs
      .filter(Boolean)
      .map((r) =>
        b(
          action + ":" + r.id,
          thumb(r) +
            tag(
              selected(r)
                ? "Escolhida"
                : archive(r)
                  ? "Arquivada"
                  : section(r.section)?.title || "Estudo",
            ) +
            "<strong>" +
            esc(r.title) +
            "</strong>",
          r.id === active ? "activeRound" : "",
        ),
      )
      .join("") +
    "</div>"
  );
}
const studyOf = (id) =>
  notesNow().find((n) => n.x.options.some((o) => optionRound(o)?.id === id));
function studyFor(r) {
  const study = notesNow().find((n) => n.x.id === studyKey);
  return study?.x.options.some((o) => optionRound(o)?.id === r.id)
    ? study
    : studyOf(r.id);
}
function roundSet() {
  const r = lookup(active),
    study = studyFor(r);
  if (versionMode === "study" && study)
    return study.x.options.map(optionRound).filter(Boolean);
  if (versionMode === "lineage") return family(r);
  if (versionMode === "all") return R;
  if (versionMode === "screen" && r.screen)
    return R.filter((x) => x.screen === r.screen);
  return R.filter((x) => r.section === x.section);
}
function family(r) {
  let ids = new Set([r.id]);
  const walk = (v) => {
    for (const id of [
      v.from,
      v.alsoFrom,
      ...(v.parts || []).map((p) => p.round),
    ])
      if (lookup(id) && !ids.has(id)) {
        ids.add(id);
        walk(lookup(id));
      }
  };
  walk(r);
  return R.filter(
    (v) => ids.has(v.id) || v.from === r.id || v.alsoFrom === r.id,
  ).reverse();
}
function deskPick(compare = false) {
  const r = lookup(active),
    st = studyFor(r);
  if (!st && versionMode === "study")
    versionMode = r.screen ? "screen" : "area";
  if (versionMode === "screen" && !r.screen) versionMode = "area";
  if (compare && roundSet().length < 2)
    versionMode =
      r.screen && R.filter((x) => x.screen === r.screen).length > 1
        ? "screen"
        : "area";
  if (compare && roundSet().length < 2) versionMode = "all";
  show(
    compare ? "Comparar com…" : "Versões e estudos",
    '<div id="picker">' +
      (st ? prose(st.t, st.d) : prose(section(r.section)?.title, r.summary)) +
      '<div class="chips">' +
      [
        ["study", "Estudo"],
        ["screen", "Tela"],
        ["area", "Área"],
        ["lineage", "Genealogia"],
        ["all", "Todas"],
      ]
        .filter(([id]) =>
          id === "study" ? st : id === "screen" ? r.screen : true,
        )
        .map(([id, t]) =>
          b(
            "versions:" + id + ":" + Number(compare),
            t,
            versionMode === id ? "active" : "",
          ),
        )
        .join("") +
      '</div><input type="search" id="find" placeholder="Filtrar as versões visíveis…" aria-label="Filtrar versões"><div id="gallery"></div></div>',
  );
  const q = $("#find");
  q.oninput = () => {
    const rs = roundSet().filter(
      (x) =>
        (!compare || x.id !== active) &&
        norm(x.title + " " + x.id + " " + x.summary).includes(norm(q.value)),
    );
    $("#gallery").innerHTML = !rs.length
      ? text("Nenhuma alternativa neste recorte.")
      : versionMode === "lineage"
        ? rs
            .map((x) =>
              b(
                (compare ? "pair:" : "open:") + x.id,
                thumb(x) +
                  "<span>" +
                  tag(x.id === active ? "Na mesa" : date(x.date)) +
                  "<strong>" +
                  esc(x.title) +
                  "</strong><small>" +
                  esc(
                    x.from
                      ? "Deriva de " + (lookup(x.from)?.title || x.from)
                      : x.summary,
                  ) +
                  "</small></span>",
                "gene",
              ),
            )
            .join("")
        : roundBand(rs, compare ? "pair" : "open");
  };
  q.oninput();
}
function deskHome() {
  return (
    start("Estudos", "Escolha uma pergunta para trabalhar") +
    '<div class="heading">' +
    link("studio", "Retomar " + lookup(active).title) +
    link("list:rounds", "Todas as rodadas") +
    '</div><div class="collections">' +
    notesNow()
      .filter((n) => n.x.options.some(optionRound))
      .map((n) =>
        b(
          "study:" + n.x.id,
          thumb(n.x.options.map(optionRound).find(Boolean)) +
            tag(
              n.group +
                " · " +
                n.x.options.filter(optionRound).length +
                " versões",
            ) +
            h(n.t) +
            text(n.d),
          "collection",
        ),
      )
      .join("") +
    "</div>"
  );
}
function toolsBar() {
  const r = lookup(active),
    st = studyFor(r);
  $("#tools").innerHTML =
    "<div>" +
    b("pinboard:rounds/" + active, ic("Pin"), "", "Levar à Mesa") +
    b("desks", ic("LayoutGrid"), "", "Escolher estudo") +
    b(
      "context",
      esc(st?.t || section(r.section)?.title) + " " + ic("NotebookPen"),
      "pick",
      "Pesquisa e notas",
    ) +
    "</div><div>" +
    b("pick", ic("History") + "Versões", "sub") +
    b(
      "compare",
      other ? "Encerrar comparação" : ic("Columns2") + "Comparar",
      "sub",
    ) +
    b(
      "device",
      ic("Smartphone"),
      mobilePreview ? "active" : "",
      "Alternar largura de celular",
    ) +
    b("wide", ic("Maximize"), "", "Alternar foco") +
    b("list:delivery", ic("PackageOpen"), "", "Preparar entrega") +
    "</div>";
  $("#frames").classList.toggle("mobilePreview", mobilePreview);
}
function context() {
  const r = lookup(active),
    st = studyFor(r);
  show(
    "Contexto do estudo",
    '<div class="context">' +
      tag(st?.t || section(r.section)?.title) +
      h(st?.d || r.title) +
      text(st?.x.finding || r.summary) +
      prose("O que observar", st?.x.next || r.summary) +
      (st ? link("item:" + st.id, "Ler investigação") : "") +
      b("note", ic("Plus") + "Nota local", "sub") +
      notes
        .filter((n) => n.id === active)
        .map((n) => text(n.text))
        .join("") +
      roundBand(st ? st.x.options.map(optionRound) : family(r)) +
      link("item:rounds/" + active, "Abrir origens da rodada") +
      "</div>",
  );
}
