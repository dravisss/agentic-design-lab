// Hipóteses editoriais. Cada linha acrescenta valor, regra e exemplo ao passo de origem.
const storySeeds = [
  [
    [
      1,
      [
        1,
        "Ouvir o áudio original",
        "revisar a qualidade da gravação",
        "Cada gravação pertence a uma entrevista do projeto ativo.",
        "Ao escolher uma entrevista, ouço apenas o áudio correspondente.",
      ],
      [
        1,
        "Reprocessar uma falha",
        "recuperar entrevistas interrompidas",
        "A repetição deve reutilizar a entrevista original.",
        "Depois de reenviar, vejo uma única entrevista em processamento.",
      ],
    ],
    [
      1,
      [
        1,
        "Ler o entorno da fala",
        "interpretar a citação no contexto da conversa",
        "O recorte deve permanecer destacado entre as falas vizinhas.",
        "Ao abrir a transcrição, encontro o trecho marcado e a pergunta anterior.",
      ],
      [
        4,
        "Citar a fonte no relatório",
        "permitir a conferência de uma interpretação",
        "Uma citação mantém um vínculo com a fala original.",
        "Ao abrir a citação, recupero a entrevista e o trecho corretos.",
      ],
    ],
    [
      4,
      [
        2,
        "Visualizar narrativas no mapa",
        "reconhecer a distribuição dos temas",
        "Apenas narrativas com posição conhecida aparecem como pontos.",
        "Cada ponto abre a narrativa correspondente e o mapa informa quantas ficaram de fora.",
      ],
      [
        2,
        "Inspecionar uma narrativa",
        "conhecer o conteúdo por trás de um ponto",
        "A inspeção mantém o enquadramento atual.",
        "Ao fechar a fala, volto ao mesmo grupo e nível de zoom.",
      ],
      [
        2,
        "Filtrar por agrupamento",
        "concentrar a leitura em um tema",
        "O filtro preserva as posições das narrativas.",
        "Ao isolar um grupo, só suas falas ficam em evidência.",
      ],
      [
        3,
        "Solicitar uma interpretação à IA",
        "buscar uma leitura inicial da seleção",
        "A sugestão precisa identificar as falas usadas e sua origem automatizada.",
        "Consigo conferir cada citação usada na interpretação.",
        "narratives · analysis",
      ],
      [
        3,
        "Comparar hipóteses de agrupamento",
        "avaliar leituras alternativas do mesmo material",
        "As hipóteses usam a mesma base de narrativas.",
        "Ao comparar duas hipóteses, identifico as falas que mudaram de grupo.",
      ],
      [
        5,
        "Compartilhar uma seleção com a equipe",
        "discutir as mesmas evidências",
        "Apenas participantes autorizados podem abrir a seleção.",
        "Uma colega do projeto acessa os mesmos pontos selecionados.",
        "projects · sharedSelections",
      ],
    ],
    [
      4,
      [
        4,
        "Organizar os achados",
        "construir uma linha de argumentação",
        "A ordem deve ser preservada entre sessões.",
        "Ao reabrir o relatório, vejo os achados na ordem que escolhi.",
      ],
      [
        5,
        "Pedir revisão de um achado",
        "checar a interpretação com outra pessoa",
        "O comentário fica vinculado à versão revisada.",
        "Ao editar o texto, identifico a versão a que o comentário se refere.",
      ],
    ],
  ],
  [
    [
      1,
      [
        1,
        "Criar um projeto",
        "separar as fontes de uma nova pesquisa",
        "O novo projeto começa sem entrevistas.",
        "Depois da criação, o projeto aparece ativo e com a coleta vazia.",
      ],
    ],
    [
      5,
      [
        5,
        "Convidar uma pessoa",
        "distribuir a revisão das entrevistas",
        "Convites pendentes não dão acesso aos dados.",
        "O convite aparece como pendente até o aceite.",
      ],
      [
        5,
        "Revogar um acesso",
        "encerrar uma colaboração",
        "A revogação vale apenas para o projeto selecionado.",
        "A pessoa perde acesso ao projeto e conserva seus outros vínculos.",
      ],
    ],
    [
      1,
      [
        1,
        "Pré-visualizar a abertura",
        "conferir o convite antes de divulgar",
        "A prévia não inicia uma entrevista.",
        "Ao fechar a prévia, a quantidade de entrevistas permanece a mesma.",
      ],
    ],
  ],
  [
    [
      1,
      [
        1,
        "Verificar o microfone",
        "evitar iniciar sem áudio",
        "O teste é separado da gravação da entrevista.",
        "Se o microfone estiver bloqueado, recebo orientação antes de iniciar.",
      ],
    ],
    [
      1,
      [
        1,
        "Pausar a gravação",
        "interromper a conversa por um instante",
        "A pausa precisa ficar visível até a retomada.",
        "Ao pausar, vejo a indicação de pausa e posso retomar.",
      ],
      [
        0,
        "Ler legendas ao vivo",
        "acompanhar a conversa sem depender do som",
        "As legendas devem distinguir quem está falando.",
        "A pergunta e a resposta aparecem atribuídas a pessoas distintas.",
      ],
    ],
    [
      1,
      [
        1,
        "Rever os próximos passos",
        "saber o que acontece com a participação",
        "O encerramento apresenta um canal de contato.",
        "Ao concluir, encontro o contato da equipe de pesquisa.",
      ],
    ],
  ],
  [
    [
      1,
      [
        3,
        "Sugerir perguntas de aprofundamento",
        "explorar lacunas no roteiro",
        "Sugestões de IA exigem aceite antes de entrar no roteiro.",
        "Ao recusar uma sugestão, a lista original permanece igual.",
      ],
    ],
    [
      1,
      [
        1,
        "Selecionar o lote de análise",
        "definir as entrevistas que entram na análise",
        "A seleção exclui entrevistas ainda em processamento.",
        "Antes de confirmar, vejo quantas entrevistas estão prontas e quantas ficaram de fora.",
      ],
    ],
    [
      1,
      [
        1,
        "Listar entrevistas ausentes",
        "entender as lacunas da amostra",
        "Cada ausência precisa ter uma razão ou ser marcada como desconhecida.",
        "Ao abrir a lista, identifico as entrevistas ainda sem narrativas.",
      ],
      [
        4,
        "Documentar limites da amostra",
        "qualificar os resultados do relatório",
        "O registro preserva a data e o universo da análise.",
        "Ao mudar a amostra, a versão anterior do relatório mantém seus totais.",
      ],
    ],
  ],
  [
    [
      2,
      [
        2,
        "Nomear um agrupamento",
        "traduzir um tema técnico para a linguagem da pesquisa",
        "O novo título não altera os membros do grupo.",
        "Ao mudar o título, reconheço as mesmas narrativas no mapa.",
      ],
      [
        3,
        "Gerar resumo do grupo",
        "avaliar uma hipótese de tema comum",
        "O resumo é identificado como sugestão automatizada.",
        "Consigo rejeitar o resumo sem alterar o agrupamento.",
      ],
    ],
    [
      2,
      [
        2,
        "Isolar duas seleções",
        "comparar o que os grupos têm em comum",
        "A interseção conta uma narrativa uma única vez.",
        "Uma fala compartilhada aparece uma vez no total da interseção.",
      ],
      [
        0,
        "Explorar profundidade em 3D",
        "avaliar sobreposições entre pontos",
        "A projeção preserva a identidade dos pontos.",
        "Ao voltar para duas dimensões, reconheço a mesma seleção.",
      ],
    ],
    [
      3,
      [
        3,
        "Investigar evidência contrária",
        "testar os limites de uma hipótese",
        "A busca deve distinguir oposição de ausência de dados.",
        "Uma busca sem resultados informa que faltam evidências para avaliar a hipótese.",
      ],
      [
        5,
        "Contestar uma relação",
        "registrar uma interpretação divergente",
        "O comentário preserva a referência à relação original.",
        "Uma colega encontra o comentário ao abrir a relação.",
      ],
    ],
  ],
  [
    [
      1,
      [
        1,
        "Retomar uma sessão ativa",
        "voltar ao trabalho sem repetir a entrada",
        "A sessão precisa ser válida para permitir o retorno.",
        "Uma sessão expirada leva de volta à identificação.",
      ],
    ],
    [
      1,
      [
        1,
        "Recuperar um destino de convite",
        "aceitar um convite depois de entrar",
        "O redirecionamento só aceita destinos internos permitidos.",
        "Uma URL externa é descartada e vejo a entrada padrão.",
      ],
    ],
    [
      1,
      [
        1,
        "Corrigir o endereço de e-mail",
        "receber o link na conta correta",
        "O reenvio utiliza o endereço revisado.",
        "Ao corrigir o e-mail, a confirmação passa a mostrar o novo destino.",
      ],
    ],
    [
      1,
      [
        1,
        "Solicitar outro link",
        "recuperar o acesso após a expiração",
        "Um link vencido não inicia sessão.",
        "Ao abrir um link vencido, encontro a opção de pedir um novo.",
      ],
    ],
    [
      1,
      [
        1,
        "Adiar o aceite",
        "ter tempo para avaliar os termos",
        "Sair da página não registra concordância.",
        "Ao voltar sem ter aceitado, encontro a decisão pendente.",
      ],
    ],
    [
      1,
      [
        5,
        "Editar o nome exibido",
        "ser reconhecida pela equipe",
        "A edição do nome não muda o endereço de acesso.",
        "Ao salvar, vejo o novo nome e o mesmo e-mail.",
      ],
    ],
  ],
  [
    [
      0,
      [
        0,
        "Estimar o custo de uma coleta",
        "antecipar o orçamento da próxima pesquisa",
        "A estimativa informa a unidade de consumo usada.",
        "Ao alterar o volume previsto, vejo a nova estimativa sem iniciar uma compra.",
      ],
    ],
    [
      0,
      [
        0,
        "Consultar uma confirmação pendente",
        "evitar repetir o pagamento",
        "O retorno do pagamento ainda não confirma a assinatura.",
        "Enquanto a confirmação estiver pendente, vejo a opção de consultar o estado.",
      ],
    ],
    [
      0,
      [
        0,
        "Conferir a próxima renovação",
        "prever a cobrança seguinte",
        "A renovação só aparece quando há uma data confirmada.",
        "Se a renovação estiver cancelada, vejo a data de término do acesso.",
      ],
    ],
    [
      0,
      [
        0,
        "Consultar o extrato de créditos",
        "explicar uma diferença no saldo",
        "Cada lançamento deve distinguir compra e consumo.",
        "Uma compra seguida de consumo aparece em duas linhas com valores distintos.",
      ],
    ],
  ],
];
function seedStories() {
  return paths.flatMap((p, j) =>
    p[5].flatMap((u, s) => {
      const [initial, ...more] = storySeeds[j][s];
      return [[initial, u[2], u[3], u[5], u[6]], ...more].map(
        ([r, title, why, rule, accept, tech = u[7]], i) => ({
          id: "story-" + j + "-" + s + "-" + i,
          j,
          s,
          title,
          description:
            "Como " +
            p[2] +
            ", quero " +
            title[0].toLowerCase() +
            title.slice(1) +
            " para " +
            why +
            ".",
          rule,
          accept,
          tech,
          release: r ? "r" + r : "none",
          screen: sid(u[0]).id,
        }),
      );
    }),
  );
}
function storySection(name, content) {
  return content
    ? '<section class="stSection">' + tag(name) + content + "</section>"
    : "";
}
function storyHead(type, title, description, trail = "") {
  return (
    '<div class="stTop">' +
    tag(type) +
    b("atlas:close", ic("X"), "", "Fechar") +
    '</div><div class="stLead">' +
    trail +
    h(title) +
    text(description) +
    "</div>"
  );
}
function storyTrail(j, s) {
  return b(
    "fi:step:" + j + ":" + s,
    ic("ArrowLeft") + esc(paths[j][5][s][1]),
    "stTrail",
  );
}
function storyBadge(id) {
  const r = rlBy(id);
  return (
    '<span class="stBadge" style="--badge:' +
    esc(r.color) +
    '">' +
    esc(rlName(id)) +
    "</span>"
  );
}
function linkedStories(j, s) {
  const order = releases().map((r) => r.id),
    steps = rlStep(j, s).sort(
      (a, b) => order.indexOf(a.release) - order.indexOf(b.release),
    ),
    total = allStories().filter((t) => t.j === j && t.s === s).length;
  return storySection(
    "Stories · " +
      (steps.length === total ? total : steps.length + " de " + total),
    steps
      .map((t) =>
        b(
          "rel:story:" + t.id,
          storyBadge(t.release) +
            "<span>" +
            esc(t.title) +
            "</span>" +
            ic("ChevronRight"),
          "stRow",
        ),
      )
      .join("") || text("Nenhuma story deste passo no recorte atual."),
  );
}
function inspectStory(id) {
  const t = allStories().find((v) => v.id === id);
  if (!t) return;
  const { j, s } = t,
    u = paths[j][5][s],
    sc = sid(u[0]),
    r = rlBy(t.release);
  const el = $("#inspect");
  if (!el)
    return show(
      t.title,
      text(t.description) +
        prose("Regra", t.rule) +
        prose("Exemplo de aceite", t.accept) +
        b("rel:move:" + t.id, "Alterar release", "solid"),
    );
  rlStory = id;
  M.focus = j;
  detailOpen = false;
  el.hidden = false;
  el.innerHTML =
    storyHead(
      "Story · " + storyStatusName(storyStage(t)),
      t.title,
      t.description,
      storyTrail(j, s),
    ) +
    '<div class="stCommands">' +
    b(
      "rel:move:" + t.id,
      storyBadge(t.release) +
        (t.release === "none" ? "" : esc(r.title)) +
        ic("ChevronDown"),
      "stMove",
      "Alterar release",
    ) +
    b(
      "rel:proof:" + id,
      ic("ShieldCheck") + "Estado",
      "stProof",
      "Estado e evidência",
    ) +
    b("pinboard:stories/" + id, ic("Pin"), "", "Levar à mesa") +
    "</div>" +
    commands8(id) +
    (rl.proof[id]?.note
      ? storySection("Evidência informada", text(rl.proof[id].note))
      : "") +
    storySection(
      "Comportamento",
      prose("Regra", t.rule) +
        '<div class="stAccept">' +
        ic("CircleCheck") +
        "<div>" +
        prose("Exemplo de aceite", t.accept) +
        "</div></div>",
    ) +
    storySection(
      "Interface do passo",
      b(
        "item:screens/" + sc.id,
        img(screenPhoto(sc)) +
          "<span>" +
          esc(title(sc)) +
          "<small>" +
          esc(sc.route) +
          "</small></span>" +
          ic("ArrowUpRight"),
        "stScreen",
      ),
    ) +
    storySection(
      "Arquitetura proposta",
      text(t.tech) +
        rlArchLink(t) +
        link("rel:arch:" + id, "Desenhar com Archify"),
    ) +
    storySection(
      "Percurso",
      row("journey:" + j, paths[j][0], paths[j][2], "Route"),
    );
  el.scrollTop = 0;
}

