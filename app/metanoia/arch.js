const arPlans = [
  {
    title: "Grupos na narrativa",
    body: `Pesquisadora -> Mapa | escolhe grupos
Mapa -> API | envia seleção
API -> Narrativas | grava IDs
API -> Grupos | valida IDs`,
    note: "Guardar os IDs dos grupos junto à narrativa simplifica a leitura do mapa. Remover um grupo exige limpar referências em cada narrativa. A nota precisa guardar o grupo observado no momento da coleta.",
  },
  {
    title: "Vínculos independentes",
    body: `Pesquisadora -> Mapa | escolhe grupos
Mapa -> API | envia seleção
API -> Vínculos | grava pares
API -> Narrativas | consulta fala
API -> Grupos | valida IDs`,
    note: "Cada vínculo guarda narrativa, grupo e autoria. O mapa passa a combinar duas leituras. O relatório pode citar um vínculo específico, desde que a exclusão preserve seu histórico.",
  },
  { title: "", body: "", note: "" },
  {
    title: "Mapa semântico e rede",
    body: "Projeto -> Rede | falas disponíveis\nProjeto -> Painel | une pelo ID\nPainel -> Dispersão | com pontos\nPainel -> Cartões | modo semântico",
    note: "A rede recebe as narrativas do projeto. A dispersão exige coordenadas e um grupo definido. Os cartões de grupos aparecem no modo semântico com pontos disponíveis. Fonte — app/dashboard/page.tsx, linhas 133–164, 255–256, 337–350, 373–382 e 417–426.",
    reference: true,
  },
];
// state
let arVersions = null,
  arId = "",
  arSecond = "",
  arBusy = false,
  arError = "",
  arDraft = null,
  arWide = false;
const arFind = (id) => arVersions?.find((v) => v.id === id);
const arMemo = () =>
  JSON.parse(labStorage.getItem(`${labEdition.legacyId}-architecture-decisions`) || "[]");
