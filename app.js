(() => {
  "use strict";

  const POINTS = [3, 2, 1];
  const TOTAL_SLIDES = 4; // 0: Início, 1: Deslizar & escolher 5, 2: Votar pódio, 3: Placar
  const PREVOTE_STORAGE_KEY = "nt_demo_prevotes_all";

  const byId = new Map(window.TRILOGIES.map((t) => [t.id, t]));
  const params = new URLSearchParams(window.location.search);

  // Estado
  let activeIds = resolveInitialIds();
  let scriptUrl = resolveInitialScriptUrl();
  let currentSlide = 0;
  let deckIndex = 0;
  let deckAnimDir = "";
  let pickedIds = [];
  let votesCache = [];
  let preVotesCache = [];
  let activeResultTab = "final";

  const draft = {
    name: "",
    ranks: [],
    comment: "",
  };

  function resolveInitialIds() {
    const raw = params.get("trilogias");
    if (raw) {
      const unique = [
        ...new Set(
          raw
            .split(",")
            .map((s) => s.trim())
            .filter((id) => byId.has(id))
        ),
      ];
      if (unique.length === 5) return unique;
    }
    const defaults = (window.APP_CONFIG.DEFAULT_SELECTED_IDS || []).filter((id) =>
      byId.has(id)
    );
    return defaults.length === 5
      ? defaults
      : window.TRILOGIES.slice(0, 5).map((t) => t.id);
  }

  function resolveInitialScriptUrl() {
    const fromQuery = params.get("api");
    if (fromQuery && fromQuery.startsWith("https://")) return fromQuery.trim();
    const fromConfig = (window.APP_CONFIG.SCRIPT_URL || "").trim();
    if (fromConfig) return fromConfig;
    return (localStorage.getItem("nt_script_url") || "").trim();
  }

  function isLiveMode() {
    return Boolean(scriptUrl && scriptUrl.startsWith("https://"));
  }

  function getSessionKey() {
    return activeIds.join(",");
  }

  function getVotesStorageKey() {
    return "nt_demo_votes_" + getSessionKey();
  }

  function getActiveTrilogies() {
    return activeIds.map((id) => byId.get(id)).filter(Boolean);
  }

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      el.hidden = true;
    }, 2400);
  }

  function goToSlide(idx) {
    currentSlide = Math.max(0, Math.min(TOTAL_SLIDES - 1, idx));

    document.querySelectorAll(".slide").forEach((s) => {
      s.classList.toggle("is-active", Number(s.dataset.slide) === currentSlide);
    });

    document.querySelectorAll(".sdot").forEach((dot) => {
      const n = Number(dot.dataset.goto);
      dot.classList.toggle("is-active", n === currentSlide);
      dot.classList.toggle("is-done", n < currentSlide);
    });

    if (currentSlide === 1) renderDeck();
    if (currentSlide === 2) renderVoteGrid();
    if (currentSlide === 3) loadAndRenderResults();

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function hasExistingVoteForName(name) {
    const norm = String(name || "").trim().toLowerCase();
    if (!norm) return false;
    const inVotes = votesCache.some(
      (v) => String(v.name || "").trim().toLowerCase() === norm
    );
    const inPre = preVotesCache.some(
      (p) => String(p.name || "").trim().toLowerCase() === norm
    );
    return inVotes || inPre;
  }

  function updateExistingVoteNotice() {
    const name = $("voterNameInput").value.trim();
    const box = $("existingVoteBox");
    if (hasExistingVoteForName(name)) {
      $("existingVoteText").innerHTML = `Já existe um voto salvo de <strong>${escapeHtml(name)}</strong>. Quer refazer ou excluir?`;
      box.hidden = false;
    } else {
      box.hidden = true;
    }
  }

  async function deleteVoteByName(name) {
    const norm = String(name || "").trim().toLowerCase();
    if (!norm) return;

    if (isLiveMode()) {
      const res = await fetch(scriptUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "delete_my_vote",
          name,
          sessionKey: getSessionKey(),
          deleteAllSessions: true,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Erro ao excluir voto");
    } else {
      // Remove de todas as sessões salvas neste navegador para esse nome
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && key.startsWith("nt_demo_votes_")) {
          try {
            const arr = JSON.parse(localStorage.getItem(key) || "[]");
            const next = arr.filter(
              (v) => String(v.name || "").trim().toLowerCase() !== norm
            );
            localStorage.setItem(key, JSON.stringify(next));
          } catch {}
        }
      }
      const nextPre = preVotesCache.filter(
        (p) => String(p.name || "").trim().toLowerCase() !== norm
      );
      localStorage.setItem(PREVOTE_STORAGE_KEY, JSON.stringify(nextPre));
    }

    votesCache = votesCache.filter(
      (v) => String(v.name || "").trim().toLowerCase() !== norm
    );
    preVotesCache = preVotesCache.filter(
      (p) => String(p.name || "").trim().toLowerCase() !== norm
    );
    renderWelcome();
  }

  let pendingConfirmMode = "delete"; // "delete" | "redo"

  function openConfirmVoteModal(mode) {
    pendingConfirmMode = mode;
    const isRedo = mode === "redo";
    $("confirmVoteTitle").textContent = isRedo ? "Refazer o voto" : "Excluir meu voto";
    $("confirmVoteDesc").textContent = draft.name
      ? isRedo
        ? `Confirme seu nome (${draft.name}) para apagar o voto anterior e votar novamente.`
        : `Confirme seu nome (${draft.name}) para excluir permanentemente o seu voto.`
      : isRedo
      ? "Digite o mesmo nome usado no início para apagar o voto anterior e votar novamente."
      : "Digite o mesmo nome usado no início para excluir o seu voto.";
    $("btnExecuteConfirmAction").textContent = isRedo ? "Apagar e refazer" : "Excluir voto";
    $("confirmVoteNameInput").value = draft.name || "";
    $("confirmVoteError").textContent = "";
    $("confirmVoteModal").hidden = false;
    $("confirmVoteNameInput").focus();
  }

  function closeConfirmVoteModal() {
    $("confirmVoteModal").hidden = true;
  }

  // TELA 1: Início
  function renderWelcome() {
    $("homeVoteCount").textContent = String(votesCache.length);
    document.querySelectorAll(".total-voters-label").forEach((el) => {
      el.textContent = String(window.APP_CONFIG.TOTAL_VOTERS || 5);
    });
    updateExistingVoteNotice();
  }

  // TELA 2: Card deslizável (apresentação + escolha das 5 no mesmo lugar!)
  function renderDeck() {
    const total = window.TRILOGIES.length;
    if (deckIndex < 0) deckIndex = total - 1;
    if (deckIndex >= total) deckIndex = 0;

    const t = window.TRILOGIES[deckIndex];
    const isPicked = pickedIds.includes(t.id);
    const remaining = 5 - pickedIds.length;

    $("deckCounter").textContent = `Filme ${deckIndex + 1} de ${total}`;
    const pill = $("pickedPill");
    pill.textContent = `${pickedIds.length} / 5`;
    pill.classList.toggle("is-full", pickedIds.length === 5);

    // Tira das já escolhidas
    const tray = $("pickedTray");
    if (pickedIds.length === 0) {
      tray.innerHTML = `<span class="picked-empty">Suas 5 escolhidas vão aparecer aqui.</span>`;
    } else {
      tray.innerHTML = pickedIds
        .map((id) => {
          const item = byId.get(id);
          return `
            <span class="picked-chip">
              <img src="${escapeHtml(item.poster)}" alt="" />
              <span>${escapeHtml(item.title.split("(")[0].trim())}</span>
              <button type="button" data-unpick-id="${item.id}" aria-label="Remover ${escapeHtml(item.title)}">×</button>
            </span>
          `;
        })
        .join("");
      tray.querySelectorAll("[data-unpick-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          pickedIds = pickedIds.filter((x) => x !== btn.dataset.unpickId);
          renderDeck();
        });
      });
    }

    // Card do filme atual
    const card = $("swipeCard");
    card.classList.toggle("is-picked", isPicked);
    card.classList.remove("slide-left", "slide-right");
    if (deckAnimDir) {
      void card.offsetWidth;
      card.classList.add(deckAnimDir);
      deckAnimDir = "";
    }

    card.innerHTML = `
      <img class="swipe-poster" src="${escapeHtml(t.poster)}" alt="Pôster de ${escapeHtml(t.title)}" />
      <div class="swipe-body">
        <span class="tier-badge ${t.tier === "TOP TRI" ? "is-top" : ""}">${escapeHtml(t.tier)}</span>
        <h3>${escapeHtml(t.title)}</h3>
        <p class="swipe-meta">${escapeHtml(t.genre)} • ${escapeHtml(t.runtime)} • ${escapeHtml(t.years)}</p>
        <p class="swipe-synopsis">${escapeHtml(t.synopsis)}</p>
        <ul class="films-inline">
          ${t.films.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}
        </ul>
      </div>
    `;

    // Botão de escolher
    const likeBtn = $("btnTogglePick");
    likeBtn.classList.toggle("is-active", isPicked);
    likeBtn.textContent = isPicked ? "✓ Escolhida (toque para tirar)" : "Quero ver hoje! ♡";

    // Botão de avançar para votação final
    const goBtn = $("btnGoFinalVote");
    goBtn.disabled = pickedIds.length !== 5;
    $("goFinalLabel").textContent =
      pickedIds.length === 5
        ? "Pronto! Ir para meu voto"
        : `Escolha mais ${remaining} para continuar`;
  }

  function stepDeck(delta) {
    deckAnimDir = delta > 0 ? "slide-left" : "slide-right";
    deckIndex += delta;
    renderDeck();
  }

  function toggleCurrentPick() {
    const t = window.TRILOGIES[deckIndex];
    const idx = pickedIds.indexOf(t.id);
    if (idx >= 0) {
      pickedIds.splice(idx, 1);
      renderDeck();
      return;
    }
    if (pickedIds.length >= 5) {
      showToast("Já tem 5 escolhidas! Remova uma acima para trocar.");
      return;
    }
    pickedIds.push(t.id);
    if (pickedIds.length === 5) {
      renderDeck();
      showToast("5 escolhidas! Agora é só ir para seu voto.");
    } else {
      // Avança automaticamente para o próximo filme para ficar gostoso de usar!
      deckAnimDir = "slide-left";
      deckIndex += 1;
      renderDeck();
    }
  }

  // Suporte a swipe (dedo no celular)
  function bindSwipeGestures() {
    const card = $("swipeCard");
    let startX = 0;
    let startY = 0;

    card.addEventListener(
      "touchstart",
      (e) => {
        if (!e.touches[0]) return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
      },
      { passive: true }
    );

    card.addEventListener(
      "touchend",
      (e) => {
        if (!e.changedTouches[0]) return;
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
          stepDeck(dx < 0 ? 1 : -1);
        }
      },
      { passive: true }
    );
  }

  // TELA 3: Voto final (pódio 3-2-1 nas 5 escolhidas)
  function renderVoteGrid() {
    const list = getActiveTrilogies();
    $("voteGrid").innerHTML = list
      .map((t) => {
        const rankIdx = draft.ranks.indexOf(t.id);
        const cls = rankIdx >= 0 ? `is-rank-${rankIdx + 1}` : "";
        const ribbon =
          rankIdx >= 0
            ? `<span class="rank-ribbon">${rankIdx + 1}º • ${POINTS[rankIdx]} pt${POINTS[rankIdx] > 1 ? "s" : ""}</span>`
            : "";
        return `
          <button type="button" class="vote-card ${cls}" data-vote-id="${t.id}">
            ${ribbon}
            <img src="${escapeHtml(t.poster)}" alt="Pôster de ${escapeHtml(t.title)}" />
            <span class="vote-card-title">${escapeHtml(t.title)}</span>
            <span class="vote-card-meta">${escapeHtml(t.runtime)}</span>
          </button>
        `;
      })
      .join("");

    $("voteGrid").querySelectorAll("[data-vote-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.voteId;
        const pos = draft.ranks.indexOf(id);
        if (pos >= 0) draft.ranks.splice(pos, 1);
        else if (draft.ranks.length < 3) draft.ranks.push(id);
        else draft.ranks[2] = id;
        $("voteError").textContent = "";
        renderVoteGrid();
      });
    });

    $("commentInput").value = draft.comment;
  }

  // PERSISTÊNCIA (Google Sheets ou Modo Teste local)
  async function fetchAllData() {
    if (isLiveMode()) {
      const url = `${scriptUrl}?session=${encodeURIComponent(getSessionKey())}&t=${Date.now()}`;
      const res = await fetch(url);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Erro ao ler planilha");
      votesCache = Array.isArray(data.votes) ? data.votes : [];
      preVotesCache = Array.isArray(data.preVotes) ? data.preVotes : [];
      return;
    }
    try {
      votesCache = JSON.parse(localStorage.getItem(getVotesStorageKey()) || "[]");
    } catch {
      votesCache = [];
    }
    try {
      preVotesCache = JSON.parse(localStorage.getItem(PREVOTE_STORAGE_KEY) || "[]");
    } catch {
      preVotesCache = [];
    }
  }

  async function savePreVote(name, picks) {
    if (isLiveMode()) {
      const res = await fetch(scriptUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "prevote", name, picks }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Erro ao salvar escolhas");
      return data;
    }
    const norm = name.trim().toLowerCase();
    const idx = preVotesCache.findIndex((p) => p.name.trim().toLowerCase() === norm);
    const entry = { name, picks, timestamp: new Date().toISOString() };
    if (idx >= 0) preVotesCache[idx] = entry;
    else preVotesCache.push(entry);
    localStorage.setItem(PREVOTE_STORAGE_KEY, JSON.stringify(preVotesCache));
    return { ok: true };
  }

  async function saveVote(payload) {
    if (isLiveMode()) {
      const res = await fetch(scriptUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Erro ao salvar voto");
      return data;
    }
    const list = await fetchVotesOnlyLocal();
    const norm = payload.name.trim().toLowerCase();
    const idx = list.findIndex((v) => v.name.trim().toLowerCase() === norm);
    const entry = { ...payload, timestamp: new Date().toISOString() };
    if (idx >= 0) list[idx] = entry;
    else list.push(entry);
    localStorage.setItem(getVotesStorageKey(), JSON.stringify(list));
    votesCache = list;
    return { ok: true };
  }

  function fetchVotesOnlyLocal() {
    try {
      return Promise.resolve(
        JSON.parse(localStorage.getItem(getVotesStorageKey()) || "[]")
      );
    } catch {
      return Promise.resolve([]);
    }
  }

  // TELA 4: Placar limpo
  function switchResultTab(tab) {
    activeResultTab = tab;
    document.querySelectorAll("[data-result-tab]").forEach((btn) => {
      const active = btn.dataset.resultTab === tab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    $("finalResultsView").hidden = tab !== "final";
    $("preVoteResultsView").hidden = tab !== "prevote";
  }

  async function loadAndRenderResults() {
    $("resultsSummaryText").textContent = "Atualizando...";
    try {
      await fetchAllData();
    } catch (err) {
      $("resultsSummaryText").textContent =
        "Erro ao conectar na planilha. Confira a URL no ícone ⚙️.";
      $("rankingPanel").innerHTML = `<div class="empty-state">${escapeHtml(err.message)}</div>`;
      return;
    }

    const totalExpected = window.APP_CONFIG.TOTAL_VOTERS || 5;
    const list = getActiveTrilogies();
    $("homeVoteCount").textContent = String(votesCache.length);
    $("subtleModeNote").hidden = isLiveMode();
    $("resultsStatusKicker").textContent = isLiveMode()
      ? "Placar ao vivo"
      : "Placar de teste";

    $("resultsHeading").innerHTML = draft.name
      ? `Valeu, <span>${escapeHtml(draft.name)}</span>!`
      : `Placar da <span>votação</span>`;

    $("resultsSummaryText").textContent =
      votesCache.length === 0
        ? `0 de ${totalExpected} votos ainda.`
        : votesCache.length < totalExpected
        ? `${votesCache.length} de ${totalExpected} votos recebidos.`
        : `Todos os ${votesCache.length} votos recebidos!`;

    // Votação final
    const scores = new Map(
      list.map((t) => [t.id, { t, pts: 0, first: 0, second: 0, third: 0 }])
    );
    for (const v of votesCache) {
      (v.ranks || []).forEach((tid, idx) => {
        const item = scores.get(tid);
        if (!item || idx > 2) return;
        item.pts += POINTS[idx];
        if (idx === 0) item.first += 1;
        if (idx === 1) item.second += 1;
        if (idx === 2) item.third += 1;
      });
    }

    const ranking = [...scores.values()].sort(
      (a, b) => b.pts - a.pts || b.first - a.first || b.second - a.second
    );
    const maxPts = Math.max(1, ranking[0]?.pts || 0);
    const topPts = ranking[0]?.pts || 0;

    $("rankingPanel").innerHTML = ranking
      .map((item, idx) => {
        const pct = topPts > 0 ? Math.round((item.pts / maxPts) * 100) : 0;
        const win = topPts > 0 && idx === 0;
        return `
          <div class="result-row ${win ? "is-winner" : ""}">
            <div class="result-pos">${idx + 1}º</div>
            <img src="${escapeHtml(item.t.poster)}" alt="Pôster de ${escapeHtml(item.t.title)}" />
            <div class="result-info">
              <h3>${escapeHtml(item.t.title)} ${win ? `<span class="winner-tag">Vencendo</span>` : ""}</h3>
              <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
              <div class="result-breakdown">1º: ${item.first} • 2º: ${item.second} • 3º: ${item.third}</div>
            </div>
            <div class="result-points">
              <strong>${item.pts}</strong>
              <span>pt${item.pts === 1 ? "" : "s"}</span>
            </div>
          </div>
        `;
      })
      .join("");

    $("voterChips").innerHTML = votesCache
      .map((v) => `<span class="voter-chip">✓ ${escapeHtml(v.name)}</span>`)
      .join("");

    const comments = votesCache
      .filter((v) => v.comment)
      .map((v) => `<li><strong>${escapeHtml(v.name)}:</strong> “${escapeHtml(v.comment)}”</li>`);
    $("commentList").hidden = comments.length === 0;
    $("commentList").innerHTML = comments.join("");

    // Ranking pré-escolhas (13)
    const tally = new Map(window.TRILOGIES.map((t) => [t.id, 0]));
    for (const pv of preVotesCache) {
      for (const id of pv.picks || []) {
        if (tally.has(id)) tally.set(id, tally.get(id) + 1);
      }
    }
    const maxPre = Math.max(1, ...tally.values());
    const preRank = [...window.TRILOGIES]
      .map((t) => ({ t, count: tally.get(t.id) || 0 }))
      .sort((a, b) => b.count - a.count || a.t.tierRank - b.t.tierRank);

    $("preVoteTabCount").textContent = String(preVotesCache.length);
    $("preVoteRankingPanel").innerHTML = preRank
      .map((item, idx) => {
        const pct = item.count > 0 ? Math.round((item.count / maxPre) * 100) : 0;
        const inTop = idx < 5 && item.count > 0;
        return `
          <div class="result-row ${inTop ? "is-winner" : ""}">
            <div class="result-pos">${idx + 1}º</div>
            <img src="${escapeHtml(item.t.poster)}" alt="Pôster de ${escapeHtml(item.t.title)}" />
            <div class="result-info">
              <h3>${escapeHtml(item.t.title)} ${inTop ? `<span class="winner-tag">Top 5</span>` : ""}</h3>
              <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
              <div class="result-breakdown">${escapeHtml(item.t.genre)} • ${escapeHtml(item.t.runtime)}</div>
            </div>
            <div class="result-points">
              <strong>${item.count}</strong>
              <span>voto${item.count === 1 ? "" : "s"}</span>
            </div>
          </div>
        `;
      })
      .join("");

    $("preVoterChips").innerHTML = preVotesCache
      .map((p) => `<span class="voter-chip">✓ ${escapeHtml(p.name)}</span>`)
      .join("");

    switchResultTab(activeResultTab);
  }

  function buildShareUrl() {
    const u = new URL(window.location.href);
    u.searchParams.set("trilogias", activeIds.join(","));
    const cfgUrl = (window.APP_CONFIG.SCRIPT_URL || "").trim();
    if (scriptUrl && scriptUrl !== cfgUrl) u.searchParams.set("api", scriptUrl);
    else u.searchParams.delete("api");
    return u.toString();
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast("Link copiado! Só mandar no grupo.");
    } catch {
      showToast("Copie o link manualmente.");
    }
  }

  function requireName() {
    const name = $("voterNameInput").value.trim() || draft.name;
    if (!name) {
      $("nameError").textContent = "Digite seu nome para começar 😉";
      goToSlide(0);
      $("voterNameInput").focus();
      return "";
    }
    $("nameError").textContent = "";
    draft.name = name;
    return name;
  }

  function bindEvents() {
    $("btnHome").addEventListener("click", () => goToSlide(0));
    $("btnJumpResults").addEventListener("click", () => {
      activeResultTab = "final";
      goToSlide(3);
    });

    document.querySelectorAll(".sdot").forEach((dot) => {
      dot.addEventListener("click", () => {
        const target = Number(dot.dataset.goto);
        if (target === 2 && pickedIds.length !== 5 && draft.ranks.length === 0) {
          goToSlide(1);
          showToast("Escolha 5 filmes primeiro!");
          return;
        }
        goToSlide(target);
      });
    });

    $("btnStart").addEventListener("click", () => {
      const name = requireName();
      if (!name) return;
      if (hasExistingVoteForName(name)) {
        updateExistingVoteNotice();
        showToast("Esse nome já votou — escolha Refazer ou Excluir abaixo!");
        return;
      }
      deckIndex = 0;
      goToSlide(1);
    });

    $("voterNameInput").addEventListener("input", () => {
      $("nameError").textContent = "";
      updateExistingVoteNotice();
    });

    $("voterNameInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") $("btnStart").click();
    });

    $("btnConfirmRedoFromHome").addEventListener("click", async () => {
      const name = requireName();
      if (!name) return;
      try {
        await deleteVoteByName(name);
        draft.name = name;
        draft.ranks = [];
        draft.comment = "";
        pickedIds = [];
        deckIndex = 0;
        updateExistingVoteNotice();
        showToast(`Voto anterior de ${name} apagado! Pode refazer.`);
        goToSlide(1);
      } catch (err) {
        showToast("Erro ao apagar voto: " + err.message);
      }
    });

    $("btnConfirmDeleteFromHome").addEventListener("click", async () => {
      const name = requireName();
      if (!name) return;
      try {
        await deleteVoteByName(name);
        updateExistingVoteNotice();
        showToast(`Voto de ${name} excluído!`);
      } catch (err) {
        showToast("Erro ao excluir voto: " + err.message);
      }
    });

    // Deck
    $("btnDeckPrev").addEventListener("click", () => stepDeck(-1));
    $("btnDeckNext").addEventListener("click", () => stepDeck(1));
    $("btnSkipCard").addEventListener("click", () => stepDeck(1));
    $("btnTogglePick").addEventListener("click", toggleCurrentPick);

    document.addEventListener("keydown", (e) => {
      if (currentSlide !== 1 || !$("settingsModal").hidden) return;
      if (e.key === "ArrowRight") stepDeck(1);
      if (e.key === "ArrowLeft") stepDeck(-1);
    });

    $("btnGoFinalVote").addEventListener("click", async () => {
      const name = requireName();
      if (!name || pickedIds.length !== 5) return;
      const btn = $("btnGoFinalVote");
      btn.disabled = true;
      $("goFinalLabel").textContent = "Salvando...";
      try {
        await savePreVote(name, [...pickedIds]);
        activeIds = [...pickedIds];
        draft.ranks = draft.ranks.filter((id) => activeIds.includes(id));
        window.history.replaceState({}, "", buildShareUrl());
        goToSlide(2);
      } catch (err) {
        showToast("Erro ao salvar: " + err.message);
      } finally {
        btn.disabled = pickedIds.length !== 5;
        $("goFinalLabel").textContent =
          pickedIds.length === 5
            ? "Pronto! Ir para meu voto"
            : `Escolha mais ${5 - pickedIds.length} para continuar`;
      }
    });

    // Voto final
    $("btnClearPodium").addEventListener("click", () => {
      draft.ranks = [];
      renderVoteGrid();
    });

    $("btnBackToDeck").addEventListener("click", () => goToSlide(1));

    $("btnSubmitVote").addEventListener("click", async () => {
      const name = requireName();
      if (!name) return;
      if (!draft.ranks[0]) {
        $("voteError").textContent = "Toque na sua trilogia favorita (1º lugar)!";
        return;
      }
      draft.comment = $("commentInput").value.trim();
      const btn = $("btnSubmitVote");
      btn.disabled = true;
      $("submitBtnLabel").textContent = "Enviando...";
      try {
        await saveVote({
          name,
          sessionKey: getSessionKey(),
          vibe: "",
          time: "",
          ranks: [...draft.ranks],
          avoid: "",
          seenMap: {},
          comment: draft.comment,
        });
        showToast("Voto registrado!");
        activeResultTab = "final";
        goToSlide(3);
      } catch (err) {
        showToast("Erro ao enviar: " + err.message);
      } finally {
        btn.disabled = false;
        $("submitBtnLabel").textContent = "Enviar meu voto";
      }
    });

    // Placar
    document.querySelectorAll("[data-result-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchResultTab(btn.dataset.resultTab));
    });

    $("btnShareLink").addEventListener("click", () => copyText(buildShareUrl()));

    $("btnDeleteMyVote").addEventListener("click", () => openConfirmVoteModal("delete"));
    $("btnRedoMyVote").addEventListener("click", () => openConfirmVoteModal("redo"));

    $("btnCloseConfirmModal").addEventListener("click", closeConfirmVoteModal);
    $("btnCancelConfirmModal").addEventListener("click", closeConfirmVoteModal);
    $("confirmVoteModal").addEventListener("click", (e) => {
      if (e.target === $("confirmVoteModal")) closeConfirmVoteModal();
    });

    $("btnExecuteConfirmAction").addEventListener("click", async () => {
      const typed = $("confirmVoteNameInput").value.trim();
      if (!typed) {
        $("confirmVoteError").textContent = "Digite o nome usado no voto.";
        return;
      }
      if (draft.name && typed.toLowerCase() !== draft.name.trim().toLowerCase()) {
        $("confirmVoteError").textContent = `O nome precisa ser igual ao do voto (${draft.name}).`;
        return;
      }
      if (!draft.name && !hasExistingVoteForName(typed)) {
        $("confirmVoteError").textContent = `Nenhum voto encontrado para "${typed}".`;
        return;
      }

      const btn = $("btnExecuteConfirmAction");
      btn.disabled = true;
      try {
        await deleteVoteByName(typed);
        closeConfirmVoteModal();
        if (pendingConfirmMode === "redo") {
          draft.name = typed;
          $("voterNameInput").value = typed;
          draft.ranks = [];
          draft.comment = "";
          pickedIds = [];
          deckIndex = 0;
          showToast(`Voto de ${typed} apagado! Agora vote novamente.`);
          goToSlide(1);
        } else {
          draft.name = "";
          draft.ranks = [];
          draft.comment = "";
          pickedIds = [];
          $("voterNameInput").value = "";
          showToast(`Voto de ${typed} excluído!`);
          loadAndRenderResults();
        }
      } catch (err) {
        $("confirmVoteError").textContent = "Erro: " + err.message;
      } finally {
        btn.disabled = false;
      }
    });

    $("btnVoteAgain").addEventListener("click", () => {
      draft.name = "";
      draft.ranks = [];
      draft.comment = "";
      pickedIds = [];
      deckIndex = 0;
      $("voterNameInput").value = "";
      updateExistingVoteNotice();
      goToSlide(0);
    });

    $("btnResetDemo").addEventListener("click", () => {
      if (confirm("Limpar votos de teste salvos neste navegador?")) {
        localStorage.removeItem(getVotesStorageKey());
        localStorage.removeItem(PREVOTE_STORAGE_KEY);
        votesCache = [];
        preVotesCache = [];
        loadAndRenderResults();
        showToast("Votos de teste apagados.");
      }
    });

    // Modal do organizador
    $("btnOpenSettings").addEventListener("click", () => {
      $("scriptUrlInput").value = scriptUrl;
      $("shareUrlPreview").value = buildShareUrl();
      $("settingsModal").hidden = false;
    });
    const closeModal = () => {
      $("settingsModal").hidden = true;
    };
    $("btnCloseSettings").addEventListener("click", closeModal);
    $("btnCancelSettings").addEventListener("click", closeModal);
    $("settingsModal").addEventListener("click", (e) => {
      if (e.target === $("settingsModal")) closeModal();
    });
    $("btnCopyCustomUrl").addEventListener("click", () =>
      copyText($("shareUrlPreview").value)
    );
    $("btnSaveSettings").addEventListener("click", () => {
      scriptUrl = $("scriptUrlInput").value.trim();
      if (scriptUrl) localStorage.setItem("nt_script_url", scriptUrl);
      else localStorage.removeItem("nt_script_url");
      window.history.replaceState({}, "", buildShareUrl());
      $("shareUrlPreview").value = buildShareUrl();
      closeModal();
      showToast("Salvo!");
      if (currentSlide === 3) loadAndRenderResults();
    });
  }

  bindSwipeGestures();
  bindEvents();
  fetchAllData()
    .catch(() => {})
    .finally(renderWelcome);
})();
