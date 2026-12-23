// Presentation stays on the page. Captures and build artifacts retain their original identities.
const kcLocal = new Map();
const kcGroupNames = {
  overlays: "Sobreposições",
  product: "Produto",
  admin: "Administração",
  classifier: "Classificação",
  clustering: "Agrupamentos",
  credits: "Créditos",
  dashboard: "Painel",
  interviews: "Entrevistas",
  narratives: "Narrativas",
  projects: "Projetos",
  reports: "Relatórios",
  rti: "RTI",
  ui: "Interface",
  spacing: "Espaçamento",
  color: "Cores",
  other: "Outros",
  border: "Bordas",
  investigation: "Investigação",
  round: "Rodada",
  choose: "Escolha",
  release: "Entrega",
  catalog: "Catálogo",
  sync: "Sincronização",
};
function kcState(id) {
  const key = kbPage().id + "/" + id;
  if (!kcLocal.has(key)) kcLocal.set(key, { q: "", group: "", limit: 12 });
  return kcLocal.get(key);
}
function kcId8(source, key) {
  if (["journeys", "steps", "stories"].includes(source)) return key;
  return "asset-" + (source === "brand" ? "rounds" : source) + "-" + key;
}
function kcRows(block, raw = false) {
  const k = block.source;
  if (k === "journeys" && nativePlanEnabled()) {
    return nativePlanData().journeys.map(({ record, steps }) => ({
      id: record.id,
      t: record.title,
      d: record.summary,
      mark: record.icon,
      group: record.group || "",
      label: steps.length + " passos",
      page: record,
    }));
  }
  if (k === "jobs" || k === "roles") {
    return KB.pages.filter((p) => p.source === k && !p.archived).map((page) => ({
      id: page.sourceKey,
      t: page.title,
      d: page.summary,
      mark: page.icon,
      group: page.group || "",
      page,
    }));
  }
  if (k === "steps" || k === "stories") {
    const byId = new Map(KB.pages.map((p) => [p.id, p]));
    return KB.pages
      .filter((p) => p.source === k && !p.archived)
      .map((page) => {
        const parent = byId.get(page.parent);
        return {
          id: page.id,
          page,
          t: page.title,
          d: page.summary,
          mark: page.icon,
          group: parent?.title || "",
          label: page.simulated
            ? "Simulação · " + (parent?.title || "")
            : parent?.title,
        };
      });
  }
  let records;
  if (k === "diagrams") {
    records = Object.entries(diagTypes)
      .filter(([key]) => D.diagrams[key])
      .map(([id, t]) => ({
        id,
        t,
        d: D.diagrams[id].title,
        action: "diagram:" + id,
        mark: "GitBranch",
      }));
  } else if (k === "journeys") {
    records = paths.map((p, j) => ({
      id: "journey-" + j,
      t: p[0],
      d: p[1],
      group: p[2],
      action: "flow:" + j,
      mark: "Route",
      label: p[5].length + " passos",
    }));
    for (const page of KB.pages) {
      if (page.source !== k || page.archived || page.custom || Number.isInteger(page.j)) continue;
      records.push({
        id: page.id,
        t: page.title,
        d: page.summary,
        group: page.group,
        mark: page.icon,
      });
    }
  } else {
    records = (lists[k === "brand" ? "rounds" : k] || [])
      .filter(({ x }) => k !== "brand" || x.study?.startsWith("livro-"))
      .map(({ id, t, d, x, group, pic, type }) => {
        const round = type === "rounds";
        const color =
          type === "tokens" && /^#[0-9a-f]{3,8}$/i.test(x.value)
            ? x.value
            : null;
        if (type === "components") d = x.path;
        if (type === "tokens") d = x.value;
        if (round && D.previews.includes("/preview/" + x.id)) pic = thumb(x);
        if (k === "brand")
          group = selected(x) ? "Escolha registrada" : "Exploração";
        return {
          id: String(x.id),
          t,
          d,
          group,
          pic,
          color,
          mark: icon[type],
          action: round ? "open:" + x.id : "item:" + id,
        };
      });
  }
  const pages = new Map(raw ? [] : KB.pages.map((p) => [p.id, p]));
  if (!raw)
    for (const p of pages.values()) {
      if (p.custom && (k === "brand" ? p.brand : p.source === k))
        records.unshift({
          id: p.sourceKey,
          t: p.title,
          d: p.summary,
          group: p.group,
          mark: p.icon,
        });
    }
  return records
    .map((row) => {
      const page = pages.get(kcId8(k, row.id));
      if (page?.archived) return null;
      if (page) {
        const color =
          k === "tokens" && /^#[0-9a-f]{3,8}$/i.test(page.summary)
            ? page.summary
            : null;
        return {
          ...row,
          page,
          pic: /^\/api\/blob\/[a-f0-9]{64}$/.test(page.cover)
            ? '<img alt="" src="' + esc(page.cover) + '">'
            : row.pic,
          t: page.title,
          d: page.summary,
          group:
            k === "brand" && !page.custom
              ? row.group
              : (page.group ?? row.group ?? ""),
          color,
        };
      }
      const v = block.overrides?.[row.id];
      return {
        ...row,
        t: v?.title ?? row.t,
        d: v?.summary ?? row.d,
        group: Object.hasOwn(kcGroupNames, row.group)
          ? kcGroupNames[row.group]
          : row.group || "",
      };
    })
    .filter(Boolean);
}
function kcSelected(block, rows) {
  if (!Array.isArray(block.items)) return rows;
  const byId = new Map(rows.map((r) => [r.id, r]));
  return [...new Set(block.items)].map((id) => byId.get(id)).filter(Boolean);
}
function kcView(block) {
  return (
    block.view ||
    (["screens", "studies", "rounds", "brand"].includes(block.source)
      ? "grid"
      : "list")
  );
}
function kcActions8(r, id, versionTools = true) {
  const cmd = (op) => "kc:" + op + ":" + id + ":" + encodeURIComponent(r.id);
  return (
    '<div class="kcTools">' +
    (versionTools && r.presentation ? interfaceVersionActions(r.page, true) : "") +
    (r.page
      ? b(cmd("page"), ic("PanelRight"), "kcEdit", "Abrir página de " + r.t) +
        b(cmd("talk"), ic("MessageCircle"), "kcEdit", "Comentar em " + r.t)
      : "") +
    b(cmd("edit"), ic("PenTool"), "kcEdit", "Editar " + r.t) +
    "</div>"
  );
}
function kcOpenAction(row, id) {
  return row.presentation
    ? "iv:workspace:" + row.page.id + ":" + (row.presentation.version?.id || "observed")
    : row.action || "kc:page:" + id + ":" + encodeURIComponent(row.id);
}
function kcTable8(block, id, state, rows) {
  const col = (field, title) =>
    '<th scope="col" aria-sort="' +
    (state.sort === field
      ? state.desc
        ? "descending"
        : "ascending"
      : "none") +
    '">' +
    b(
      "kc:sort:" + id + ":" + field,
      esc(title) +
        ic(
          state.sort === field
            ? state.desc
              ? "ArrowDown"
              : "ArrowUp"
            : "ChevronsUpDown",
        ),
    ) +
    "</th>";
  const desc = {
    tokens: "Valor",
    components: "Caminho",
    screens: "Rota",
    journeys: "Objetivo",
  };
  return (
    '<div class="kcTableFrame"><table class="kcTable"><thead><tr>' +
    col("t", "Nome") +
    col("d", desc[block.source] || "Descrição") +
    col(
      "group",
      { stories: "Passo", steps: "Jornada", journeys: "Ator" }[block.source] ||
        "Grupo",
    ) +
    '<th scope="col" aria-label="Ações"></th></tr></thead><tbody>' +
    rows
      .map(
        (r) =>
          "<tr><td>" +
          b(
            r.page && !r.presentation
              ? "kc:page:" + id + ":" + encodeURIComponent(r.id)
              : kcOpenAction(r, id),
            ic(r.mark || "FileText") + esc(r.t),
            "kcCell",
            r.t,
          ) +
          "</td><td>" +
          (r.color ? '<i style="background:' + r.color + '"></i>' : "") +
          esc(r.d || "—") +
          "</td><td>" +
          esc(r.page?.simulated ? r.label : r.group || r.label || "—") +
          "</td><td>" +
          kcActions8(r, id) +
          "</td></tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}
function kcJobRoles(row) {
  const targets = new Set(
    (row.page.properties9 || []).filter(edge9).map((field) => field.target),
  );
  return KB.pages.filter((p) => p.source === "roles" && !p.archived && targets.has(p.id));
}
function kcJobNeed(row) {
  return row.page?.properties9?.find((field) => field.id === "need" && field.type === "text")?.value;
}
function kcJobCard(row) {
  const fields = row.page.properties9 || [];
  const need = kcJobNeed(row);
  const hasHypothesis = fields.some((field) =>
    field.id === "hypothesis" ? !!field.value : edge9(field) && field.name.includes("· hipótese"),
  );
  const roles = kcJobRoles(row);
  return (
    '<article class="kcJobCard">' +
    (hasHypothesis ? '<span class="kcJobStatus">Hipótese a revisar</span>' : "") +
    '<h3>' +
    b("rec:" + row.page.id, esc(row.t) + ic("ArrowUpRight"), "kcJobLink") +
    "</h3>" +
    (row.d ? '<p><strong>Quando</strong> ' + esc(row.d) + "</p>" : "") +
    (need ? '<p><strong>Precisa</strong> ' + esc(need) + "</p>" : "") +
    (roles.length
      ? '<ul class="kcJobRoles" aria-label="Papéis ligados">' +
        roles.map((role) => "<li>" + esc(role.title) + "</li>").join("") +
        "</ul>"
      : '<small class="kcJobUnassigned">Sem papel ligado</small>') +
    "</article>"
  );
}
function kcContents(block) {
  const state = kcState(block.id),
    id = encodeURIComponent(block.id),
    all = kcSelected(block, kcRows(block));
  const jobs = block.source === "jobs";
  const view = kcView(block);
  const jobCards = jobs && view === "grid";
  const jobListNeeds = jobs && view === "list" && block.showJobNeed === true;
  const subset = all.filter(
    (r) =>
      (block.source !== "stories" || !r.page?.simulated) &&
      (!state.group ||
        (jobs ? kcJobRoles(r).some((role) => role.id === state.group) : r.group === state.group)) &&
      norm([
        r.t, r.d, r.group,
        ...(jobs ? kcJobRoles(r).map((role) => role.title) : []),
        ...(jobs ? (r.page.properties9 || []).filter((field) => field.id === "need").map((field) => field.value) : []),
      ].join(" ")).includes(norm(state.q.trim())),
  ).map((row) => block.source === "screens" && row.page ? {
    ...row, presentation: screenPresentation(row.page, state.observed ? "observed" : ""),
  } : row);
  if (state.sort)
    subset.sort(
      (a, b) =>
        String(a[state.sort] || "").localeCompare(
          String(b[state.sort] || ""),
          "pt-BR",
          { numeric: true },
        ) * (state.desc ? -1 : 1),
    );
  const list =
    kcView(block) === "table"
      ? kcTable8(block, id, state, subset.slice(0, state.limit))
      : jobCards
        ? subset.slice(0, state.limit).map(kcJobCard).join("")
        : subset
          .slice(0, state.limit)
          .map((r) => {
            const need = jobListNeeds ? kcJobNeed(r) : "";
            const needId = esc("need-" + id + "-" + r.id);
            const image = r.color
              ? '<span class="kcChip" style="background:' +
                r.color +
                '"></span>'
              : (r.presentation ? r.presentation.picture : r.pic) || ic(r.mark || "FileText");
            const fields =
              '<span class="kcArt">' +
              image +
              '</span><span class="kcCopy"><strong>' +
              esc(r.t) +
              "</strong><span>" +
              esc(r.d) +
              "</span>" +
              (need ? '<span class="kcListNeed" id="' + needId + '"><b>Precisa</b> ' + esc(need) + "</span>" : "") +
              "</span>" +
              (r.presentation || r.group || r.label
                ? "<small>" + esc(r.presentation?.evidence || r.label || r.group) + "</small>"
                : "");
            const versionTools = r.presentation && kcView(block) === "grid" && interfaceVersionActions(r.page);
            return (
              '<div class="kcItem">' +
              b(
                kcOpenAction(r, id),
                fields,
                "kcOpen",
                r.t,
              ).replace("<button", need ? '<button aria-describedby="' + needId + '"' : "<button") +
              (versionTools ? '<div class="ivCardActions">' + versionTools + '</div>' : "") +
              kcActions8(r, id, !versionTools) +
              "</div>"
            );
          })
          .join("");
  return (
    '<div class="kcResults kc-' +
    kcView(block) +
    (jobCards ? " kcJobGrid" : "") +
    '">' +
    list +
    "</div>" +
    (!subset.length
      ? '<div class="kcBlank">' +
        (all.length
          ? "Nenhum resultado para esses filtros."
          : "Escolha os itens desta coleção.") +
        b(
          "kc:" + (all.length ? "clear" : "manage") + ":" + id,
          all.length ? "Limpar filtros" : "Organizar",
          "kcMore",
        ) +
        "</div>"
      : '<div class="kcEnd"><small>' +
        Math.min(state.limit, subset.length) +
        " de " +
        subset.length +
        "</small>" +
        (subset.length > state.limit
          ? b("kc:more:" + id, "Exibir mais " + ic("ChevronDown"), "kcMore")
          : "") +
        "</div>")
  );
}
function kbCollection(block) {
  const id = encodeURIComponent(block.id),
    state = kcState(block.id);
  const jobs = block.source === "jobs";
  const roles = jobs ? KB.pages.filter((p) => p.source === "roles" && !p.archived) : [];
  const groups = [
    ...new Set(
      kcSelected(block, kcRows(block))
        .map((r) => r.group)
        .filter(Boolean),
    ),
  ].sort((a, b) => a.localeCompare(b, "pt-BR"));
  if (!(jobs ? roles.some((p) => p.id === state.group) : groups.includes(state.group)))
    state.group = "";
  const view = kcView(block);
  return (
    '<div class="kc" data-kc="' +
    esc(id) +
    '"><div class="kcBar"><label>' +
    ic("Search") +
    '<input type="search" placeholder="Buscar na coleção" aria-label="Buscar na coleção" value="' +
    esc(state.q) +
    '" oninput="kcFilter(this)"></label>' +
    (jobs
      ? '<select class="kcRoleFilter" aria-label="Filtrar por papel" onchange="kcFilter(this)"><option value="">Todos os papéis</option>' +
        roles.map((p) => '<option value="' + esc(p.id) + '"' +
          (state.group === p.id ? " selected" : "") + ">" + esc(p.title) + "</option>").join("") +
        "</select>"
      : groups.length > 1
      ? '<select aria-label="Filtrar grupo" onchange="kcFilter(this)"><option value="">Todos os grupos</option>' +
        groups
          .map(
            (g) =>
              "<option" +
              (state.group === g ? " selected" : "") +
              ">" +
              esc(g) +
              "</option>",
          )
          .join("") +
        "</select>"
      : "") +
    (block.source === "screens" && kcRows(block).some((row) => row.page && interfaceVersionSet(row.page).active)
      ? '<label class="ivObserved"><input type="checkbox" data-kc-observed onchange="kcFilter(this)"' +
        (state.observed ? " checked" : "") + '> Produto observado</label>' : "") +
    '<span class="kcSwitch">' +
    b(
      "kc:grid:" + id,
      ic("LayoutGrid"),
      view === "grid" ? "kcActive" : "",
      "Galeria",
    ) +
    b("kc:list:" + id, ic("List"), view === "list" ? "kcActive" : "", "Lista") +
    b(
      "kc:table:" + id,
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M10 9v11"/></svg>',
      view === "table" ? "kcActive" : "",
      "Tabela",
    ) +
    "</span>" +
    (!["history", "journeys", "stories", "steps"].includes(block.source)
      ? b("kc:create:" + id, ic("Plus"), "kcCreate", "Criar registro")
      : "") +
    b(
      "kc:manage:" + id,
      ic("SlidersHorizontal") + "Organizar",
      "kcManage",
      "Visibilidade e ordem dos itens",
    ) +
    '</div><div class="kcBody">' +
    kcContents(block) +
    "</div></div>"
  );
}
function kcFilter(el) {
  const host = el.closest("[data-kc]"),
    block = kbPage().blocks.find(
      (v) => v.id === decodeURIComponent(host.dataset.kc),
    );
  if (!block) return;
  Object.assign(kcState(block.id), {
    q: host.querySelector("input").value,
    group: host.querySelector("select")?.value || "",
    observed: host.querySelector("[data-kc-observed]")?.checked || false,
    limit: 12,
  });
  host.querySelector(".kcBody").innerHTML = kcContents(block);
}
function kcManager(block) {
  const rows = kcRows(block),
    visible = kcSelected(block, rows),
    chosen = new Set(visible.map((v) => v.id));
  const ordered = [...visible, ...rows.filter((r) => !chosen.has(r.id))];
  panel9(
    "Organizar coleção",
    '<form id="kcOrganizer"><input type="search" placeholder="Filtrar itens" aria-label="Filtrar itens"><div class="kcActions"><button type="button" value="yes">Marcar todos</button><button type="button" value="no">Desmarcar todos</button><button type="button" value="reset">Ordem original</button></div><div class="kcOrder"></div><footer><span></span><button type="submit" class="solid">Salvar coleção</button></footer></form>',
  );
  const form = $("#kcOrganizer"),
    area = form.querySelector(".kcOrder"),
    q = form.querySelector("input");
  const count = () =>
    (form.querySelector("footer span").textContent =
      chosen.size + " de " + rows.length + " visíveis");
  const paint = () => {
    area.innerHTML = ordered
      .map((r, i) =>
        norm(r.t + " " + r.group).includes(norm(q.value))
          ? '<div draggable="true" data-pos="' +
            i +
            '"><span aria-hidden="true">' +
            ic("GripVertical") +
            '</span><label><input type="checkbox" ' +
            (chosen.has(r.id) ? "checked" : "") +
            ">" +
            esc(r.t) +
            '</label><button type="button" value="up" aria-label="Subir" ' +
            (i === 0 ? "disabled" : "") +
            ">" +
            ic("ArrowUp") +
            '</button><button type="button" value="down" aria-label="Descer" ' +
            (i === ordered.length - 1 ? "disabled" : "") +
            ">" +
            ic("ArrowDown") +
            "</button></div>"
          : "",
      )
      .join("");
    count();
  };
  q.oninput = paint;
  let moving = null;
  const resetDrop = () =>
    area.querySelector(".kcTarget")?.classList.remove("kcTarget");
  area.ondragstart = (e) => {
    const el = e.target.closest("[data-pos]");
    if (!el) return;
    moving = +el.dataset.pos;
    e.dataTransfer.setData("text/plain", ordered[moving].id);
    e.dataTransfer.effectAllowed = "move";
    e.stopPropagation();
  };
  area.ondragover = (e) => {
    if (moving === null) return;
    e.preventDefault();
    resetDrop();
    e.target.closest("[data-pos]")?.classList.add("kcTarget");
  };
  area.ondrop = (e) => {
    const el = e.target.closest("[data-pos]");
    if (!el || moving === null) return;
    e.preventDefault();
    e.stopPropagation();
    const dest = +el.dataset.pos;
    ordered.splice(dest, 0, ordered.splice(moving, 1)[0]);
    moving = null;
    paint();
  };
  area.ondragend = () => {
    resetDrop();
    moving = null;
  };
  area.onchange = (e) => {
    const id = ordered[+e.target.closest("[data-pos]").dataset.pos].id;
    e.target.checked ? chosen.add(id) : chosen.delete(id);
    count();
  };
  form.onclick = (e) => {
    const btn = e.target.closest('button[type="button"]');
    if (!btn) return;
    const action = btn.value;
    if (action === "reset") ordered.splice(0, ordered.length, ...rows);
    else if (["yes", "no"].includes(action))
      area.querySelectorAll("[data-pos]").forEach((el) => {
        const id = ordered[+el.dataset.pos].id;
        action === "yes" ? chosen.add(id) : chosen.delete(id);
      });
    else {
      const i = +btn.closest("[data-pos]").dataset.pos,
        j = i + (action === "up" ? -1 : 1);
      if (!ordered[j]) return;
      [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
      paint();
      area
        .querySelector('[data-pos="' + j + '"] button[value="' + action + '"]')
        ?.focus({ preventScroll: true });
      area
        .querySelector('[data-pos="' + j + '"]')
        ?.scrollIntoView({ block: "nearest" });
      return;
    }
    paint();
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const items = ordered.map((r) => r.id).filter((id) => chosen.has(id));
    $("dialog").close();
    await kbPatchBlock(block.id, {
      items: rows.every((r, i) => r.id === items[i]) ? null : items,
    });
  };
  paint();
}
function kcCover8(source, page) {
  if (
    ![
      "screens",
      "studies",
      "rounds",
      "brand",
      "components",
      "diagrams",
    ].includes(source)
  )
    return "";
  return (
    '<label>Capa da galeria<input name="coverFile" type="file" accept="image/png,image/jpeg,image/webp"></label>' +
    (page?.cover
      ? '<label class="kcRemoveCover"><input type="checkbox" name="removeCover">Remover capa personalizada</label>'
      : "")
  );
}
async function kcUpload8(file) {
  if (!file?.size) return "";
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 12 * 1024 * 1024
  )
    throw Error("Use um PNG, JPEG ou WebP de até 12 MB.");
  const key = Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", await file.arrayBuffer()),
    ),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
  const url = "/api/blob/" + key;
  const res = await fetch(url, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": file.type },
  });
  if (!res.ok) throw Error("Não foi possível gravar a capa.");
  return url;
}
function kcCreate8(block) {
  const source = block.source === "brand" ? "rounds" : block.source;
  const prototype = KB.pages.find((p) => p.source === source);
  const state = kcState(block.id);
  const cover = "",
    title = "Sem título",
    summary = "",
    group = source === "jobs" ? "" : state.group || "";
  const sourceKey = kbId(),
    id = kcId8(source, sourceKey);
  return kbSave(
    (pages, p) => {
      pages.push({
        id,
        source,
        sourceKey,
        area: "records",
        custom: true,
        cover,
        brand: block.source === "brand",
        parent: ["jobs", "roles"].includes(source) && kbFind("db-" + source)
          ? "db-" + source
          : null,
        title: title.trim(),
        summary: summary.trim(),
        group: group.trim(),
        kind: prototype?.kind || "Registro",
        icon: prototype?.icon || "FileText",
        ...(source === "jobs" ? {
          properties9: [
            { id: "need", type: "text", name: "Necessidade", value: "" },
            { id: "progress", type: "text", name: "Sinal de progresso", value: "" },
            { id: "hypothesis", type: "text", name: "Hipótese a revisar", value: "" },
          ],
        } : {}),
        blocks: [{ id: "body", title: "", type: "body" }],
        markdown: "",
      });
      const target = p.blocks.find((t) => t.id === block.id);
      if (Array.isArray(target.items)) target.items.unshift(sourceKey);
    },
    () => {
      Object.assign(state, { q: "", group: "", sort: "", limit: 12 });
      kbRefresh();
      record8(id);
      $("#rForm [name=title]")?.select();
    },
  );
}
function kcEdit(block, rowId) {
  const rows = kcRows(block),
    r = rows.find((o) => o.id === rowId);
  if (!r) return;
  if (r.page) return record8(r.page.id);
  panel9(
    "Editar apresentação",
    '<form id="kcEditing"><label>Título<input name="title" required maxlength="260" value="' +
      esc(r.t) +
      '"></label><label>Legenda<textarea name="summary" rows="4" maxlength="3000">' +
      esc(r.d) +
      '</textarea></label><p>Esta edição vale para a coleção atual. A fonte permanece disponível na ficha original.</p><footer><button type="button" value="reset">Restaurar original</button><button class="solid">Salvar</button></footer></form>',
  );
  const form = $("#kcEditing");
  const save = async (value) => {
    const overrides = { ...block.overrides };
    if (value) overrides[rowId] = value;
    else delete overrides[rowId];
    $("dialog").close();
    await kbPatchBlock(block.id, { overrides });
  };
  form.querySelector('[value="reset"]').onclick = () => save(null);
  form.onsubmit = (e) => {
    e.preventDefault();
    const title = form.elements.title.value.trim();
    if (title)
      return save({ title, summary: form.elements.summary.value.trim() });
  };
}
async function kbCollectionAction(str) {
  const [, op, key, item] = str.split(":"),
    id = decodeURIComponent(key);
  const block = kbPage().blocks.find((o) => o.id === id);
  if (!block) return;
  if (op === "size") {
    const state = kcState(id);
    state.large = !state.large;
    state.limit = 12;
    return kbRefresh();
  }
  if (op === "manage") return kcManager(block);
  if (op === "edit") return kcEdit(block, decodeURIComponent(item));
  if (op === "create") return kcCreate8(block);
  if (op === "page" || op === "talk") {
    const page = kbFind(kcId8(block.source, decodeURIComponent(item)));
    if (page) return op === "page" ? record8(page.id) : talk8(page);
    return;
  }
  if (op === "grid" || op === "list" || op === "table")
    return kbPatchBlock(id, { view: op });
  const el = [...document.querySelectorAll("[data-kc]")].find(
    (e) => e.dataset.kc === key,
  );
  if (!el) return;
  if (op === "clear") {
    el.querySelector("input").value = "";
    const select = el.querySelector("select");
    if (select) select.value = "";
    return kcFilter(el);
  }
  if (op === "sort") {
    const state = kcState(id);
    if (state.sort === item && state.desc) {
      state.sort = "";
      state.desc = false;
    } else {
      state.desc = state.sort === item;
      state.sort = item;
    }
    el.querySelector(".kcBody").innerHTML = kcContents(block);
  }
  if (op === "more") {
    kcState(id).limit += 12;
    el.querySelector(".kcBody").innerHTML = kcContents(block);
  }
}