function arRead() {
  if ($("#arTitle"))
    arDraft = {
      ...arDraft,
      title: $("#arTitle").value,
      body: $("#arBody").value,
      note: $("#arNote").value,
    };
}
function arChoices(v, action, except = "") {
  return (
    '<select aria-label="Versão do diagrama" onchange="archAction(\'ar:' +
    action +
    ":'+this.value)\">" +
    arVersions
      .map((z, i) =>
        z.id === except
          ? ""
          : '<option value="' +
            z.id +
            '" ' +
            (v?.id === z.id ? "selected" : "") +
            ">v" +
            (arVersions.length - i) +
            " · " +
            esc(z.title) +
            "</option>",
      )
      .join("") +
    "</select>"
  );
}
function arFrame(v, second = false) {
  if (!v)
    return '<div class="ardry">Descreva a primeira relação para começar.</div>';
  const parent = arFind(v.base);
  return (
    '<section class="arframe"><div class="arr">' +
    ((rl.diagrams || []).find((d) => d.id === v.id)
      ? b(
          "rel:story:" + (rl.diagrams || []).find((d) => d.id === v.id).story,
          "Story de origem",
          "link",
        )
      : "") +
    arChoices(v, second ? "second" : "view", second ? arId : arSecond) +
    '<a title="Abrir em outra aba" target="_blank" rel="noopener" href="/generated/' +
    v.id +
    '">' +
    ic("ArrowUpRight") +
    "</a>" +
    b("pinboard:generated/" + v.id, ic("Pin"), "", "Levar à Mesa") +
    b("ar:decide:" + v.id, ic("Bookmark") + "Registrar decisão") +
    '</div><div class="arscale"><iframe onload="arFit(this)" title="' +
    esc(v.title) +
    '" sandbox="allow-scripts allow-downloads" src="/generated/' +
    v.id +
    '"></iframe></div>' +
    '<div class="arcaption">' +
    tag(
      (v.reference ? "Código · 893dc15420 · " : "Proposta · ") +
        new Date(v.date).toLocaleString("pt-BR") +
        (parent ? " · de " + parent.title : ""),
    ) +
    text(v.note || "Sem justificativa registrada.") +
    "</div></section>"
  );
}
function archPage() {
  if (!arVersions) {
    if (!arBusy) {
      arBusy = true;
      fetch("/generated")
        .then((r) => r.json())
        .then((v) => {
          arVersions = v;
          arId = v.some((item) => item.id === arId)
            ? arId
            : (v.find((e) => e.title === arPlans[1].title) || v[0])?.id || "";
        })
        .catch(() => {
          arVersions = [];
          arError = "Histórico indisponível.";
        })
        .finally(() => {
          arBusy = false;
          if (pos.p === "build") render();
        });
    }
    return "Abrindo o histórico local…";
  }
  const v = arFind(arId),
    peer = arFind(arSecond);
  if (!arDraft) arDraft = { ...(v || arPlans[0]), base: arId };
  const edit =
    '<aside oninput="arRead();arStatus()">' +
    tag(
      arDraft.reference
        ? "Código · 893dc15420 · editar cria proposta"
        : "Rascunho · nova versão",
    ) +
    '<div class="arr artemplates">' +
    ["IDs no registro", "Vínculos", "Vazio", "Código atual"]
      .map((t, i) => b("ar:plan:" + i, t))
      .join("") +
    "</div>" +
    '<label>Título<input id="arTitle" maxlength="90" value="' +
    esc(arDraft.title) +
    '"></label>' +
    '<label>Relações <small>Origem -> Destino | ação</small><textarea rows="7" id="arBody" placeholder="Mapa -> API | consulta">' +
    esc(arDraft.body) +
    "</textarea></label>" +
    b("ar:lines", ic("PenTool") + "Editar ligações", "arLinkEdit") +
    '<label>Consequências<textarea rows="5" id="arNote" maxlength="900">' +
    esc(arDraft.note) +
    "</textarea></label>" +
    '<button data-a="ar:make" class="armake" ' +
    (arBusy ? "disabled" : "") +
    ">" +
    ic("GitFork") +
    (arBusy ? "Gerando e verificando…" : "Gerar com Archify") +
    "</button>" +
    (arError ? '<p role="alert">' + esc(arError) + "</p>" : "") +
    `<small>O Archify cria uma versão local a partir das relações. Os dados do ${labEdition.legacyName} ficam intactos.</small></aside>`;
  return (
    '<div id="archlab"><div class="arr arbar">' +
    b("back", ic("ArrowLeft"), "", "Voltar") +
    tag(`${labEdition.legacyName} · Arquitetura`) +
    b("diagrams", "Diagramas de referência " + ic("ArrowUpRight")) +
    b("ar:history", ic("History") + "Decisões · " + arMemo().length) +
    (arVersions.length > 1
      ? b(
          "ar:compare",
          ic("Columns2") + (peer ? "Voltar à edição" : "Comparar versões"),
          "arcontrast",
        )
      : "") +
    (!peer
      ? b(
          "ar:wide",
          ic(arWide ? "PenTool" : "Maximize") + (arWide ? "Editar" : "Ampliar"),
        )
      : "") +
    "</div>" +
    "<h1>" +
    esc(
      arDraft.title === arPlans[0].title || arDraft.title === arPlans[1].title
        ? "Uma narrativa, vários grupos"
        : "Desenhar arquitetura",
    ) +
    "</h1>" +
    '<div class="arr arref">' +
    (paths[arDraft.context?.[0]]?.[5]?.[arDraft.context?.[1]]
      ? tag("Passo de origem") +
        b(
          "step:" + arDraft.context.join(":"),
          esc(paths[arDraft.context[0]][5][arDraft.context[1]][1]) +
            ic("ArrowUpRight"),
        )
      : tag("Estudo de agrupamentos") +
        b("ar:impact", "Mapa, regras e relatório " + ic("ChevronDown")) +
        "<span>·</span> " +
        b("step:0:2", "Explorar o mapa " + ic("ArrowUpRight"))) +
    "</div>" +
    '<div class="argrid ' +
    (peer ? "arcompare" : arWide ? "arwide" : "") +
    '">' +
    (peer || arWide ? "" : edit) +
    '<div class="arPrimary">' +
    (!peer && !arWide
      ? '<div id="arWarning" ' +
        (arDirty() ? "" : "hidden") +
        ">Versão anterior em exibição. Gere o rascunho para ver as alterações.</div>"
      : "") +
    arFrame(v) +
    "</div>" +
    (peer ? arFrame(peer, true) : "") +
    "</div></div>"
  );
}
async function archAction(str) {
  const [, action, key] = str.split(":");
  if (arBusy) return;
  arRead();
  arError = "";
  if (action === "lines") return arLineList();
  if (action === "line") return arEditLine(+key);
  if (action === "drop") {
    arDraft.body = arDraft.body
      .split("\n")
      .filter((v, i) => i !== +key)
      .join("\n");
    return render();
  }
  if (action === "impact")
    return show(
      "Uma narrativa, vários grupos",
      tag("Contexto documentado") +
        text(
          `O mapa de arquitetura do ${labEdition.legacyName} descreve um campo de grupo em cada narrativa e uma coleção de grupos por projeto.`,
        ) +
        tag("Hipótese da rodada") +
        text(
          "A pesquisadora quer associar uma fala a mais de um grupo sem duplicar o trecho. A nota deve conservar o grupo consultado, mesmo depois de uma reclassificação.",
        ) +
        prose(
          "Relatório",
          "Contar narrativas por ID evita somar a mesma fala duas vezes. As contagens por grupo podem se sobrepor.",
        ) +
        link("item:screens/" + sid(6).id, "Ver interface do mapa") +
        link("diagram:architecture", "Consultar referência técnica"),
    );
  if (action === "view") {
    arId = key;
    arDraft = null;
  }
  if (action === "second") arSecond = key;
  if (action === "plan") arDraft = { ...arPlans[+key], base: "" };
  if (action === "wide") arWide = !arWide;
  if (action === "compare") {
    arWide = false;
    arSecond = arSecond
      ? ""
      : (
          arVersions.find(
            (z) => z.title === arPlans[0].title && z.id !== arId,
          ) ||
          arVersions.find((z) => !z.reference && z.id !== arId) ||
          arVersions.find((z) => z.id !== arId)
        )?.id;
  }
  if (action === "history")
    return show(
      "Decisões locais",
      arMemo()
        .map((m) =>
          row(
            "ar:recover:" + m.id,
            arFind(m.id)?.title || "Versão indisponível",
            m.date + " · " + m.text,
          ),
        )
        .join("") || text("Registre a razão da escolha em uma versão."),
    );
  if (action === "recover" && arFind(key)) {
    arSecond = "";
    arId = key;
    arDraft = null;
  }
  if (action === "decide")
    return show(
      "Registrar decisão",
      tag("Escolha local · " + arFind(key).title) +
        text("O que justifica esta escolha e qual custo você aceita?") +
        '<textarea id="arReason" rows="5" maxlength="1200"></textarea>' +
        b("ar:record:" + key, "Registrar", "armake"),
    );
  if (action === "record") {
    const reason = $("#arReason").value.trim();
    if (!reason) return archAction("ar:decide:" + key);
    labStorage.setItem(
      `${labEdition.legacyId}-architecture-decisions`,
      JSON.stringify([
        { date: new Date().toLocaleString("pt-BR"), id: key, text: reason },
        ...arMemo(),
      ]),
    );
    render();
    return archAction("ar:history");
  }
  if (action === "make") {
    const payload = JSON.stringify(arDraft);
    arBusy = true;
    render();
    document
      .querySelectorAll("#archlab aside input,#archlab aside textarea")
      .forEach((e) => (e.disabled = true));
    try {
      const r = await fetch("/generated", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
      });
      const obj = await r.json();
      if (!r.ok) throw Error(obj.error || "Não foi possível gerar.");
      if (arDraft.story) {
        (rl.diagrams ??= []).unshift({
          id: obj.id,
          title: obj.title,
          story: arDraft.story,
          release: rlStoryBy(arDraft.story).release,
        });
        rlSave();
      }
      arVersions.unshift(obj);
      arId = obj.id;
      arDraft = null;
    } catch (e) {
      arError = e.message;
    } finally {
      arBusy = false;
    }
  }
  if (pos.p === "build") render();
}

