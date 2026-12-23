// As regras locais geram um recorte auditável e não enviam o texto a um serviço.
const askExamples = [
  "Compare a R2 com a R4",
  "Mostre stories sem pesquisa na área",
  "E se uma narrativa pertencer a vários agrupamentos?",
  "Análise visual sem escolha de design",
];
const askKey = `${labEdition.legacyId}-v-investigacoes`;
let askSaved = [],
  askResult,
  askQuery = "";
try {
  askSaved = JSON.parse(labStorage.getItem(askKey) || "[]");
} catch {}
const askN = (n) => n + " " + (n === 1 ? "story" : "stories");
function askParse(raw) {
  let q = norm(raw)
    .trim()
    .replace(/[?!.,;“”"']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const all = allStories(),
    rs = releases(),
    list = [],
    checks = [],
    why = [];
  const impact =
    /\b(grupo|agrupamento|cluster)s?\b/.test(q) &&
    /(varios|diversos|multipl|mais de um|simultane|impact|diferentes|dois)/.test(
      q,
    );
  const consume = (pattern, label, test) => {
    if (pattern.test(q)) {
      checks.push(test);
      why.push(label);
      q = q.replace(pattern, " ");
    }
  };
  const byId = [...q.matchAll(/\b(?:r|release)\s*0*(\d+)\b/g)].map(
    (m) => "r" + m[1],
  );
  if (/sem (?:uma )?release|backlog/.test(q)) {
    byId.push("none");
    q = q.replace(/sem (?:uma )?release|backlog/g, " ");
  }
  q = q.replace(/\b(?:r|release)\s*0*\d+\b/g, " ");
  for (const r of rs) {
    const name = norm(r.title);
    if (q.includes(name)) {
      q = q.replaceAll(name, " ");
      byId.push(r.id);
    }
  }
  const unknown = byId.filter((id) => !rs.some((r) => r.id === id));
  if (unknown.length)
    return {
      error: "Release não encontrada. Tente R2, R4 ou o título da release.",
    };
  const upto =
    /\bate\b|acumulad|cumulativ/.test(q) &&
    byId.length === 1 &&
    byId[0] !== "none";
  for (const [i, r] of rs.entries())
    if (
      byId.includes(r.id) ||
      (upto && i <= rs.findIndex((x) => x.id === byId[0]))
    )
      list.push(r.id);
  if (list.length) why.push(list.map(rlName).join(" + "));
  const screens = new Map(L.screens.map((sc) => [sc.id, sc]));
  const screenCache = new Map();
  const info = (t) => {
    if (!screenCache.has(t.screen)) {
      const sc = screens.get(t.screen),
        rounds = sc ? screenRounds(sc) : [];
      screenCache.set(t.screen, {
        sc,
        rounds,
        notes: sc ? findNotes(sc) : [],
        choice: rounds.some(selected),
      });
    }
    return screenCache.get(t.screen);
  };
  const ctx = storyMap.snapshot();
  consume(
    /(?:n?est[ae]|n?ess[ae]|d[ea]st[ae]|dess[ae]|dessa) jornada(?: atual)?\b/g,
    "Jornada · " + paths[ctx.j][0],
    (t) => t.j === ctx.j,
  );
  consume(
    /(?:n?este|n?esse|deste|desse) passo(?: atual)?\b/g,
    "Passo · " + paths[ctx.j][5][ctx.s]?.[1],
    (t) => t.j === ctx.j && t.s === ctx.s,
  );
  if (/(?:n?este|n?esse|deste|desse) recorte|selecao atual/.test(q)) {
    const pool = new Set(scopedStories().map((t) => t.id));
    consume(
      /(?:n?este|n?esse|deste|desse) recorte|selecao atual/g,
      "No recorte atual",
      (t) => pool.has(t.id),
    );
  }
  if (impact) {
    checks.push(
      (t) =>
        /grupo|agrupamento|cluster/.test(
          norm([t.title, t.description, t.rule, t.tech, t.accept].join(" ")),
        ) ||
        (t.j === 0 && t.s === 3),
    );
    why.push("Hipótese · grupos, evidências e escrita do relatório");
    q = "";
  } else {
    q = q
      .replace(
        /(?:ainda )?nao (?:tem|tenham|possuem|possua|ha|possui|tiveram|receberam|foram|foi)(?: uma?)?/g,
        "sem",
      )
      .replace(/(?:falta|faltam|sem uma?|sem o) /g, "sem ");
    consume(
      /sem (?:evidencias? de )?(?:pesquisas?|estudos? de pesquisa)(?: na area)?/g,
      "Sem investigação na área da tela",
      (t) => !info(t).notes.length,
    );
    consume(
      /com (?:evidencias? de )?pesquisas?(?: na area)?/g,
      "Há investigação na área da tela",
      (t) => !!info(t).notes.length,
    );
    consume(
      /sem (?:escolha|decisao|alternativa escolhida|proposta escolhida)(?: de design)?/g,
      "Tela sem rodada escolhida",
      (t) => !info(t).choice,
    );
    consume(
      /sem (?:interfaces?|telas?|exploracao|prototipos?|rodadas?|design)(?: (?:explorada|prototipada|desenhada|de interface)s?)?/g,
      "Tela sem rodada de exploração vinculada",
      (t) => !info(t).rounds.length,
    );
    consume(
      /sem (?:(?:criterios?|exemplos?) de )?aceite/g,
      "Sem exemplo de aceite",
      (t) => !t.accept?.trim(),
    );
    consume(
      /sem (?:arquitetura|dependencia tecnica)/g,
      "Sem dependência proposta",
      (t) => !t.tech?.trim(),
    );
    consume(
      /sem (?:diagrama|archify)(?: de arquitetura)?/g,
      "Sem diagrama Archify ligado à story",
      (t) => !rl.diagrams?.some((d) => d.story === t.id),
    );
    consume(
      /sem (?:evidencias?|validacao)/g,
      "Sem evidência informada",
      (t) => !rl.proof[t.id]?.note,
    );
    consume(
      /\b(?:lacunas?|pendencias?)\b/g,
      "Sem aceite, dependência, pesquisa ou rodada",
      (t) =>
        !t.accept?.trim() ||
        !t.tech?.trim() ||
        !info(t).notes.length ||
        !info(t).rounds.length,
    );
    for (const [k, rx] of [
      ["Planejado", /\bplanejad[ao]s?\b/g],
      ["Projetado", /\bprojetad[ao]s?\b/g],
      ["Implementado", /\bimplementad[ao]s?\b/g],
    ])
      consume(rx, k, (t) => storyStage(t) === k);
    const matchJ = paths.findIndex((p) => q.includes(norm(p[0])));
    if (matchJ !== -1) {
      why.push(paths[matchJ][0]);
      checks.push((t) => t.j === matchJ);
      q = q.replace(norm(paths[matchJ][0]), " ");
    }
    for (const { u, j, s } of allSteps())
      if (q.includes(norm(u[1]))) {
        checks.push((t) => t.j === j && t.s === s);
        why.push(u[1]);
        q = q.replace(norm(u[1]), " ");
        break;
      }
  }
  const words = q
    .replace(
      /decisoes de arquitetura que precisam ser revistas|decisoes de arquitetura|mudancas de arquitetura|arquitetura afetada|mapa de stories|story map/g,
      " ",
    )
    .split(/[^a-z0-9]+/)
    .filter(
      (w) =>
        w.length > 1 &&
        !/^(com|de|do|da|dos|das|ou|as|os|no|na|em|uma?|que|qual|quais|quem|para|por|sobre|ao|apenas|todos?|todas?|sem|me|mostre|mostrar|mostra|liste|listar|filtre|filtrar|ver|veja|localize|quero|preciso|buscar|busque|encontre|entre|ate|como|mudou|muda|impacto|compare|comparar|comparacao|diferencas?|destaque|destacar|stories|story|passos?|jornadas?|releases?|camadas?|cumulativ[ao]|acumulad[ao]|ainda|somente|tem|quero|abra|abrir)$/.test(
          w,
        ),
    );
  if (words.length) why.push("Termos · " + words.join(", "));
  if (!why.length && !/\b(todas|todos|stories|story|camadas)\b/.test(q))
    return { error: "Tente o nome de uma tela, um passo ou uma release." };
  const data = all.filter((t) => {
    if (
      (list.length && !list.includes(t.release)) ||
      !checks.every((f) => f(t))
    )
      return false;
    if (!words.length) return true;
    const sc = info(t).sc,
      str = norm(
        [
          t.title,
          t.description,
          t.rule,
          t.accept,
          t.tech,
          paths[t.j][0],
          paths[t.j][2],
          paths[t.j][5][t.s][1],
          sc && title(sc),
          sc?.route,
        ].join(" "),
      );
    return words.every((x) =>
      x === "ia"
        ? /\bia\b/.test(str)
        : str.includes(x.length > 4 ? x.replace(/s$/, "") : x),
    );
  });
  if (!why.length) why.push("Todas as stories");
  const j = data[0]?.j,
    s = data[0]?.s;
  return {
    data,
    why,
    impact,
    snap: {
      ids: checks.length || words.length ? data.map((t) => t.id) : null,
      label: raw.trim().slice(0, 65),
      releases: list,
      j,
      s,
      layers: list.length > 1 || /camada/.test(q),
    },
  };
}
function askPreview() {
  const el = $("#askContent");
  if (!askQuery.trim()) {
    el.innerHTML = askHome();
    return;
  }
  const r = (askResult = askParse(askQuery));
  if (r.error) {
    el.innerHTML = text(r.error);
    return;
  }
  const { data, why, snap, impact } = r;
  const diff = snap.releases.length > 1;
  const summary = why.map((x) => "<span>" + esc(x) + "</span>").join("");
  const breakdown = snap.releases
    .map((id) => {
      const rs = data.filter((t) => t.release === id),
        rel = rlBy(id);
      const changes = distinct(
        rs
          .map((t) => t.tech)
          .filter(
            (x) => x && !data.some((y) => y.release !== id && y.tech === x),
          ),
      );
      return (
        "<section>" +
        rlDot(rel) +
        " <strong>" +
        esc(rel.title) +
        "</strong>" +
        text(
          askN(rs.length) +
            " · " +
            distinct(rs.map((t) => t.screen)).length +
            " telas",
        ) +
        (diff && changes.length
          ? "<small>Dependências exclusivas do recorte</small>" +
            text(
              changes.slice(0, 4).join(" / ") +
                (changes.length > 4 ? " +" + (changes.length - 4) : ""),
            )
          : "") +
        "</section>"
      );
    })
    .join("");
  const actions =
    b(
      "ask:apply",
      ic("Focus") + (snap.layers ? "Ver em camadas" : "Ver no mapa"),
      "solid",
    ) +
    b("ask:store", ic("Bookmark") + "Salvar") +
    b("ask:link", ic("Link2"), "", "Copiar link");
  el.innerHTML =
    '<div class="askWhy">' +
    summary +
    "</div>" +
    (data.length
      ? '<div class="askFlex"><strong>' +
        askN(data.length) +
        "</strong>" +
        actions +
        "</div>"
      : text(
          "Nenhuma story corresponde ao recorte. Remova uma condição ou procure outro termo.",
        )) +
    (diff ? '<div class="askDiff">' + breakdown + "</div>" : "") +
    (diff &&
    data.length &&
    snap.releases.includes("r2") &&
    snap.releases.includes("r4") &&
    data.some((t) => t.release === "r2" && t.screen === sid(6).id) &&
    data.some((t) => t.release === "r4" && t.screen === sid(15).id)
      ? "<aside>" +
        tag("Decisão a revisar") +
        text(
          "Se um grupo mudar depois da análise, o relatório deve manter a classificação original da fala ou mostrar o grupo atual? Verifique o vínculo entre narrativa, grupo e citação.",
        ) +
        b("ask:arch", ic("GitBranch") + "Inspecionar dependências", "link") +
        "</aside>"
      : "") +
    (impact
      ? "<aside>" +
        tag("Hipótese de impacto") +
        h("Uma fala, vários grupos") +
        text(
          "No mapa, a mesma narrativa pode aparecer em duas seleções. Guarde o grupo consultado junto à nota. No relatório, conte cada narrativa uma vez pelo ID.",
        ) +
        text(
          "Dois desenhos a comparar no Archify — guardar IDs na narrativa ou criar vínculos com autoria e histórico.",
        ) +
        link("item:screens/" + sid(6).id, "Ver tela") +
        link("build", "Abrir Archify") +
        "</aside>"
      : "") +
    (data.length
      ? '<div class="askHits">' +
        data
          .slice(0, 7)
          .map((t) =>
            row(
              "rel:story:" + t.id,
              t.title,
              rlName(t.release) + " · " + paths[t.j][5][t.s][1],
            ),
          )
          .join("") +
        (data.length > 7
          ? text("Mais " + (data.length - 7) + " no mapa.")
          : "") +
        "</div>"
      : "") +
    (data.length
      ? '<div class="askFoot">' +
        b("ask:design", "Interfaces deste recorte" + ic("ArrowUpRight")) +
        b("ask:arch", "Arquitetura deste recorte" + ic("ArrowUpRight")) +
        "</div>"
      : "");
}
function askHome() {
  return (
    '<div class="askFlex">' +
    b("ask:now", ic("Bookmark") + "Salvar vista atual") +
    b("ask:copy", ic("Link2") + "Copiar link") +
    "</div>" +
    (askSaved.length
      ? tag("Recortes salvos") +
        askSaved
          .map(
            (r, i) =>
              '<div class="askFlex">' +
              b("ask:get:" + i, ic("Bookmark") + esc(r.name), "askMain") +
              b("ask:remove:" + i, ic("X"), "", "Excluir recorte") +
              "</div>",
          )
          .join("")
      : "") +
    tag("Experimente") +
    b(
      "ask:step",
      esc("Neste passo · " + paths[M.focus][5][storyMap.snapshot().s]?.[1]) +
        ic("ArrowRight"),
      "askExample",
    ) +
    askExamples
      .map((s, i) =>
        b("ask:example:" + i, esc(s) + ic("ArrowRight"), "askExample"),
      )
      .join("")
  );
}
function askOpen() {
  askQuery = "";
  askResult = null;
  show(
    "Investigar o projeto",
    '<div id="askLab"><form id="askForm">' +
      ic("Search") +
      '<input type="search" aria-label="Consulta" placeholder="Busque uma story ou descreva um recorte" maxlength="180" autocomplete="off"><button title="Aplicar recorte" aria-label="Aplicar recorte">' +
      ic("CornerDownLeft") +
      '</button></form><div id="askMsg" role="status"></div><div id="askContent"></div><small>Consulta local por termos e regras. Pesquisas são associadas pela área da tela. Rodadas de design não comprovam implementação.</small></div>',
  );
  const q = $("#askForm input");
  q.oninput = () => {
    askQuery = q.value;
    $("#askMsg").textContent = "";
    askPreview();
  };
  $("#askForm").onsubmit = (e) => {
    e.preventDefault();
    if (askQuery.trim() && askResult?.data?.length) act("ask:apply");
  };
  askPreview();
}
async function askAction(str) {
  const [, op, k] = str.split(":");
  if (!op || op === "open") return askOpen();
  const reopen = (value) => {
    askOpen();
    const input = $("#askForm input");
    input.value = value;
    input.oninput();
  };
  if (op === "step") return reopen("Stories deste passo");
  if (op === "example") return reopen(askExamples[k]);
  if (op === "get") return storyMap.apply(askSaved[k].snap);
  if (op === "remove") {
    askSaved.splice(+k, 1);
    labStorage.setItem(askKey, JSON.stringify(askSaved));
    return askOpen();
  }
  const snap = op === "now" || op === "copy" ? storyMap.snapshot() : askResult?.snap;
  if (op === "store" || op === "now") {
    show(
      "Salvar recorte",
      '<form id="askName"><input required maxlength="80" aria-label="Nome do recorte" value="' +
        esc((snap.label || paths[snap.j ?? M.focus][0]).slice(0, 80)) +
        '"><button class="solid">Salvar neste navegador</button></form>',
    );
    $("#askName").onsubmit = (e) => {
      e.preventDefault();
      const name = e.target.querySelector("input").value.trim();
      if (!name) return;
      askSaved.unshift({ name, snap });
      labStorage.setItem(askKey, JSON.stringify(askSaved));
      askOpen();
      $("#askMsg").textContent = "Recorte salvo.";
    };
    return;
  }
  if (op === "copy" || op === "link") {
    const url = storyMap.share(snap);
    reopen(askQuery);
    try {
      await navigator.clipboard.writeText(url);
      if ($("#askMsg")) $("#askMsg").textContent = "Link local copiado.";
    } catch {
      if ($("#askMsg")) {
        $("#askMsg").innerHTML =
          '<input readonly aria-label="Link local" value="' + esc(url) + '">';
        $("#askMsg input").select();
      }
    }
    return;
  }
  if (snap) {
    storyMap.apply(snap);
    if (op === "design" || op === "arch") {
      daState.tab = op === "design" ? "interfaces" : "arch";
      act("design");
    }
  }
}
