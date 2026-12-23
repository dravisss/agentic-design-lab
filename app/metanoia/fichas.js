// A captura identifica o arquivo, a superfície preserva a sua proveniência.
const fiState = new Map();
function fiData(sc) {
  const sur = L.surfaces.filter((u) => u.screen === sc.id),
    rounds = screenRounds(sc),
    frames = [];
  for (const u of sur)
    for (const image of u.images || []) {
      if (!file(image)) continue;
      const prior = frames.find((f) => f.image === image);
      if (prior) {
        if (u.group !== "Rotas") prior.u = u;
      } else frames.push({ u, image });
    }
  if (!fiState.has(sc.id))
    fiState.set(sc.id, {
      index: 0,
      tab: 0,
      compare: "",
      filter: "Todas",
      topic: "Todos",
    });
  return { sur, rounds, frames, state: fiState.get(sc.id) };
}
function fiSummary(sc) {
  const route = fiData(sc).sur.find((u) => u.group === "Rotas");
  return (
    route?.detail?.split(" · ")[1]?.trim() ||
    stepsFor(sc).map(([j, s]) => paths[j][5][s][1])[0] ||
    sc.route
  );
}
function fiScope(r) {
  const key = Object.keys(D.choices).find((k) => D.choices[k] === r.id);
  return key
    ? "Escolha · " + (key.split("::")[1] || "Tela")
    : archive(r)
      ? "Arquivada"
      : "Alternativa";
}
function fiShot(sc) {
  const { frames, state } = fiData(sc),
    frame = frames[state.index];
  if (!frame)
    return (
      '<div class="fiEmpty">' +
      ic("Eye") +
      text("Sem captura vinculada a esta rota.") +
      "</div>"
    );
  const caption = (f) =>
    f.u.title.replace(/^[^:]+: /, "") + " · " + f.u.evidence;
  return (
    '<div class="fiShot">' +
    b(
      "image:" + file(frame.image),
      img(frame.image) + "<span>" + ic("Maximize") + "</span>",
      "fiHero",
      "Ampliar captura de " + title(sc),
    ) +
    '<div class="fiLine">' +
    b(
      "item:surfaces/" + frame.u.id,
      esc(caption(frame)) + ic("ArrowUpRight"),
      "fiCaption",
    ) +
    (frames.length > 1
      ? "<div>" +
        b("fi:prev:" + sc.id, ic("ArrowLeft"), "", "Captura anterior") +
        "<small>" +
        (state.index + 1) +
        " / " +
        frames.length +
        "</small>" +
        b("fi:next:" + sc.id, ic("ArrowRight"), "", "Próxima captura") +
        "</div>"
      : "") +
    "</div></div>"
  );
}
function fiVersions(sc, compact) {
  const { state, rounds } = fiData(sc),
    selectedRounds = rounds.filter(selected),
    chosen = lookup(state.compare);
  const filterNames = ["Todas", "Escolhidas", "Alternativas", "Arquivadas"];
  const band = (rs) =>
    '<div class="fiRounds">' +
    rs
      .map(
        (r) =>
          "<div>" +
          b(
            "open:" + r.id,
            thumb(r) +
              tag(fiScope(r)) +
              "<strong>" +
              esc(r.title) +
              "</strong>",
            "fiVersion",
            "Abrir " + r.title,
          ) +
          '<div class="fiActs">' +
          b(
            "fi:compare:" + sc.id + ":" + r.id,
            chosen === r ? "Cancelar" : chosen ? "Comparar aqui" : "Comparar",
            chosen === r ? "fiOn" : "",
          ) +
          b("item:rounds/" + r.id, ic("FileText"), "", "Ficha da rodada") +
          b("pinboard:rounds/" + r.id, ic("Pin"), "", "Levar rodada à mesa") +
          "</div></div>",
      )
      .join("") +
    "</div>";
  if (!rounds.length)
    return text("Nenhuma rodada vinculada diretamente a esta tela.");
  if (compact)
    return (
      (selectedRounds.length
        ? band(selectedRounds)
        : text("Nenhuma escolha registrada.")) +
      link("fi:all:" + sc.id, "Ver as " + rounds.length + " rodadas")
    );
  const topic = (r) =>
    r.title.match(/^(Rede|Sentimento|Agrupamentos)\b/)?.[1] ||
    (/^mapa-/.test(r.id) ? "Mapa" : "Leitura");
  const topics = [...new Set(rounds.map(topic))];
  const rs = rounds
    .filter((r) => state.topic === "Todos" || topic(r) === state.topic)
    .filter(
      (r) =>
        state.filter === "Todas" ||
        (state.filter === "Escolhidas"
          ? selected(r)
          : state.filter === "Arquivadas"
            ? archive(r)
            : !archive(r) && !selected(r)),
    );
  return (
    '<div class="fiTabs">' +
    filterNames
      .map((f) =>
        b("fi:filter:" + sc.id + ":" + f, f, f === state.filter ? "fiOn" : ""),
      )
      .join("") +
    "</div>" +
    (sc.route === "/dashboard"
      ? '<div class="fiTabs">' +
        ["Todos", ...topics]
          .map((f) =>
            b(
              "fi:topic:" + sc.id + ":" + f,
              f,
              f === state.topic ? "fiOn" : "",
            ),
          )
          .join("") +
        "</div>"
      : "") +
    (chosen
      ? '<div class="fiHint">' +
        text(
          "Escolha a segunda versão para comparar com “" + chosen.title + "”.",
        ) +
        b("fi:compare:" + sc.id + ":" + chosen.id, "Cancelar") +
        "</div>"
      : text(
          "As escolhas valem para cada recorte e não comprovam implementação.",
        )) +
    (rs.length
      ? band(rs.sort((a, b) => Number(selected(b)) - Number(selected(a))))
      : text("Nenhuma versão neste recorte."))
  );
}
function fiContext(sc) {
  const { sur } = fiData(sc);
  return (
    group(
      "Superfícies · " + sur.length,
      links(sur.map((u) => "surfaces/" + u.id)),
    ) +
    values("Estados identificados no código", sc.states) +
    group(
      "Componentes importados · " + sc.components.length,
      links(sc.components.map((id) => "components/" + id)),
    ) +
    group(
      "Passos relacionados",
      stepsFor(sc)
        .map(([j, s]) =>
          row("step:" + j + ":" + s, paths[j][5][s][1], paths[j][0], "Route"),
        )
        .join(""),
    ) +
    group(
      "Áreas e pesquisa",
      links(secFor(sc).map((a) => "areas/" + a.id)) +
        links(findNotes(sc).map((v) => v.id)),
    ) +
    group(
      "Fonte",
      text(sc.path) + text(sc.inference) + values("Ligações", sc.links),
    )
  );
}
function fiContent(sc, compact) {
  const { state, rounds, frames } = fiData(sc);
  const tabs = [
    compact ? "Capturas" : "Capturas · " + frames.length,
    compact ? "Escolhas" : "Rodadas · " + rounds.length,
    "Contexto",
  ];
  return (
    '<div class="fiTabs">' +
    tabs
      .map((v, i) =>
        b("fi:tab:" + sc.id + ":" + i, v, i === state.tab ? "fiOn" : ""),
      )
      .join("") +
    "</div>" +
    (state.tab === 0
      ? fiShot(sc) +
        (!compact && frames.length > 1
          ? '<div class="fiStrip">' +
            frames
              .map((fr, i) =>
                b(
                  "fi:frame:" + sc.id + ":" + i,
                  img(fr.image) + "<small>" + esc(fr.u.title) + "</small>",
                  state.index === i ? "fiCurrent" : "",
                ),
              )
              .join("") +
            "</div>"
          : "")
      : state.tab === 1
        ? fiVersions(sc, compact)
        : fiContext(sc))
  );
}
function screenPage(sc) {
  return (
    '<section class="fiPage">' +
    back() +
    '<div class="fiLine">' +
    tag("Interface · " + sc.route) +
    b("pinboard:screens/" + sc.id, ic("Pin") + "Levar à mesa") +
    "</div><h1>" +
    esc(title(sc)) +
    "</h1>" +
    text(fiSummary(sc)) +
    '<div class="fiContent" data-sc="' +
    sc.id +
    '">' +
    fiContent(sc, false) +
    "</div></section>"
  );
}
function fichaAction(str) {
  const [, action, id, k] = str.split(":"),
    sc = L.screens.find((v) => v.id === id);
  if (action === "step") return typedInspect(entity(+id, +k, 2));
  if (!sc) return;
  const { state, frames } = fiData(sc);
  if (action === "tab") state.tab = +k;
  if (action === "topic") state.topic = k;
  if (action === "filter") state.filter = k;
  if (action === "frame") state.index = +k;
  if (action === "all") {
    state.tab = 1;
    state.filter = "Todas";
    state.topic = "Todos";
    return act("item:screens/" + sc.id);
  }
  if (action === "next" || action === "prev")
    state.index =
      (state.index + frames.length + (action === "next" ? 1 : -1)) %
      frames.length;
  if (action === "compare") {
    if (state.compare && state.compare !== k) {
      active = state.compare;
      state.compare = "";
      versionMode = "study";
      return act("pair:" + k);
    }
    state.compare = state.compare === k ? "" : k;
    if (state.compare) {
      state.filter = "Todas";
      state.topic = "Todos";
    }
  }
  const target = $('.fiContent[data-sc="' + id + '"]');
  if (target) {
    target.innerHTML = fiContent(sc, !!target.closest("#inspect"));
    if (action === "compare" && state.compare)
      target.scrollIntoView({ block: "start" });
  }
}
function typedInspect(n) {
  rlStory = "";
  if (n.l < 0) return act("chapter:0");
  document.querySelector(".mn.sel")?.classList.remove("sel");
  const el = $("#inspect"),
    { j, l } = n,
    s = n.s ?? 0,
    p = paths[j],
    u = p[5][s],
    sc = sid(u[0]),
    [t, d] = describe(j, s, l);
  el.hidden = false;
  if ($("#plane") && Number.isFinite(n.x) && Number.isFinite(n.y)) {
    if (
      M.x + n.x * M.k < 10 ||
      M.y + n.y * M.k < 90 ||
      M.y + n.y * M.k > innerHeight - 170
    )
      centre(n, Math.max(0.9, M.k));
    const right = M.x + (n.x + 268) * M.k;
    if (innerWidth > 820 && right > innerWidth - el.offsetWidth - 30) {
      M.x -= right - innerWidth + el.offsetWidth + 42;
      camera();
    }
  }
  document.querySelector('[data-id="' + n.id + '"]')?.classList.add("sel");
  const heading =
    l === 3 ? "Stories do passo" : l === 8 ? "Exemplos de aceite" : names[l];
  const head =
    storyHead(
      heading + " · " + ([6, 9].includes(l) ? "Inventário" : "Proposta"),
      [3, 8].includes(l) ? u[1] : t,
      l === 6 ? fiSummary(sc) : [2, 3, 8].includes(l) ? stepIntent[j][s] : d,
      [1, 2, 3, 8, 10, 0].includes(l) ? "" : storyTrail(j, s),
    ) +
    ([1, 2, 3].includes(l)
      ? commands8(l === 1 ? "journey-" + j : step8(j, s))
      : "");
  if (l === 6) {
    fiData(sc).state.tab = 0;
    el.innerHTML =
      head +
      commands8("asset-screens-" + sc.id) +
      '<div class="fiContent" data-sc="' +
      sc.id +
      '">' +
      fiContent(sc, true) +
      '</div><div class="fiFoot">' +
      b(
        "item:screens/" + sc.id,
        "Abrir interface" + ic("ArrowUpRight"),
        "fiPrimary",
      ) +
      b("pinboard:screens/" + sc.id, ic("Pin"), "", "Levar à mesa") +
      "</div><small>" +
      esc(sc.route) +
      " · " +
      screenRounds(sc).length +
      " rodadas</small>";
  } else {
    const linked = allSteps().filter(
      (q) =>
        (q.j !== j || q.s !== s) &&
        (l === 5
          ? q.u[4] === u[4]
          : l === 4
            ? q.u[0] === u[0]
            : l === 7
              ? q.u[7] === u[7]
              : false),
    );
    const goToScreen = row(
      "item:screens/" + sc.id,
      title(sc),
      "Interface · " + sc.route,
      "Eye",
    );
    let body;
    switch (l) {
      case 10:
        body = storySection("Jornadas e necessidades", actorCard(p[2]));
        break;
      case 9:
        body = storySection(
          "Investigações da área",
          links(findNotes(sc).map((v) => v.id)) ||
            text("Sem investigação vinculada a esta área."),
        );
        break;
      case 8:
        body =
          storySection(
            "Propostas · sem execução registrada",
            rlStep(j, s)
              .map((t) => row("rel:story:" + t.id, t.title, t.accept))
              .join("") || text("Nenhum exemplo neste recorte."),
          ) +
          goToScreen +
          group("Pesquisa da área", links(findNotes(sc).map((v) => v.id))) +
          group(
            "Superfícies vinculadas",
            links(fiData(sc).sur.map((v) => "surfaces/" + v.id)),
          );
        break;
      case 7:
        body =
          b(
            "fromstep:" + j + ":" + s,
            ic("GitBranch") + "Desenhar este passo com Archify",
            "fiPrimary",
          ) +
          prose("Regra a preservar", u[5]) +
          group("Documentação e dependências", layerData(j, s)[l][2]) +
          goToScreen;
        break;
      case 2:
      case 3:
        body =
          linkedStories(j, s) +
          b("rel:addStory:" + j + ":" + s, ic("Plus") + "Nova story", "link") +
          storySection("Interface", goToScreen) +
          storySection(
            "Domínio e arquitetura",
            prose(u[4], events[u[0]]) +
              text(u[7]) +
              link(
                "fromstep:" + j + ":" + s,
                "Desenhar este passo com Archify",
              ),
          );
        break;
      case 5:
        body =
          prose("Comando", u[1]) +
          prose("Evento esperado", events[u[0]]) +
          prose("Dependência proposta", u[7]) +
          link("fromstep:" + j + ":" + s, "Desenhar este passo com Archify");
        break;
      case 4:
        body =
          prose("Objeto", u[4]) +
          prose("Resultado observável", u[6]) +
          goToScreen;
        break;
      case 1:
        body =
          link("journey:" + j, "Enquadrar jornada") +
          storySection(
            "Intenção",
            prose("Gatilho", p[3]) + prose("Resultado esperado", p[4]),
          ) +
          storySection(
            "Passos",
            p[5]
              .map((u, i) =>
                row(
                  "fi:step:" + j + ":" + i,
                  u[1],
                  rlStep(j, i).length + " stories no recorte",
                ),
              )
              .join(""),
          );
        break;
      default:
        body = layerData(j, s)[l][2];
    }
    el.innerHTML =
      head +
      '<div class="stContent">' +
      body +
      "</div>" +
      (linked.length
        ? group(
            "Outros passos ligados",
            linked
              .map((q) => row("step:" + q.j + ":" + q.s, q.u[1], paths[q.j][0]))
              .join(""),
          )
        : "") +
      (l === 1 || l === 10
        ? ""
        : row("journey:" + j, p[0], "Jornada · " + p[2], "Route")) +
      (![0, 1, 2, 3, 8, 10].includes(l)
        ? link("item:models/" + j + "-" + s, "Ler o passo em todas as camadas")
        : "");
  }
  el.scrollTop = 0;
}