function arFit(frame) {
  const host = frame.parentElement;
  const obs = new ResizeObserver(() => {
    if (!frame.isConnected) {
      obs.disconnect();
      return;
    }
    const scale = Math.min(1, host.clientWidth / 950);
    frame.style.width = host.clientWidth / scale + "px";
    frame.style.height = host.clientHeight / scale + "px";
    frame.style.transform = "scale(" + scale + ")";
  });
  obs.observe(host);
}

function arDirty() {
  return ["title", "body", "note"].some(
    (key) => arDraft?.[key] !== arFind(arId)?.[key],
  );
}
function arStatus() {
  const warning = $("#arWarning");
  if (warning) warning.hidden = !arDirty();
}
function arEditLine(i) {
  const lines = arDraft.body.split("\n"),
    existing = lines[i] || "";
  const [from, to, rel] = existing.split(/->|\|/).map((v) => v.trim());
  const entities = distinct(
    lines
      .flatMap((l) => l.split("|")[0].split("->"))
      .map((v) => v.trim())
      .filter(Boolean),
  );
  show(
    existing ? "Editar ligação" : "Nova ligação",
    '<datalist id="arNodes">' +
      entities.map((e) => '<option value="' + esc(e) + '"></option>').join("") +
      '</datalist><form id="arLine">' +
      ["Origem", "Destino", "Ação"]
        .map(
          (t, k) =>
            "<label>" +
            t +
            '<input required maxlength="48" pattern="[^&lt;&gt;|]+" ' +
            (k !== 2 ? 'list="arNodes"' : "") +
            ' value="' +
            esc([from, to, rel][k]) +
            '"></label>',
        )
        .join("") +
      '<button class="solid">Aplicar ao rascunho</button></form>' +
      (existing ? b("ar:drop:" + i, "Retirar ligação") : ""),
  );
  $("#arLine").onsubmit = (e) => {
    e.preventDefault();
    const [a, z, r] = [...e.target.querySelectorAll("input")].map((el) =>
      el.value.trim(),
    );
    if (!a || !z || !r || a === z) {
      e.target.querySelectorAll("input")[1].focus();
      return;
    }
    lines[i] = a + " -> " + z + " | " + r;
    arDraft.body = lines.filter(Boolean).join("\n");
    $("dialog").close();
    render();
  };
}
function arLineList() {
  return show(
    "Ligações do rascunho",
    b(
      "ar:line:" + arDraft.body.split("\n").length,
      ic("Plus") + "Nova ligação",
      "solid",
    ) +
      arDraft.body
        .split("\n")
        .map((v, i) =>
          v.trim()
            ? row(
                "ar:line:" + i,
                v.replace("->", "→").split("|")[0],
                v.split("|")[1],
                "PenTool",
              )
            : "",
        )
        .join(""),
  );
}
function arFromStep(j, s, t = null) {
  const u = paths[j][5][s],
    sc = sid(u[0]),
    clean = (v) => v.replace(/[<>|]/g, " ").slice(0, 48);
  arDraft = {
    title: t?.title || u[1],
    body: [
      clean(paths[j][2]) + " -> " + clean(title(sc)) + " | " + clean(u[1]),
      clean(title(sc)) +
        " -> " +
        clean(t?.tech || u[7]) +
        " | " +
        clean(t?.title || u[2]),
    ].join("\n"),
    note: t
      ? t.rule + " " + t.accept
      : "Hipótese a partir do passo “" + u[1] + "”. " + u[5] + " " + u[6],
    base: "",
    context: [j, s],
    story: t?.id,
  };
  arSecond = "";
  arWide = false;
  act("build");
}
