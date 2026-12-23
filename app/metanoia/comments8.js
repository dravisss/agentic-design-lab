// Shared threads for a page, a lab block, or a BlockSuite selection.
(() => {
  let current;
  const drafts = new Map();
  const frameFor = (docId) =>
    Array.from(
      document.querySelectorAll('iframe[src*="lab-editor.html"]'),
    ).filter((f) => new URL(f.src).searchParams.get("doc") === docId);
  const post = (docId, type, data = {}) =>
    frameFor(docId).forEach((f) =>
      f.contentWindow?.postMessage({ docId, type, ...data }, location.origin),
    );
  window.talk8 = function (page, anchor = "", quote = "", focus = "") {
    if (!page?.docId) return liveNotice("Abra um documento para comentar.");
    current?.close();
    const initialLocation = location.href;
    const initialSheet = document.querySelector("#kbSheet");
    if (typeof anchor === "string" && anchor && !quote) {
      const block = document.querySelector(
        '[data-block="' + CSS.escape(anchor) + '"]',
      );
      quote =
        block?.innerText.trim().split("\n")[0]?.slice(0, 140) ||
        "Bloco selecionado";
    }
    const previous = document.activeElement,
      docId = page.docId,
      url = "/api/docs/" + encodeURIComponent(docId) + "/comments";
    const host = document.createElement("aside");
    host.id = "talk8";
    const drawer = document.querySelector("#rDrawer");
    function position() {
      const left = drawer?.getBoundingClientRect().left;
      host.style.right = left > 430 ? innerWidth - left + 12 + "px" : "";
    }
    position();
    window.addEventListener("resize", position);
    host.setAttribute("aria-label", "Comentários");
    host.innerHTML =
      '<div class="tHead"><div><strong>Comentários</strong><div class="tPage"></div></div><button data-do="close" aria-label="Fechar comentários">' +
      (ic("X") || "×") +
      '</button></div><div class="tTabs"><button data-do="active"></button><button data-do="past"></button></div><div class="tList"></div><form><div class="tContext"></div><textarea aria-label="Seu comentário" placeholder="Escreva um comentário…" required maxlength="10000"></textarea><div class="tFooter"><span role="status"></span><button type="submit">Comentar</button></div></form>';
    const modal = document.querySelector("dialog[open]");
    (modal || document.body).append(host);
    if (host.showPopover) {
      host.popover = "manual";
      host.showPopover();
    }
    const get = (s) => host.querySelector(s),
      list = get(".tList"),
      input = get("textarea"),
      status = get("[role=status]");
    get(".tPage").textContent = page.title;
    let past = false,
      rows = [],
      reply = null,
      busy = false,
      ticket = 0,
      last = "",
      target =
        typeof anchor === "object" && anchor
          ? { ...anchor }
          : { blockId: anchor || null, quote };
    const draftId = JSON.stringify([
      docId,
      target.blockId || "",
      target.quote || "",
    ]);
    input.value = drafts.get(draftId) || "";
    function reportComment() {
      window.adlTabPending?.(draftId, busy
        ? "Aguarde a gravação do comentário."
        : input.value.trim() ? "Envie ou apague o comentário em rascunho." : "");
    }
    input.addEventListener("input", reportComment);
    function context() {
      const label = reply
        ? "Para " + reply.author_name
        : target.quote || (target.blockId ? "Bloco selecionado" : "");
      get(".tContext").innerHTML = label
        ? "<span>" +
          esc(label) +
          '</span><button type="button" aria-label="Remover contexto" data-do="reset">×</button>'
        : "";
      get("button[type=submit]").textContent = reply ? "Responder" : "Comentar";
      input.placeholder = reply
        ? "Escreva uma resposta…"
        : "Escreva um comentário…";
    }
    function entry(r) {
      const date = new Date(r.created_at).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
      return (
        '<div class="tBy"><i>' +
        esc((r.author_name || "?")[0]) +
        "</i><b>" +
        esc(r.author_name) +
        "</b><time>" +
        esc(date) +
        "</time></div>" +
        (r.quote
          ? '<button class="tQuote" data-do="reveal">' +
            esc(r.quote) +
            "</button>"
          : "") +
        "<p>" +
        esc(r.body) +
        "</p>"
      );
    }
    function paint() {
      const roots = rows.filter((r) => !r.parent_id);
      for (const [cmd, label, value] of [
        ["active", "Em aberto", false],
        ["past", "Resolvidos", true],
      ]) {
        const tab = get('[data-do="' + cmd + '"]');
        tab.textContent =
          label + " · " + roots.filter((r) => !!r.resolved === value).length;
        tab.setAttribute("aria-pressed", past === value);
      }
      const scroll = list.scrollTop;
      list.innerHTML =
        roots
          .filter((r) => !!r.resolved === past)
          .map(
            (r) =>
              '<article data-thread="' +
              esc(r.id) +
              '">' +
              entry(r) +
              rows
                .filter((x) => x.parent_id === r.id)
                .map((x) => '<div class="tAnswer">' + entry(x) + "</div>")
                .join("") +
              '<div class="tLinks">' +
              (!past ? '<button data-do="reply">Responder</button>' : "") +
              '<button data-do="resolve">' +
              (past ? "Reabrir" : "Resolver") +
              "</button></div></article>",
          )
          .join("") ||
        '<div class="tEmpty">' +
          (past
            ? "Nenhuma conversa resolvida."
            : "Nenhum comentário em aberto.") +
          "</div>";
      list.scrollTop = scroll;
      if (focus) {
        const el = list.querySelector(
          '[data-thread="' + CSS.escape(focus) + '"]',
        );
        if (el) {
          el.scrollIntoView({ block: "nearest" });
          el.classList.add("tFlash");
          focus = "";
        }
      }
    }
    async function refresh() {
      const id = ++ticket;
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw Error();
        const next = await res.json();
        if (id !== ticket || !host.isConnected) return;
        if (last === JSON.stringify(next) && !focus) return;
        rows = next;
        last = JSON.stringify(next);
        if (focus) past = !!rows.find((r) => r.id === focus)?.resolved;
        if (reply && !rows.some((r) => r.id === reply.id && !r.resolved)) {
          reply = null;
          context();
        }
        paint();
      } catch {
        status.textContent = "Não foi possível carregar as conversas.";
      }
    }
    async function save(path, payload, done) {
      if (busy) return;
      busy = true;
      reportComment();
      status.textContent = "Salvando…";
      input.readOnly = true;
      try {
        const res = await fetch(path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw Error();
        const result = await res.json();
        status.textContent = "";
        done(result);
        await refresh();
        post(docId, "lab-refresh-comments");
      } catch {
        status.textContent = "Falha ao salvar. Tente novamente.";
      } finally {
        input.readOnly = false;
        busy = false;
        reportComment();
      }
    }
    get("form").onsubmit = (e) => {
      e.preventDefault();
      const body = input.value.trim();
      if (!body) return;
      const { blockId, quote, occurrence, anchorStart, anchorEnd } = target;
      save(
        url,
        reply
          ? { body, parentId: reply.id }
          : { body, blockId, quote, occurrence, anchorStart, anchorEnd },
        (result) => {
          focus = reply?.id || result.id;
          input.value = "";
          drafts.delete(draftId);
          reply = null;
          target = {};
          context();
        },
      );
    };
    host.onclick = (e) => {
      const button = e.target.closest("[data-do]");
      if (!button) return;
      const row = rows.find(
        (r) => r.id === button.closest("article")?.dataset.thread,
      );
      switch (button.dataset.do) {
        case "close":
          close();
          break;
        case "past":
        case "active":
          past = button.dataset.do === "past";
          paint();
          break;
        case "reply":
          reply = row;
          context();
          input.focus();
          break;
        case "reset":
          if (!reply) target = {};
          reply = null;
          context();
          input.focus();
          break;
        case "resolve":
          save(
            "/api/comments/" + row.id + "/resolve",
            { resolved: !row.resolved },
            () => {
              status.textContent = row.resolved
                ? "Conversa reaberta."
                : "Conversa resolvida.";
            },
          );
          break;
        case "reveal": {
          const block =
            row.block_id &&
            document.querySelector(
              '[data-block="' + CSS.escape(row.block_id) + '"]',
            );
          if (block) {
            block.scrollIntoView({ block: "center" });
            block.animate(
              [
                { outline: "2px solid #bf582f" },
                { outline: "2px solid transparent" },
              ],
              { duration: 1500 },
            );
          } else
            post(docId, "lab-reveal-comment", {
              id: row.id,
              blockId: row.block_id,
            });
          break;
        }
      }
    };
    function keys(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      } else if (
        e.target === input &&
        e.key === "Enter" &&
        (e.metaKey || e.ctrlKey)
      ) {
        e.preventDefault();
        get("form").requestSubmit();
      }
    }
    document.addEventListener("keydown", keys, true);
    const nav = new MutationObserver(() => {
      if (
        (drawer && !drawer.isConnected) ||
        !host.isConnected ||
        (modal && !modal.open) ||
        initialLocation !== location.href ||
        (initialSheet && !initialSheet.isConnected)
      )
        close(false);
    });
    nav.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    const timer = setInterval(() => {
      if (!host.isConnected || (modal && !modal.open)) return close();
      if (!document.hidden) refresh();
    }, 2200);
    function close(restore = true) {
      window.removeEventListener("resize", position);
      nav.disconnect();
      if (!reply && input.value.trim()) drafts.set(draftId, input.value);
      else drafts.delete(draftId);
      if (!busy && !drafts.has(draftId)) window.adlTabPending?.(draftId);

      clearInterval(timer);
      document.removeEventListener("keydown", keys, true);
      host.remove();
      if (current?.close === close) current = null;
      if (restore && previous?.isConnected)
        previous.focus({ preventScroll: true });
    }
    current = { close, refresh, docId };
    context();
    refresh();
    input.focus({ preventScroll: true });
  };
  window.addEventListener("message", (e) => {
    if (
      e.origin !== location.origin ||
      !["lab-comments", "lab-comments-changed"].includes(e.data?.type)
    )
      return;
    const { docId, type, anchor, focus } = e.data;
    if (!frameFor(docId).some((f) => f.contentWindow === e.source)) return;
    if (type === "lab-comments-changed") {
      if (current?.docId === docId) current.refresh();
      return;
    }
    const page = KB.pages.find((p) => p.docId === docId) || {
      docId,
      title: frameFor(docId)[0]?.title || "Documento",
    };
    talk8(page, anchor || "", anchor?.quote, focus);
  });
})();
