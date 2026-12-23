const capNames = [
  "Medição de cobertura",
  "Gestão de acessos",
  "Consulta de assinatura",
  "Conciliação de créditos",
  "Ativação de plano",
  "Agrupamento semântico",
  "Exploração de narrativas",
  "Edição de roteiro",
  "Gestão de entrevistas",
  "Grafo de conhecimento",
  "Registro de consentimento",
  "Encaminhamento de acesso",
  "Rastreabilidade de fontes",
  "Entrada no aplicativo",
  "Troca de projeto",
  "Síntese com evidências",
  "Conversa em tempo real",
  "Convite à entrevista",
  "Encerramento de sessão",
  "Configuração da coleta",
  "Validação de acesso",
  "Identificação da conta",
  "Seleção de plano",
  "Gestão do perfil",
];
const chapters = [
  ["O produto", `Por que existe o ${labEdition.legacyName} e onde termina seu escopo?`],
  ["Pessoas e necessidades", "Quem precisa avançar e em que circunstâncias?"],
  ["Pesquisa", "Que evidências sustentam as decisões de design?"],
  ["Experiência", "Como acompanhar uma fala até a síntese?"],
  ["Domínio", "Que conceitos e regras atravessam os percursos?"],
  ["Design", "Como as escolhas visuais dão forma ao produto?"],
  ["Arquitetura", "Como o sistema transforma uma entrevista em informação?"],
  ["Evolução", "O que já foi escolhido e o que continua em aberto?"],
];
const diagTypes = {
  architecture: "Arquitetura",
  dataflow: "Fluxo de dados",
  sequence: "Sequência",
  workflow: "Fluxo de trabalho",
  lifecycle: "Estados",
  erd: "Modelo de dados",
  class: "Classes",
  timeline: "Linha do tempo",
  waterfall: "Processamento paralelo",
};
const chapterLink = (i) => row("chapter:" + i, chapters[i][0], chapters[i][1]);
const portrait = (n) => '<div class="portrait">' + ic(n) + "</div>";
const allSteps = () =>
  paths.flatMap((p, j) => p[5].map((u, s) => ({ u, j, s })));