const stepIntent = [
  [
    "Distinguir entrevistas prontas, pendentes e com falha antes de iniciar a análise.",
    "Voltar de uma narrativa à conversa em que a fala surgiu.",
    "Investigar os padrões entre as falas e guardar evidências para o relatório.",
    "Transformar evidências em achados que outra pessoa consiga conferir.",
  ],
  [
    "Situar a pesquisa na base de entrevistas correta.",
    "Definir quem participa da pesquisa e com que acesso.",
    "Preparar o primeiro contato de quem vai responder à entrevista.",
  ],
  [
    "Entender o propósito da pesquisa e verificar se é possível participar.",
    "Acompanhar a conversa e controlar quando a fala é registrada.",
    "Ter certeza de que a gravação terminou e conhecer os próximos passos.",
  ],
  [
    "Organizar as perguntas que vão orientar a conversa.",
    "Decidir quais entrevistas entram na próxima análise.",
    "Comparar as fontes coletadas com as que de fato aparecem na análise.",
  ],
  [
    "Avaliar se as narrativas reunidas sustentam um tema comum.",
    "Examinar as mesmas falas por diferentes perspectivas.",
    "Confrontar cada relação sugerida com as evidências disponíveis.",
  ],
  [
    "Chegar ao ponto de entrada adequado à sessão atual.",
    "Retomar o acesso a partir de um endereço salvo.",
    "Informar o endereço em que o link de acesso deve chegar.",
    "Concluir a entrada ou recuperar um link vencido.",
    "Conhecer as condições antes de decidir se quer prosseguir.",
    "Conferir como a equipe identifica a conta em uso.",
  ],
  [
    "Verificar se o plano cobre o volume esperado de entrevistas.",
    "Distinguir a contratação concluída de um pagamento em processamento.",
    "Entender a vigência e a renovação do plano atual.",
    "Conciliar a compra com os lançamentos de créditos na conta.",
  ],
];
