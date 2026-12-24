(() => {
  "use strict";

  const VIBE_LABELS = {
    aventura: "Aventura & diversão",
    epico: "Épico inesquecível",
    acao: "Ação & suspense",
    classico: "Clássico, cult ou terror",
  };

  const TIME_LABELS = {
    curta: "Rapidinho (até ~6h)",
    media: "Ritmo médio (~6h a 8h)",
    longa: "Épico sem pressa (+8h)",
    qualquer: "Tanto faz o tempo!",
  };

  const SEEN_LABELS = {
    vi: "Já vi e gosto",
    quero: "Quero muito ver",
    nunca: "Nunca vi",
  };

  const POINTS = [3, 2, 1];
  const TOTAL_SLIDES = 7;

  const byId = new Map(window.TRILOGIES.map((t) => [t.id, t]));
  const params = new URLSearchParams(window.location.search);

  // Estado da sessão
  let activeIds = resolveInitialIds();
  let scriptUrl = resolveInitialScriptUrl();
  let currentSlide = 0;
  let filmIndex = 0;
  let votesCache = [];
  let pickerSelection = [...activeIds];
  let autoAdvanceTimer = null;

  // Estado do votante atual
  const draft = {
    name: "",
    vibe: "",
    time: "",
    ranks: [], // [id1, id2, id3]
    avoid: "",
    seenMap: {},
    comment: "",
  };

  function resolveInitialIds() {
    const raw = params.get("trilogias");
    if (raw) {
      const parsed = raw
        .split(",")
        .map((s) => s.trim())
        .filter((id) => byId.has(id));
      const unique = [...new Set(parsed)];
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

  function getActiveTrilogies() {
    return activeIds.map((id) => byId.get(id)).filter(Boolean);
  }

  function getSessionKey() {
    return activeIds.join(",");
  }

  function getLocalStorageKey() {
    return "nt_demo_votes_" + getSessionKey();
  }

  function isLiveMode() {
    return Boolean(scriptUrl && scriptUrl.startsWith("https://"));
  }

  // Elementos DOM
  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      el.hidden = true;
    }, 2800);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function updateModeBadge() {
    const badge = $("modeBadge");
    if (isLiveMode()) {
      badge.textContent = "Planilha ativa";
      badge.classList.add("is-live");
    } else {
      badge.textContent = "Modo teste";
      badge.classList.remove("is-live");
    }
    $("demoBanner").hidden = isLiveMode();
    $("btnResetDemo").hidden = isLiveMode();
  }

  function goToSlide(index) {
    if (autoAdvanceTimer) {
      clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
    }
    currentSlide = Math.max(0, Math.min(TOTAL_SLIDES - 1, index));

    document.querySelectorAll(".slide").forEach((s) => {
      s.classList.toggle("is-active", Number(s.dataset.slide) === currentSlide);
    });

    // Atualiza pills da navegação superior
    const mapActive = (pillSlide) => {
      if (currentSlide === 2 || currentSlide === 3) return pillSlide === 2;
      if (currentSlide === 4 || currentSlide === 5) return pillSlide === 4;
      return pillSlide === currentSlide;
    };
    document.querySelectorAll(".step-pill").forEach((p) => {
      p.classList.toggle("is-active", mapActive(Number(p.dataset.goto)));
    });

    const pct = ((currentSlide + 1) / TOTAL_SLIDES) * 100;
    $("progressFill").style.width = `${pct}%`;

    if (currentSlide === 1) renderShowcase();
    if (currentSlide === 3) renderRuntimePreview();
    if (currentSlide === 4) renderVoteSlide();
    if (currentSlide === 5) renderAvoidSlide();
    if (currentSlide === 6) loadAndRenderResults();

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // SLIDE 0: Tira de pôsteres
  function renderWelcome() {
    const list = getActiveTrilogies();
    $("welcomePosterStrip").innerHTML = list
      .map(
        (t) =>
          `<img src="${escapeHtml(t.poster)}" alt="Pôster de ${escapeHtml(t.title)}" loading="eager" />`
      )
      .join("");
    document.querySelectorAll(".total-voters-label").forEach((el) => {
      el.textContent = String(window.APP_CONFIG.TOTAL_VOTERS || 5);
    });
    $("homeVoteCount").textContent = String(votesCache.length);
  }

  // SLIDE 1: Vitrine das 5 trilogias
  function renderShowcase() {
    const list = getActiveTrilogies();
    if (filmIndex >= list.length) filmIndex = 0;
    const t = list[filmIndex];

    $("showcaseCounter").textContent = `${filmIndex + 1} de ${list.length}`;

    $("showcaseTabs").innerHTML = list
      .map(
        (item, idx) => `
          <button type="button" class="showcase-tab ${idx === filmIndex ? "is-active" : ""}" data-film-idx="${idx}" role="tab" aria-selected="${idx === filmIndex}">
            <img src="${escapeHtml(item.poster)}" alt="" />
            <span class="showcase-tab-title">${escapeHtml(item.title)}</span>
          </button>
        `
      )
      .join("");

    const seenVal = draft.seenMap[t.id] || "";
    $("showcaseCard").innerHTML = `
      <div class="showcase-poster-wrap">
        <img class="showcase-poster" src="${escapeHtml(t.poster)}" alt="Pôster oficial de ${escapeHtml(t.title)}" />
      </div>
      <div class="showcase-body">
        <span class="tier-badge ${t.tier === "TOP TRI" ? "is-top" : ""}">${escapeHtml(t.tier)}</span>
        <h3>${escapeHtml(t.title)}</h3>
        <p class="orig-title">${escapeHtml(t.originalTitle)} • ${escapeHtml(t.years)}</p>
        <div class="meta-chips">
          <span class="meta-chip">🎬 ${escapeHtml(t.genre)}</span>
          <span class="meta-chip">⏱️ Maratona: ${escapeHtml(t.runtime)}</span>
        </div>
        <p class="synopsis-text">${escapeHtml(t.synopsis)}</p>
        <ul class="films-list">
          ${t.films.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}
        </ul>
        <div class="peewee-callout">
          <strong>${escapeHtml(t.noteLabel || "No vídeo (PeeWeeCast):")}</strong> ${escapeHtml(t.peeweeNote)}
        </div>
        <div class="seen-row">
          <span class="seen-label">Você já viu?</span>
          ${Object.entries(SEEN_LABELS)
            .map(
              ([k, label]) => `
                <button type="button" class="seen-chip ${seenVal === k ? "is-active" : ""}" data-seen-id="${t.id}" data-seen-val="${k}">
                  ${escapeHtml(label)}
                </button>
              `
            )
            .join("")}
        </div>
      </div>
    `;

    $("showcaseDots").innerHTML = list
      .map(
        (_, idx) =>
          `<button type="button" class="dot-ind ${idx === filmIndex ? "is-active" : ""}" data-film-idx="${idx}" aria-label="Ver trilogia ${idx + 1}"></button>`
      )
      .join("");

    $("btnPrevFilm").textContent =
      filmIndex === 0 ? "← Início" : "← Filme anterior";
    $("btnNextFilm").textContent =
      filmIndex === list.length - 1 ? "Ir para as perguntas →" : "Próximo filme →";

    document.querySelectorAll("[data-film-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        filmIndex = Number(btn.dataset.filmIdx);
        renderShowcase();
      });
    });

    document.querySelectorAll("[data-seen-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.seenId;
        const val = btn.dataset.seenVal;
        draft.seenMap[id] = draft.seenMap[id] === val ? "" : val;
        renderShowcase();
      });
    });
  }

  // SLIDE 3: Preview de duração
  function renderRuntimePreview() {
    const list = [...getActiveTrilogies()].sort((a, b) =>
      a.runtime.localeCompare(b.runtime)
    );
    $("runtimePreview").innerHTML = list
      .map(
        (t) => `
          <div class="rt-item">
            <span>${escapeHtml(t.title)}</span>
            <strong>${escapeHtml(t.runtime)}</strong>
          </div>
        `
      )
      .join("");
  }

  // SLIDE 4: Votação em pódio 3-2-1
  function renderVoteSlide() {
    const list = getActiveTrilogies();

    $("podiumSlots").innerHTML = [0, 1, 2]
      .map((slotIdx) => {
        const tid = draft.ranks[slotIdx];
        const t = tid ? byId.get(tid) : null;
        return `
          <div class="podium-slot ${t ? "is-filled" : ""}">
            <span class="slot-medal m${slotIdx + 1}">${slotIdx + 1}º</span>
            <div class="slot-text">
              <strong>${t ? escapeHtml(t.title) : slotIdx === 0 ? "Escolha sua favorita" : "Opcional"}</strong>
              <span>${POINTS[slotIdx]} ponto${POINTS[slotIdx] > 1 ? "s" : ""}</span>
            </div>
          </div>
        `;
      })
      .join("");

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
            <span class="vote-card-meta">${escapeHtml(t.tier)} • ${escapeHtml(t.runtime)}</span>
          </button>
        `;
      })
      .join("");

    document.querySelectorAll("[data-vote-id]").forEach((card) => {
      card.addEventListener("click", () => {
        const id = card.dataset.voteId;
        const pos = draft.ranks.indexOf(id);
        if (pos >= 0) {
          draft.ranks.splice(pos, 1);
        } else if (draft.ranks.length < 3) {
          draft.ranks.push(id);
        } else {
          draft.ranks[2] = id;
        }
        $("voteError").textContent = "";
        renderVoteSlide();
      });
    });
  }

  // SLIDE 5: Pergunta 4 (veto/preferência + match com o humor escolhido)
  function renderAvoidSlide() {
    const list = getActiveTrilogies();
    const firstPick = byId.get(draft.ranks[0]);
    if (firstPick && draft.vibe) {
      if (firstPick.vibeTag === draft.vibe) {
        $("vibeMatchNote").innerHTML = `Boa! Sua escolha nº 1 (<strong>${escapeHtml(firstPick.title)}</strong>) combina certinho com o clima <em>${escapeHtml(VIBE_LABELS[draft.vibe])}</em>. Se quiser, marque alguma para deixar para depois.`;
      } else {
        $("vibeMatchNote").innerHTML = `Plot twist! Você marcou clima <em>${escapeHtml(VIBE_LABELS[draft.vibe])}</em>, mas colocou <strong>${escapeHtml(firstPick.title)}</strong> em 1º lugar. Coração falou mais alto!`;
      }
    } else {
      $("vibeMatchNote").textContent =
        "Opcional! Útil para o grupo saber se todo mundo já viu demais alguma trilogia.";
    }

    const options = [
      { id: "nenhuma", label: "Nenhuma, topo qualquer uma!", sub: "Sem restrições hoje" },
      ...list.map((t) => ({
        id: t.id,
        label: t.title,
        sub: `${t.tier} • Já vi demais ou prefiro outro dia`,
      })),
    ];

    $("avoidAnswers").innerHTML = options
      .map(
        (opt) => `
          <button type="button" class="answer-btn ${draft.avoid === opt.id ? "is-selected" : ""}" data-avoid-id="${opt.id}">
            <span class="answer-label">${escapeHtml(opt.label)}</span>
            <span class="answer-sub">${escapeHtml(opt.sub)}</span>
          </button>
        `
      )
      .join("");

    document.querySelectorAll("[data-avoid-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        draft.avoid = draft.avoid === btn.dataset.avoidId ? "" : btn.dataset.avoidId;
        renderAvoidSlide();
      });
    });

    $("commentInput").value = draft.comment;
  }

  // PERSISTÊNCIA (Google Apps Script ou Modo Teste local)
  async function fetchVotes() {
    if (isLiveMode()) {
      const url = `${scriptUrl}?session=${encodeURIComponent(getSessionKey())}&t=${Date.now()}`;
      const res = await fetch(url);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Erro ao ler planilha");
      votesCache = Array.isArray(data.votes) ? data.votes : [];
      return votesCache;
    }
    try {
      votesCache = JSON.parse(localStorage.getItem(getLocalStorageKey()) || "[]");
    } catch {
      votesCache = [];
    }
    return votesCache;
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

    // Modo de teste local (atualiza se mesmo nome)
    const list = await fetchVotes();
    const norm = payload.name.trim().toLowerCase();
    const idx = list.findIndex((v) => v.name.trim().toLowerCase() === norm);
    const entry = { ...payload, timestamp: new Date().toISOString() };
    if (idx >= 0) list[idx] = entry;
    else list.push(entry);
    localStorage.setItem(getLocalStorageKey(), JSON.stringify(list));
    votesCache = list;
    return { ok: true, updated: idx >= 0 };
  }

  // SLIDE 6: Placar e gráficos
  async function loadAndRenderResults() {
    $("resultsSummaryText").textContent = "Atualizando votos...";
    try {
      await fetchVotes();
    } catch (err) {
      $("resultsSummaryText").textContent =
        "Não foi possível conectar na Planilha Google agora. Confira a URL nas configurações.";
      $("rankingPanel").innerHTML = `<div class="empty-state"><p>${escapeHtml(err.message)}</p></div>`;
      return;
    }

    const totalExpected = window.APP_CONFIG.TOTAL_VOTERS || 5;
    const list = getActiveTrilogies();
    const votes = votesCache;

    $("homeVoteCount").textContent = String(votes.length);
    $("resultsStatusKicker").textContent = isLiveMode()
      ? "Planilha Google conectada"
      : "Placar de teste local";

    if (votes.length === 0) {
      $("resultsSummaryText").textContent = `0 de ${totalExpected} votos ainda. Seja o primeiro a votar!`;
    } else if (votes.length < totalExpected) {
      $("resultsSummaryText").textContent = `${votes.length} de ${totalExpected} votos computados — faltam ${totalExpected - votes.length}.`;
    } else {
      $("resultsSummaryText").textContent = `Todos os ${votes.length} votos recebidos! Confira a trilogia vencedora:`;
    }

    // Calcula pontuação 3-2-1
    const scores = new Map(
      list.map((t) => [t.id, { t, pts: 0, first: 0, second: 0, third: 0, avoids: 0 }])
    );
    const vibeCount = {};
    const timeCount = {};

    for (const v of votes) {
      if (v.vibe) vibeCount[v.vibe] = (vibeCount[v.vibe] || 0) + 1;
      if (v.time) timeCount[v.time] = (timeCount[v.time] || 0) + 1;
      if (Array.isArray(v.ranks)) {
        v.ranks.forEach((tid, idx) => {
          const item = scores.get(tid);
          if (!item || idx > 2) return;
          item.pts += POINTS[idx];
          if (idx === 0) item.first += 1;
          if (idx === 1) item.second += 1;
          if (idx === 2) item.third += 1;
        });
      }
      if (v.avoid && scores.has(v.avoid)) {
        scores.get(v.avoid).avoids += 1;
      }
    }

    const ranking = [...scores.values()].sort(
      (a, b) => b.pts - a.pts || b.first - a.first || b.second - a.second
    );
    const maxPts = Math.max(1, ranking[0]?.pts || 0);
    const topPts = ranking[0]?.pts || 0;
    const isTie =
      topPts > 0 &&
      ranking.length > 1 &&
      ranking[1].pts === topPts &&
      ranking[1].first === ranking[0].first;

    $("rankingPanel").innerHTML = ranking
      .map((item, idx) => {
        const pct = topPts > 0 ? Math.round((item.pts / maxPts) * 100) : 0;
        const isWinner = topPts > 0 && idx === 0 && !isTie;
        const isTiedTop = isTie && item.pts === topPts && item.first === ranking[0].first;
        const badge = isWinner
          ? `<span class="winner-tag">Vencedora</span>`
          : isTiedTop
          ? `<span class="winner-tag">Empate no topo</span>`
          : "";
        return `
          <div class="result-row ${isWinner || isTiedTop ? "is-winner" : ""}">
            <div class="result-pos">${idx + 1}º</div>
            <img src="${escapeHtml(item.t.poster)}" alt="Pôster de ${escapeHtml(item.t.title)}" />
            <div class="result-info">
              <h3>${escapeHtml(item.t.title)} ${badge}</h3>
              <div class="bar-track">
                <div class="bar-fill" style="width:${pct}%"></div>
              </div>
              <div class="result-breakdown">
                1º: ${item.first} • 2º: ${item.second} • 3º: ${item.third}${
                  item.avoids > 0 ? ` • Preferem adiar: ${item.avoids}` : ""
                }
              </div>
            </div>
            <div class="result-points">
              <strong>${item.pts}</strong>
              <span>pt${item.pts === 1 ? "" : "s"}</span>
            </div>
          </div>
        `;
      })
      .join("");

    // Quem já votou
    $("voterChips").innerHTML = votes.length
      ? votes
          .map((v) => `<span class="voter-chip">✓ ${escapeHtml(v.name)}</span>`)
          .join("")
      : `<span class="insight-sub">Ninguém votou ainda.</span>`;

    $("remainingVotersText").textContent =
      votes.length < totalExpected
        ? `Aguardando mais ${totalExpected - votes.length} pessoa(s).`
        : "Votação completa!";

    // Clima e tempo mais votados
    const topVibe = Object.entries(vibeCount).sort((a, b) => b[1] - a[1])[0];
    const topTime = Object.entries(timeCount).sort((a, b) => b[1] - a[1])[0];
    $("topVibeText").textContent = topVibe
      ? `${VIBE_LABELS[topVibe[0]] || topVibe[0]} (${topVibe[1]})`
      : "Aguardando votos";
    $("topTimeText").textContent = topTime
      ? `Tempo: ${TIME_LABELS[topTime[0]] || topTime[0]}`
      : "Sem preferência de duração ainda.";

    // Recados e vetos
    const notes = votes
      .filter((v) => v.comment || (v.avoid && v.avoid !== "nenhuma"))
      .map((v) => {
        const parts = [];
        if (v.avoid && v.avoid !== "nenhuma" && byId.has(v.avoid)) {
          parts.push(`prefere adiar ${byId.get(v.avoid).title}`);
        }
        if (v.comment) parts.push(`“${v.comment}”`);
        return `<li><strong>${escapeHtml(v.name)}:</strong> ${escapeHtml(parts.join(" — "))}</li>`;
      });

    $("commentsCard").hidden = notes.length === 0;
    $("commentList").innerHTML = notes.join("");
  }

  // MODAL DE CONFIGURAÇÃO (trocar as 5 trilogias & URL do Apps Script)
  function buildShareUrl(ids, urlValue) {
    const u = new URL(window.location.href);
    u.searchParams.set("trilogias", ids.join(","));
    const cfgUrl = (window.APP_CONFIG.SCRIPT_URL || "").trim();
    if (urlValue && urlValue !== cfgUrl) {
      u.searchParams.set("api", urlValue);
    } else {
      u.searchParams.delete("api");
    }
    return u.toString();
  }

  function renderPickerGrid() {
    $("selectedCountPill").textContent = `${pickerSelection.length}/5`;
    $("trilogyPickerGrid").innerHTML = window.TRILOGIES.map((t) => {
      const picked = pickerSelection.includes(t.id);
      return `
        <button type="button" class="picker-item ${picked ? "is-picked" : ""}" data-pick-id="${t.id}">
          <img src="${escapeHtml(t.poster)}" alt="" />
          <div>
            <strong>${escapeHtml(t.title)}</strong>
            <span>${escapeHtml(t.tier)} • ${escapeHtml(t.genre)}</span>
          </div>
        </button>
      `;
    }).join("");

    $("shareUrlPreview").value = buildShareUrl(
      pickerSelection.length === 5 ? pickerSelection : activeIds,
      $("scriptUrlInput").value.trim()
    );

    document.querySelectorAll("[data-pick-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.pickId;
        const idx = pickerSelection.indexOf(id);
        if (idx >= 0) {
          pickerSelection.splice(idx, 1);
        } else if (pickerSelection.length < 5) {
          pickerSelection.push(id);
        } else {
          showToast("Desmarque uma antes para escolher exatamente 5.");
        }
        renderPickerGrid();
      });
    });
  }

  function openSettings() {
    pickerSelection = [...activeIds];
    $("scriptUrlInput").value = scriptUrl;
    $("settingsModal").hidden = false;
    renderPickerGrid();
  }

  function closeSettings() {
    $("settingsModal").hidden = true;
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast("Link copiado! Agora é só mandar no grupo.");
    } catch {
      showToast("Selecione e copie o link manualmente.");
    }
  }

  // EVENTOS
  function bindEvents() {
    $("btnHome").addEventListener("click", () => goToSlide(0));
    $("btnJumpResults").addEventListener("click", () => goToSlide(6));
    $("btnQuickPick").addEventListener("click", openSettings);
    $("btnOpenSettings").addEventListener("click", openSettings);
    $("btnOpenSettingsFromBanner").addEventListener("click", openSettings);
    $("btnCloseSettings").addEventListener("click", closeSettings);
    $("btnCancelSettings").addEventListener("click", closeSettings);

    document.querySelectorAll("[data-goto]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = Number(btn.dataset.goto);
        goToSlide(target);
      });
    });

    $("btnStart").addEventListener("click", () => {
      const name = $("voterNameInput").value.trim();
      if (!name) {
        $("nameError").textContent = "Digite seu nome antes de começar 😉";
        $("voterNameInput").focus();
        return;
      }
      $("nameError").textContent = "";
      draft.name = name;
      filmIndex = 0;
      goToSlide(1);
    });

    $("voterNameInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") $("btnStart").click();
    });

    $("btnPrevFilm").addEventListener("click", () => {
      if (filmIndex === 0) goToSlide(0);
      else {
        filmIndex -= 1;
        renderShowcase();
      }
    });

    $("btnNextFilm").addEventListener("click", () => {
      const list = getActiveTrilogies();
      if (filmIndex < list.length - 1) {
        filmIndex += 1;
        renderShowcase();
      } else {
        goToSlide(2);
      }
    });

    // Pergunta 1 (Vibe)
    document.querySelectorAll("#vibeAnswers .answer-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        draft.vibe = btn.dataset.vibe;
        document
          .querySelectorAll("#vibeAnswers .answer-btn")
          .forEach((b) => b.classList.toggle("is-selected", b === btn));
        if (autoAdvanceTimer) clearTimeout(autoAdvanceTimer);
        autoAdvanceTimer = setTimeout(() => goToSlide(3), 180);
      });
    });

    // Pergunta 2 (Tempo)
    document.querySelectorAll("#timeAnswers .answer-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        draft.time = btn.dataset.time;
        document
          .querySelectorAll("#timeAnswers .answer-btn")
          .forEach((b) => b.classList.toggle("is-selected", b === btn));
        if (autoAdvanceTimer) clearTimeout(autoAdvanceTimer);
        autoAdvanceTimer = setTimeout(() => goToSlide(4), 180);
      });
    });

    $("btnClearPodium").addEventListener("click", () => {
      draft.ranks = [];
      renderVoteSlide();
    });

    $("btnVoteNext").addEventListener("click", () => {
      if (!draft.ranks[0]) {
        $("voteError").textContent = "Escolha pelo menos a sua trilogia nº 1!";
        return;
      }
      $("voteError").textContent = "";
      goToSlide(5);
    });

    $("btnSubmitVote").addEventListener("click", async () => {
      if (!draft.name) {
        draft.name = $("voterNameInput").value.trim();
      }
      if (!draft.name) {
        showToast("Informe seu nome na tela inicial primeiro.");
        goToSlide(0);
        return;
      }
      if (!draft.ranks[0]) {
        showToast("Escolha pelo menos seu 1º lugar!");
        goToSlide(4);
        return;
      }

      draft.comment = $("commentInput").value.trim();
      const btn = $("btnSubmitVote");
      const label = $("submitBtnLabel");
      btn.disabled = true;
      label.textContent = "Enviando voto...";

      try {
        const res = await saveVote({
          name: draft.name,
          sessionKey: getSessionKey(),
          vibe: draft.vibe,
          time: draft.time,
          ranks: [...draft.ranks],
          avoid: draft.avoid,
          seenMap: { ...draft.seenMap },
          comment: draft.comment,
        });
        showToast(
          res.updated
            ? `Voto de ${draft.name} atualizado!`
            : `Voto de ${draft.name} registrado!`
        );
        goToSlide(6);
      } catch (err) {
        showToast("Erro ao salvar: " + err.message);
      } finally {
        btn.disabled = false;
        label.textContent = "Confirmar meu voto";
      }
    });

    $("btnRefreshResults").addEventListener("click", () => {
      loadAndRenderResults();
      showToast("Placar atualizado!");
    });

    $("btnShareLink").addEventListener("click", () => {
      copyText(buildShareUrl(activeIds, scriptUrl));
    });

    $("btnVoteAgain").addEventListener("click", () => {
      draft.name = "";
      draft.vibe = "";
      draft.time = "";
      draft.ranks = [];
      draft.avoid = "";
      draft.seenMap = {};
      draft.comment = "";
      $("voterNameInput").value = "";
      document
        .querySelectorAll(".answer-btn.is-selected")
        .forEach((b) => b.classList.remove("is-selected"));
      goToSlide(0);
    });

    $("btnResetDemo").addEventListener("click", () => {
      if (confirm("Apagar todos os votos de teste salvos neste navegador?")) {
        localStorage.removeItem(getLocalStorageKey());
        votesCache = [];
        loadAndRenderResults();
        showToast("Votos de teste apagados.");
      }
    });

    $("scriptUrlInput").addEventListener("input", () => {
      $("shareUrlPreview").value = buildShareUrl(
        pickerSelection.length === 5 ? pickerSelection : activeIds,
        $("scriptUrlInput").value.trim()
      );
    });

    $("btnCopyCustomUrl").addEventListener("click", () => {
      copyText($("shareUrlPreview").value);
    });

    $("btnSaveSettings").addEventListener("click", () => {
      if (pickerSelection.length !== 5) {
        showToast("Selecione exatamente 5 trilogias para continuar.");
        return;
      }
      activeIds = [...pickerSelection];
      const nextUrl = $("scriptUrlInput").value.trim();
      scriptUrl = nextUrl;
      if (nextUrl) localStorage.setItem("nt_script_url", nextUrl);
      else localStorage.removeItem("nt_script_url");

      // Reseta escolhas de pódio se alguma trilogia saiu
      draft.ranks = draft.ranks.filter((id) => activeIds.includes(id));
      filmIndex = 0;

      // Atualiza URL na barra sem recarregar
      window.history.replaceState({}, "", buildShareUrl(activeIds, scriptUrl));
      updateModeBadge();
      renderWelcome();
      closeSettings();
      showToast("Configurações aplicadas!");
      if (currentSlide === 1) renderShowcase();
      if (currentSlide === 4) renderVoteSlide();
      if (currentSlide === 6) loadAndRenderResults();
    });

    $("settingsModal").addEventListener("click", (e) => {
      if (e.target === $("settingsModal")) closeSettings();
    });
  }

  // Inicialização
  updateModeBadge();
  bindEvents();
  fetchVotes()
    .catch(() => {})
    .finally(() => {
      renderWelcome();
    });
})();