const distinct = (a) => [...new Set(a)];
function actorCard(actor) {
  return paths
    .map((p, j) =>
      p[2] !== actor
        ? ""
        : '<article class="job">' +
          tag("Necessidade · " + p[0]) +
          h(p[1]) +
          prose("Circunstância", p[3]) +
          prose("Sinal de conclusão", p[4]) +
          link("journey:" + j, "Explorar jornada") +
          "</article>",
    )
    .join("");
}
function notesNow() {
  return lists.research.filter(
    (n) =>
      !lists.research.some(
        (k) => k.x.id === n.x.id && k.x.version > n.x.version,
      ),
  );
}
const strands = [
  [
    "Da fala ao achado",
    "Como manter contexto e desacordo na síntese?",
    [
      `${labEdition.legacyId}-integral`,
      "mapa-investigar-evidencias",
      "origem-fala",
      "ressalva",
    ],
  ],
  [
    "Ler o mapa",
    "Como interpretar a distribuição de muitas falas?",
    ["instrumento-escala", "leitura-espacial", "critica-quatro-modos"],
  ],
  [
    "Modos de análise",
    "Como comparar sem perder o lugar?",
    [
      "estudos-net-antes-07",
      "estudos-groups-antes-07",
      "estudos-mood-antes-07",
      "rede-sentimento-campo",
    ],
  ],
  [
    "Produto e navegação",
    "O que ajuda a reconhecer o projeto e retomar o trabalho?",
    ["central-cobertura", "retorno-lote", "marca-leitura"],
  ],
];
function investigation() {
  const all = notesNow(),
    mode = pos.topic || "Perguntas";
  return (
    '<p class="intro">' +
    all.length +
    " investigações em " +
    lists.research.length +
    ' registros. Cada pergunta reúne suas versões e os estudos de origem.</p><div class="chips">' +
    ["Perguntas", "Achados", "Em aberto", "Cronologia", "Fontes"]
      .map((m) => b("topic:" + m, m, mode === m ? "active" : ""))
      .join("") +
    "</div>" +
    (mode === "Cronologia"
      ? lists.research
          .map((n) =>
            row(
              "item:" + n.id,
              n.t,
              date(n.x.date) + " · v" + n.x.version + " · " + n.d,
            ),
          )
          .join("")
      : mode === "Fontes"
        ? links(lists.refs.map((v) => v.id)) +
          all
            .map((n) =>
              group(
                n.t,
                n.x.sources
                  .map((s) => text((s.path || s.url) + " · " + s.note))
                  .join(""),
              ),
            )
            .join("")
        : strands
            .concat([
              [
                "Outras investigações",
                "",
                all
                  .filter((n) => !strands.some((s) => s[2].includes(n.x.id)))
                  .map((n) => n.x.id),
              ],
            ])
            .map(([t, q, ids], idx) => {
              const ns = ids
                .map((id) => all.find((n) => n.x.id === id))
                .filter(Boolean);
              return ns.length
                ? '<section class="strand">' +
                    tag("Linha " + num(idx)) +
                    h(t) +
                    text(q) +
                    ns
                      .map((n) =>
                        b(
                          "item:" + n.id,
                          "<div><small>" +
                            esc(n.t) +
                            "　·　v" +
                            n.x.version +
                            "</small><strong>" +
                            esc(
                              mode === "Achados"
                                ? n.x.finding
                                : mode === "Em aberto"
                                  ? n.x.open
                                  : n.d,
                            ) +
                            "</strong></div>" +
                            ic("ArrowUpRight"),
                          "researchLink",
                        ),
                      )
                      .join("") +
                    "</section>"
                : "";
            })
            .join("")) +
    link("list:research", "Consultar todos os registros")
  );
}
function chapter(i) {
  const [name, question] = chapters[i],
    actors = distinct(paths.map((p) => p[2]));
  let html = "";
  if (i === 0)
    html =
      "<blockquote>" +
      esc(P.vision) +
      "</blockquote>" +
      prose("Problema", P.problem) +
      prose("Princípios", P.principles.join(" · ")) +
      prose("Limites", P.scope) +
      prose("Organização", P.shell) +
      prose("Modelo de dados", P.data) +
      internal(["areas", "vision"]);
  if (i === 1)
    html =
      tag("Hipóteses de trabalho") +
      actors
        .map((a, k) =>
          group(
            a[0].toUpperCase() +
              a.slice(1) +
              " · " +
              paths.filter((p) => p[2] === a).length +
              " percurso(s)",
            actorCard(a),
            !k,
          ),
        )
        .join("");
  if (i === 2) html = investigation();
  if (i === 3)
    html =
      tag("Modelagem proposta") +
      paths
        .map((p, j) =>
          group(
            p[0],
            text(p[1]) +
              p[5]
                .map((u, s) =>
                  row(
                    "item:models/" + j + "-" + s,
                    u[1],
                    stepIntent[j][s] + " · " + rlCount(rlStep(j, s).length),
                  ),
                )
                .join("") +
              link("journey:" + j, "Localizar no canvas"),
            j === 0,
          ),
        )
        .join("");
  if (i === 4)
    html =
      tag("Vocabulário proposto") +
      prose("Modelo de dados", P.data) +
      distinct(allSteps().map((o) => o.u[4]))
        .sort()
        .map((t) =>
          group(
            t,
            allSteps()
              .filter((o) => o.u[4] === t)
              .map(
                ({ u, j, s }) =>
                  prose(u[1], u[5]) +
                  text("Evento proposto · " + events[u[0]]) +
                  link("step:" + j + ":" + s, paths[j][0]),
              )
              .join(""),
          ),
        )
        .join("");
  if (i === 5)
    html =
      prose("Identidade em uso", P.brand) +
      roundBand(
        ["estudio-livro-2", "instrumento-campo", "campo-biblioteca"].map(
          lookup,
        ),
      ) +
      L.guidelines.map(text).join("") +
      internal(["design", "tokens", "components"]) +
      link("library", "Explorar coleções");
  if (i === 6)
    html =
      prose("Da coleta à análise", P.data) +
      row(
        "build",
        "Desenhar arquitetura",
        "Criar e comparar versões com Archify",
        "GitBranch",
      ) +
      diagramList();
  if (i === 7)
    html =
      prose(
        "Escolhas registradas",
        "As escolhas a seguir valem para escopos diferentes. Outras versões permanecem abertas para exploração.",
      ) +
      roundBand(Object.values(D.choices).map(lookup)) +
      links(lists.choices.map((v) => v.id)) +
      internal(["history", "rounds", "delivery"]);
  return (
    '<div class="reader"><aside>' +
    tag("Sumário") +
    chapters
      .map(([t], n) =>
        b(
          "chapter:" + n,
          "<small>" + num(n) + "</small>" + t,
          n === i ? "currentCh" : "",
        ),
      )
      .join("") +
    "</aside><article>" +
    tag(`${labEdition.legacyName}　 /　 Capítulo ` + num(i)) +
    "<h1>" +
    name +
    '</h1><p class="lead">' +
    question +
    "</p>" +
    html +
    "<footer>" +
    (i
      ? link("chapter:" + (i - 1), "← " + chapters[i - 1][0])
      : link("home", "Capa")) +
    (i < 7
      ? link("chapter:" + (i + 1), chapters[i + 1][0])
      : link("home", "Voltar à capa")) +
    "</footer></article></div>"
  );
}
function diagramList() {
  return Object.entries(diagTypes)
    .filter(([k]) => D.diagrams[k])
    .map(([k, name]) =>
      row("diagram:" + k, name, D.diagrams[k].title, "GitBranch"),
    )
    .join("");
}
function diagramPage(k) {
  const d = D.diagrams[k];
  return (
    '<div class="diagTop">' +
    b("back", ic("ArrowLeft"), "", "Voltar") +
    '<select aria-label="Tipo de diagrama" id="diagramSelector">' +
    Object.keys(D.diagrams)
      .map(
        (id) =>
          '<option value="' +
          id +
          '" ' +
          (id === k ? "selected" : "") +
          ">" +
          diagTypes[id] +
          "</option>",
      )
      .join("") +
    `</select><small>Archify · ${labEdition.legacyName} · revisão ` +
    d.revision.slice(0, 10) +
    "</small>" +
    b("wide", ic("Maximize"), "", "Alternar foco") +
    '</div><iframe class="diagram" sandbox="allow-scripts allow-downloads" title="' +
    esc(d.title) +
    '" src="/arch/' +
    k +
    '"></iframe>'
  );
}
function folio() {
  return (
    start("Acervo", `Coleções do ${labEdition.legacyName}`) +
    '<div class="collections">' +
    [
      [
        "screens",
        "Produto existente",
        "Telas, rotas e estados observados.",
        "campo-admin",
      ],
      [
        "components",
        "Sistema de design",
        "Componentes, tokens, padrões e identidade.",
        "campo-biblioteca",
      ],
      [
        "studies",
        "Estudos visuais",
        "Direções de marca e estudos de interação.",
        "estudio-livro-2",
      ],
      [
        "refs",
        "Repertório",
        "Fontes, inventários e referências documentadas.",
        "estudio-site-4",
      ],
      [
        "rounds",
        "Memória visual",
        "Versões, origens e escolhas por área.",
        "rede-campo",
      ],
      [
        "surfaces",
        "Superfícies",
        "Abas, diálogos, estados e variações.",
        "campo-interviews",
      ],
    ]
      .map(([id, t, d, r], i) =>
        b(
          "list:" + id,
          thumb(lookup(r)) +
            tag(num(i) + "　/　" + lists[id].length + " registros") +
            h(t) +
            text(d),
          "collection",
        ),
      )
      .join("") +
    '<div class="columns"><section>' +
    internal(["tokens", "design", "choices"]) +
    "</section><section>" +
    internal(["audit", "experiments", "areas"]) +
    "</section></div>"
  );
}
function researchExtra(v) {
  const ns = notesNow(),
    index = ns.findIndex((n) => n.x.id === v.id);
  const rs = v.options.map(optionRound).filter(Boolean);
  return (
    '<div class="related">' +
    (rs.length
      ? b("study:" + v.id, "Abrir estudo na Mesa " + ic("ArrowRight"), "solid")
      : "") +
    link("chapter:2", "Linhas de pesquisa") +
    "</div>" +
    group(
      "Percursos da área",
      allSteps()
        .filter(({ u }) => secFor(sid(u[0])).some((a) => a.id === v.section))
        .map(({ j, s, u }) => row("step:" + j + ":" + s, u[1], paths[j][0]))
        .join(""),
    ) +
    "<footer>" +
    [ns[index - 1], ns[index + 1]]
      .filter(Boolean)
      .map((n) => link("item:" + n.id, n.t))
      .join("") +
    "</footer>"
  );
}
function assist() {
  show(
    "Explorar perguntas",
    tag(`Três perguntas sobre o ${labEdition.legacyName}`) +
      text(
        `Escolha uma pergunta para reunir registros do ${labEdition.legacyName} neste recorte temporário.`,
      ) +
      [
        "Onde perdemos a origem de uma fala?",
        "Como comparar grupos sem perder a seleção?",
        "O que muda se uma narrativa pertencer a vários grupos?",
      ]
        .map((q, i) => row("answer:" + i, q, "", "Sparkles"))
        .join(""),
  );
}
function answer(i) {
  const ids = [
    ["origem-fala", "ressalva", `${labEdition.legacyId}-integral`],
    ["critica-quatro-modos", "estudos-groups-antes-07"],
    ["estudos-groups-antes-07", "instrumento-escala"],
  ][i];
  const targets = [
    [0, 1, 2, 3],
    [4, 1],
    [4, 0, 1, 2],
  ][i];
  const [j, ...ss] = targets;
  return (
    start(
      ["Rastrear uma fala", "Comparar agrupamentos", "Uma fala, vários grupos"][
        i
      ],
      "Hipótese de pesquisa",
    ) +
    text(
      [
        "A ligação mais sensível é a passagem da leitura do mapa para a escrita. Confira a origem da nota e a ressalva no relatório.",
        "Compare A, B e C com o mesmo grupo selecionado. Observe o que acontece com a localização após fechar a leitura.",
        "Seria preciso verificar a contagem de entrevistas únicas, a associação entre narrativas e grupos e a representação no mapa. A hipótese ainda exige validação técnica.",
      ][i],
    ) +
    links(
      notesNow()
        .filter((n) => ids.includes(n.x.id))
        .map((n) => n.id),
      "Pesquisas relacionadas",
    ) +
    ss
      .map((s) =>
        row("step:" + j + ":" + s, paths[j][5][s][1], paths[j][5][s][2]),
      )
      .join("") +
    diagramListFor(i === 2 ? "erd" : "dataflow") +
    link(
      "study:" + (i ? "estudos-groups-antes-07" : `${labEdition.legacyId}-integral`),
      "Experimentar na Mesa",
    )
  );
}
function diagramListFor(k) {
  return D.diagrams[k]
    ? row("diagram:" + k, diagTypes[k], D.diagrams[k].title, "Network")
    : "";
}
function storyboard(j) {
  const p = paths[j];
  return (
    start(p[0], "Sequência visual · hipótese de percurso") +
    text(p[1]) +
    '<div class="chips">' +
    paths
      .map(([name], i) => b("flow:" + i, name, j === i ? "active" : ""))
      .join("") +
    '<div class="film">' +
    p[5]
      .map((u, i) => {
        const sc = sid(u[0]),
          rs = screenRounds(sc),
          best = rs.find(selected) || rs.find((r) => !archive(r)),
          shot = screenPhoto(sc);
        return (
          "<article>" +
          tag("Passo " + num(i)) +
          h(u[1]) +
          text(u[2] + " para " + u[3] + ".") +
          (best
            ? b(
                "open:" + best.id,
                thumb(best),
                "filmImg",
                "Experimentar " + esc(best.title),
              )
            : shot
              ? pics([shot])
              : text("Sem captura vinculada")) +
          tag(
            best
              ? selected(best)
                ? "Escolha registrada"
                : "Estudo"
              : "Inventário",
          ) +
          link("item:screens/" + sc.id, title(sc)) +
          row("step:" + j + ":" + i, "Localizar no mapa", sc.route, "Route") +
          "</article>"
        );
      })
      .join("") +
    "</div>" +
    text(
      "A sequência aproxima telas de estudos diferentes. Cada rodada abre uma sessão própria.",
    ) +
    link("journey:" + j, "Ver conexões")
  );
}
