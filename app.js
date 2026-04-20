(function () {
  "use strict";

  const Spy = (window.Spy = window.Spy || {});
  const store = Spy.store;

  const SETTINGS_KEY = "spy.settings";

  /* --------------------------------------------------------
     State
     -------------------------------------------------------- */

  const state = {
    playerCount: 6,
    spyCount: 1,
    names: [],
    timerSeconds: 480,
    activeCategoryIds: [],

    round: null,
    timer: null,

    editor: {
      mode: "list",
      editingCatId: null
    }
  };

  /* --------------------------------------------------------
     Persistent settings
     -------------------------------------------------------- */

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const s = JSON.parse(raw);
      if (typeof s.playerCount === "number") state.playerCount = clamp(s.playerCount, 3, 10);
      if (typeof s.spyCount === "number") state.spyCount = Math.max(1, s.spyCount);
      if (typeof s.timerSeconds === "number") state.timerSeconds = s.timerSeconds;
      if (Array.isArray(s.names)) state.names = s.names;
      if (Array.isArray(s.activeCategoryIds)) state.activeCategoryIds = s.activeCategoryIds;
    } catch (e) {
      /* ignore */
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({
          playerCount: state.playerCount,
          spyCount: state.spyCount,
          timerSeconds: state.timerSeconds,
          names: state.names,
          activeCategoryIds: state.activeCategoryIds
        })
      );
    } catch (e) {
      /* ignore */
    }
  }

  /* --------------------------------------------------------
     Utils
     -------------------------------------------------------- */

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function shuffle(array) {
    const a = array.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function byId(id) {
    return document.getElementById(id);
  }

  function showToast(message, variant) {
    const el = byId("toast");
    el.textContent = message;
    el.className = "toast" + (variant ? " " + variant : "");
    requestAnimationFrame(() => {
      el.classList.add("is-visible");
      clearTimeout(el._t);
      el._t = setTimeout(() => el.classList.remove("is-visible"), 2400);
    });
  }

  function fmtTime(totalSec) {
    const s = Math.max(0, Math.ceil(totalSec));
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return String(m).padStart(2, "0") + ":" + String(sec).padStart(2, "0");
  }

  /* --------------------------------------------------------
     Screens
     -------------------------------------------------------- */

  const SCREENS = ["screen-setup", "screen-names", "screen-cards", "screen-timer", "screen-reveal"];

  function showScreen(id) {
    for (const sid of SCREENS) {
      const el = byId(sid);
      if (!el) continue;
      if (sid === id) el.removeAttribute("hidden");
      else el.setAttribute("hidden", "");
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  /* --------------------------------------------------------
     Setup screen
     -------------------------------------------------------- */

  function renderStepper(which) {
    if (which === "players" || !which) {
      byId("playersValue").textContent = state.playerCount;
      document.querySelector('[data-action="players-minus"]').disabled = state.playerCount <= 3;
      document.querySelector('[data-action="players-plus"]').disabled = state.playerCount >= 10;
    }
    if (which === "spies" || !which) {
      const maxSpies = Math.max(1, state.playerCount - 2);
      if (state.spyCount > maxSpies) state.spyCount = maxSpies;
      if (state.spyCount < 1) state.spyCount = 1;
      byId("spiesValue").textContent = state.spyCount;
      document.querySelector('[data-action="spies-minus"]').disabled = state.spyCount <= 1;
      document.querySelector('[data-action="spies-plus"]').disabled = state.spyCount >= maxSpies;
      byId("spiesHint").textContent =
        "Max. " + maxSpies + " Spion" + (maxSpies === 1 ? "" : "e") + " bei " + state.playerCount + " Spielern.";
    }
  }

  function renderTimerSlider() {
    const slider = byId("timerSlider");
    if (!slider) return;
    let minutes = Math.round(state.timerSeconds / 60);
    if (!isFinite(minutes) || minutes < 1) minutes = 8;
    if (minutes > 10) minutes = 10;
    const newSeconds = minutes * 60;
    if (state.timerSeconds !== newSeconds) {
      state.timerSeconds = newSeconds;
      saveSettings();
    }
    slider.value = String(minutes);
    byId("timerValue").textContent = String(minutes);
    updateSliderFill(slider);
  }

  function updateSliderFill(slider) {
    const min = parseFloat(slider.min || "0");
    const max = parseFloat(slider.max || "100");
    const val = parseFloat(slider.value || "0");
    const pct = ((val - min) / (max - min)) * 100;
    slider.style.setProperty("--fill", pct + "%");
  }

  function renderCategoriesList() {
    const cats = store.getEffectiveCategories();
    const list = byId("categoriesList");
    if (!state.activeCategoryIds.length) {
      state.activeCategoryIds = cats.map((c) => c.id);
    }
    const validIds = new Set(cats.map((c) => c.id));
    const filtered = state.activeCategoryIds.filter((id) => validIds.has(id));
    if (!filtered.length && cats.length) {
      state.activeCategoryIds = cats.map((c) => c.id);
      saveSettings();
    } else {
      state.activeCategoryIds = filtered;
    }

    list.innerHTML = "";
    for (const cat of cats) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "cat-chip";
      chip.dataset.catId = cat.id;
      const isOn = state.activeCategoryIds.includes(cat.id);
      if (isOn) chip.classList.add("is-checked");
      chip.setAttribute("role", "checkbox");
      chip.setAttribute("aria-checked", isOn ? "true" : "false");
      chip.innerHTML =
        '<span class="dot" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24"><path d="M5 12l4 4 10-10" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        "</span>" +
        '<span class="label"></span>';
      chip.querySelector(".label").textContent = cat.name;
      chip.title = cat.items.length + " Begriffe" + (cat.builtin ? "" : " · Eigene");
      chip.addEventListener("click", () => toggleCategory(cat.id));
      list.appendChild(chip);
    }
    updateStartButton();
  }

  function toggleCategory(catId) {
    const idx = state.activeCategoryIds.indexOf(catId);
    if (idx >= 0) state.activeCategoryIds.splice(idx, 1);
    else state.activeCategoryIds.push(catId);
    saveSettings();
    renderCategoriesList();
  }

  function setAllCategories(on) {
    const cats = store.getEffectiveCategories();
    state.activeCategoryIds = on ? cats.map((c) => c.id) : [];
    saveSettings();
    renderCategoriesList();
  }

  function getActivePool() {
    const cats = store.getEffectiveCategories();
    const map = new Map();
    for (const cat of cats) {
      if (!state.activeCategoryIds.includes(cat.id)) continue;
      for (const item of cat.items) {
        if (!map.has(item.toLowerCase())) map.set(item.toLowerCase(), { term: item, category: cat.name });
      }
    }
    return Array.from(map.values());
  }

  function updateStartButton() {
    const pool = getActivePool();
    const btn = byId("startBtn");
    if (!pool.length) {
      btn.disabled = true;
      btn.firstChild.textContent = "Mindestens 1 Kategorie wählen ";
    } else {
      btn.disabled = false;
      btn.firstChild.textContent = "Spielernamen eingeben ";
    }
  }

  function getPlayerName(index) {
    if (state.names[index] && state.names[index].trim()) {
      return state.names[index].trim();
    }
    return "Spieler " + (index + 1);
  }

  /* --------------------------------------------------------
     Names screen (intermediate step)
     -------------------------------------------------------- */

  function enterNamesScreen() {
    renderNamesInputs();
    showScreen("screen-names");
    setTimeout(() => {
      const first = document.querySelector("#namesList .name-input");
      if (first) first.focus();
    }, 80);
  }

  function renderNamesInputs() {
    const wrap = byId("namesList");
    wrap.innerHTML = "";
    for (let i = 0; i < state.playerCount; i++) {
      const row = document.createElement("label");
      row.className = "name-row";

      const badge = document.createElement("span");
      badge.className = "name-badge";
      badge.textContent = "Spieler " + (i + 1);

      const input = document.createElement("input");
      input.type = "text";
      input.className = "input name-input";
      input.placeholder = "Spieler " + (i + 1);
      input.autocomplete = "off";
      input.setAttribute("autocapitalize", "words");
      input.setAttribute("enterkeyhint", i === state.playerCount - 1 ? "done" : "next");
      input.dataset.index = String(i);
      input.value = state.names[i] || "";

      input.addEventListener("input", onNameFieldInput);
      input.addEventListener("keydown", onNameFieldKey);

      row.appendChild(badge);
      row.appendChild(input);
      wrap.appendChild(row);
    }
    updateNamesStartButton();
  }

  function onNameFieldInput(e) {
    const idx = parseInt(e.target.dataset.index, 10);
    const val = e.target.value;
    while (state.names.length <= idx) state.names.push("");
    state.names[idx] = val;
    saveSettings();
    updateNamesStartButton();
  }

  function updateNamesStartButton() {
    const btn = byId("namesStartBtn");
    if (!btn) return;
    const inputs = document.querySelectorAll("#namesList .name-input");
    let allFilled = inputs.length === state.playerCount && inputs.length > 0;
    inputs.forEach((inp) => {
      if (!inp.value.trim()) allFilled = false;
    });
    btn.disabled = !allFilled;
  }

  function onNameFieldKey(e) {
    if (e.key === "Enter") {
      e.preventDefault();
      const idx = parseInt(e.target.dataset.index, 10);
      const next = document.querySelector('#namesList .name-input[data-index="' + (idx + 1) + '"]');
      if (next) {
        next.focus();
      } else {
        e.target.blur();
      }
    }
  }

  function commitNames() {
    const inputs = document.querySelectorAll("#namesList .name-input");
    const list = state.names.slice();
    inputs.forEach((inp) => {
      const idx = parseInt(inp.dataset.index, 10);
      list[idx] = inp.value.trim();
    });
    while (list.length > 0 && !list[list.length - 1]) list.pop();
    state.names = list;
    saveSettings();
  }

  /* --------------------------------------------------------
     Round flow
     -------------------------------------------------------- */

  function startRound() {
    const pool = getActivePool();
    if (!pool.length) {
      showToast("Wähle mindestens eine Kategorie", "error");
      return;
    }

    const picked = pickRandom(pool);
    const indices = Array.from({ length: state.playerCount }, (_, i) => i);
    const spyIndices = shuffle(indices).slice(0, state.spyCount);

    state.round = {
      term: picked.term,
      category: picked.category,
      spyIndices: new Set(spyIndices),
      passOrder: shuffle(indices),
      passIndex: 0,
      allSeen: false
    };

    saveSettings();
    enterCardsScreen();
  }

  function enterCardsScreen() {
    const card = byId("gameCard");
    card.setAttribute("data-state", "back");
    card.classList.remove("is-done");
    renderCardBack();
    showScreen("screen-cards");
  }

  function renderCardBack() {
    const r = state.round;
    const total = r.passOrder.length;
    if (r.passIndex >= total) {
      byId("cardBackEyebrow").textContent = "Alle Karten ausgeteilt";
      byId("cardPlayerName").textContent = "Fertig!";
      byId("cardBackHint").textContent = "Tippen, um zum Timer zu gehen";
      byId("cardsProgress").textContent = total + " / " + total;
      byId("gameCard").classList.add("is-done");
      return;
    }
    const playerIdx = r.passOrder[r.passIndex];
    byId("cardBackEyebrow").textContent = "Gib das Gerät an";
    byId("cardPlayerName").textContent = getPlayerName(playerIdx);
    byId("cardBackHint").textContent = "Tippen zum Aufdecken";
    byId("cardsProgress").textContent = r.passIndex + 1 + " / " + total;
    byId("gameCard").classList.remove("is-done");
  }

  function renderCardFront() {
    const r = state.round;
    const playerIdx = r.passOrder[r.passIndex];
    const isSpy = r.spyIndices.has(playerIdx);
    const front = byId("gameCard").querySelector(".game-card-front");

    if (isSpy) {
      front.setAttribute("data-role", "spy");
      byId("cardEyebrow").textContent = "Du bist …";
      byId("cardTerm").textContent = "SPION";
      byId("cardSub").textContent =
        "Tu so, als wüsstest du den Ort — oder rate ihn am Ende.";
    } else {
      front.setAttribute("data-role", "civilian");
      byId("cardEyebrow").textContent = "Der geheime Ort";
      byId("cardTerm").textContent = r.term;
      byId("cardSub").textContent = "Finde den Spion durch clevere Fragen.";
    }
  }

  function onCardTap() {
    const r = state.round;
    if (!r) return;
    const card = byId("gameCard");
    if (r.allSeen) {
      enterTimerPreStart();
      return;
    }
    const face = card.getAttribute("data-state");
    if (face === "back") {
      renderCardFront();
      card.setAttribute("data-state", "front");
      return;
    }
    r.passIndex += 1;
    if (r.passIndex >= r.passOrder.length) {
      r.allSeen = true;
    }
    renderCardBack();
    card.setAttribute("data-state", "back");
  }

  function enterTimerPreStart() {
    stopAlarm();
    state.timer = null;
    const screen = byId("screen-timer");
    screen.setAttribute("data-state", "pre-start");
    const wrap = byId("timerDisplay");
    wrap.classList.remove("is-warning", "is-danger", "is-paused", "is-expired");
    byId("timerText").textContent = fmtTime(state.timerSeconds);
    byId("timerLabel").textContent = "Rundenzeit";
    byId("timerTitle").textContent = "Bereit?";
    byId("timerSub").textContent =
      "Alle Karten gesehen — Timer starten, wenn ihr loslegt.";
    byId("timerRing").style.strokeDashoffset = "0";
    const revealBtn = byId("revealBtn");
    revealBtn.classList.remove("is-pulsing");
    revealBtn.textContent = "Auflösung";
    byId("timerPauseBtn").disabled = false;
    byId("timerResetBtn").hidden = true;
    setPauseButtonLabel(true);
    showScreen("screen-timer");
  }

  /* --------------------------------------------------------
     Timer
     -------------------------------------------------------- */

  const RING_CIRC = 2 * Math.PI * 88; /* ≈ 553 */

  function startTimer() {
    getAudioCtx();
    stopAlarm();
    state.timer = {
      duration: state.timerSeconds,
      remaining: state.timerSeconds,
      running: true,
      lastTick: performance.now(),
      warnedSound: false,
      expired: false
    };
    byId("screen-timer").setAttribute("data-state", "running");
    byId("timerTitle").textContent = "Fragerunde läuft";
    byId("timerSub").textContent =
      "Stellt euch gegenseitig Fragen. Findet den Spion.";
    byId("timerLabel").textContent = "verbleibend";
    setPauseButtonLabel(true);
    byId("timerPauseBtn").disabled = false;
    byId("timerResetBtn").hidden = true;
    byId("revealBtn").classList.remove("is-pulsing");
    byId("revealBtn").textContent = "Auflösung";
    byId("timerDisplay").classList.remove("is-expired");
    updateTimerDisplay();
    showScreen("screen-timer");
    tickTimer();
  }

  function setPauseButtonLabel(running) {
    const btn = byId("timerPauseBtn");
    if (running) {
      btn.innerHTML =
        '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg> Pause';
    } else {
      btn.innerHTML =
        '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14l11-7z" fill="currentColor"/></svg> Fortsetzen';
    }
  }

  function tickTimer() {
    const t = state.timer;
    if (!t || t.expired) return;
    const now = performance.now();
    if (t.running) {
      const dt = (now - t.lastTick) / 1000;
      t.remaining = Math.max(0, t.remaining - dt);
    }
    t.lastTick = now;
    updateTimerDisplay();

    if (t.running && t.remaining <= 30 && !t.warnedSound) {
      t.warnedSound = true;
      playBeep(330, 0.35);
      tryVibrate([120]);
    }

    if (t.remaining <= 0) {
      expireTimer();
      return;
    }
    requestAnimationFrame(tickTimer);
  }

  function updateTimerDisplay() {
    const t = state.timer;
    if (!t) return;
    byId("timerText").textContent = fmtTime(t.remaining);
    const ring = byId("timerRing");
    const pct = Math.max(0, t.remaining / t.duration);
    ring.style.strokeDashoffset = (1 - pct) * RING_CIRC;

    const wrap = byId("timerDisplay");
    wrap.classList.toggle("is-paused", !t.running && !t.expired);
    wrap.classList.toggle("is-warning", t.running && t.remaining <= 60 && t.remaining > 20);
    wrap.classList.toggle("is-danger", t.running && t.remaining <= 20 && t.remaining > 0);
  }

  function toggleTimer() {
    const t = state.timer;
    if (!t || t.expired) return;
    if (t.running) {
      t.running = false;
      setPauseButtonLabel(false);
      byId("timerResetBtn").hidden = false;
    } else {
      t.running = true;
      t.lastTick = performance.now();
      setPauseButtonLabel(true);
      byId("timerResetBtn").hidden = true;
      requestAnimationFrame(tickTimer);
    }
    updateTimerDisplay();
  }

  function resetTimer() {
    stopAlarm();
    state.timer = null;
    enterTimerPreStart();
  }

  function expireTimer() {
    const t = state.timer;
    if (!t) return;
    t.running = false;
    t.expired = true;
    t.remaining = 0;

    playAlarm(2000);

    updateTimerDisplay();
    const wrap = byId("timerDisplay");
    wrap.classList.remove("is-warning", "is-danger", "is-paused");
    wrap.classList.add("is-expired");

    byId("timerPauseBtn").disabled = true;
    const revealBtn = byId("revealBtn");
    revealBtn.classList.add("is-pulsing");
    revealBtn.textContent = "Auflösung anzeigen";
  }

  function getAudioCtx() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!getAudioCtx._ctx) getAudioCtx._ctx = new Ctx();
      const ctx = getAudioCtx._ctx;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function playBeep(freq, dur, type) {
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = type || "sine";
      gain.gain.value = 0.001;
      osc.connect(gain).connect(ctx.destination);
      const now = ctx.currentTime;
      osc.start(now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.stop(now + dur + 0.05);
    } catch (e) {
      /* ignore */
    }
  }

  /* Alarm: weicher Glocken-Gong mit Oktav-Schimmer – warm, aber präsent */
  function playAlarm(durationMs) {
    stopAlarm();
    const ctx = getAudioCtx();
    if (!ctx) {
      tryVibrate([240, 180, 320, 180, 240]);
      return;
    }

    const now = ctx.currentTime;
    const total = Math.max(0.6, durationMs / 1000);

    /* Master-Bus mit Kompressor: mehr Lautheit ohne Clipping */
    const master = ctx.createGain();
    master.gain.value = 1.1;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 20;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.003;
    comp.release.value = 0.18;
    master.connect(comp).connect(ctx.destination);

    /* Drei absteigende Zweiklänge in A-Dur:
         1) A4 + C#5  – A-Dur (Grundton + große Terz)  → hell, offen
         2) E4 + G#4  – E-Dur (Dominante)              → klingende Spannung
         3) A3 + E4   – A-Quinte (tiefe Auflösung)     → satte Resolution    */
    const notes = [
      { root: 440.00, harmony: 554.37, at: 0.00, dur: 1.10, peak: 0.70 },
      { root: 329.63, harmony: 415.30, at: 0.50, dur: 1.30, peak: 0.80 },
      { root: 220.00, harmony: 329.63, at: 1.05, dur: 1.30, peak: 0.68 }
    ];

    const oscs = [];

    function spawnBellVoice(t0, freq, peak, durAvail) {
      /* Grundton (Sinus) – warmer Körper */
      const osc1 = ctx.createOscillator();
      const g1 = ctx.createGain();
      osc1.type = "sine";
      osc1.frequency.value = freq;
      osc1.connect(g1).connect(master);
      const t1 = t0 + durAvail;
      g1.gain.setValueAtTime(0.0001, t0);
      g1.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
      g1.gain.exponentialRampToValueAtTime(0.0001, t1);
      osc1.start(t0);
      osc1.stop(t1 + 0.05);
      oscs.push(osc1);

      /* Oktav-Oberton (Dreieck) – „Biss" und Durchsetzungskraft */
      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc2.type = "triangle";
      osc2.frequency.value = freq * 2;
      osc2.connect(g2).connect(master);
      const t2 = t0 + durAvail * 0.6;
      g2.gain.setValueAtTime(0.0001, t0);
      g2.gain.exponentialRampToValueAtTime(peak * 0.4, t0 + 0.005);
      g2.gain.exponentialRampToValueAtTime(0.0001, t2);
      osc2.start(t0);
      osc2.stop(t2 + 0.05);
      oscs.push(osc2);
    }

    notes.forEach(function (n) {
      if (n.at >= total) return;
      const t0 = now + n.at;
      const durAvail = Math.min(n.dur, total - n.at);
      spawnBellVoice(t0, n.root,    n.peak,        durAvail);
      spawnBellVoice(t0, n.harmony, n.peak * 0.75, durAvail);
    });

    playAlarm._oscs = oscs;
    playAlarm._stopAt = setTimeout(stopAlarm, total * 1000 + 120);

    tryVibrate([280, 220, 340, 220, 280]);
  }

  function stopAlarm() {
    if (playAlarm._oscs && playAlarm._oscs.length) {
      playAlarm._oscs.forEach(function (osc) {
        try { osc.stop(); } catch (e) { /* ignore */ }
      });
      playAlarm._oscs = [];
    }
    if (playAlarm._stopAt) {
      clearTimeout(playAlarm._stopAt);
      playAlarm._stopAt = null;
    }
    try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) { /* ignore */ }
  }

  function tryVibrate(pattern) {
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch (e) {
      /* ignore */
    }
  }

  /* --------------------------------------------------------
     Reveal
     -------------------------------------------------------- */

  function showReveal() {
    const r = state.round;
    const spyNames = Array.from(r.spyIndices).map((i) => getPlayerName(i));
    byId("revealTitle").textContent =
      r.spyIndices.size === 1 ? "Der Spion war …" : "Die Spione waren …";
    const wrap = byId("revealSpies");
    wrap.innerHTML = "";
    spyNames.forEach((name, idx) => {
      const chip = document.createElement("div");
      chip.className = "spy-chip";
      chip.textContent = name;
      chip.style.animationDelay = idx * 0.08 + "s";
      wrap.appendChild(chip);
    });
    byId("revealTerm").textContent = r.term;
    byId("revealCategory").textContent = r.category;
    showScreen("screen-reveal");
  }

  /* --------------------------------------------------------
     Modals
     -------------------------------------------------------- */

  let lastFocused = null;

  function openModal(id) {
    lastFocused = document.activeElement;
    byId(id).removeAttribute("hidden");
    byId(id).setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeAllModals() {
    for (const id of ["browserModal", "editorModal", "helpModal"]) {
      byId(id).setAttribute("hidden", "");
      byId(id).setAttribute("aria-hidden", "true");
    }
    document.body.style.overflow = "";
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  function openBrowser() {
    renderBrowser("");
    byId("browserSearch").value = "";
    openModal("browserModal");
    setTimeout(() => byId("browserSearch").focus(), 60);
  }

  function renderBrowser(query) {
    const cats = store.getEffectiveCategories();
    const q = (query || "").trim().toLowerCase();
    const wrap = byId("browserContent");
    wrap.innerHTML = "";

    let anyShown = false;

    for (const cat of cats) {
      const filtered = q
        ? cat.items.filter((t) => t.toLowerCase().includes(q))
        : cat.items;
      if (!filtered.length) continue;
      anyShown = true;

      const group = document.createElement("section");
      group.className = "browser-group";

      const title = document.createElement("div");
      title.className = "browser-group-title";
      const left = document.createElement("span");
      left.textContent = cat.name;
      const right = document.createElement("span");
      right.className = "browser-count";
      right.textContent = filtered.length + (q ? " Treffer" : " Begriffe");
      title.append(left, right);

      const chips = document.createElement("div");
      chips.className = "browser-chips";
      for (const term of filtered) {
        const c = document.createElement("span");
        c.className = "browser-chip";
        if (q) c.classList.add("hl");
        c.textContent = term;
        chips.appendChild(c);
      }

      group.append(title, chips);
      wrap.appendChild(group);
    }

    if (!anyShown) {
      const empty = document.createElement("div");
      empty.className = "browser-empty";
      empty.textContent = q ? "Keine Treffer für „" + query + "“." : "Keine Begriffe.";
      wrap.appendChild(empty);
    }
  }

  /* --------------------------------------------------------
     Editor UI
     -------------------------------------------------------- */

  function openEditor() {
    state.editor.mode = "list";
    state.editor.editingCatId = null;
    renderEditor();
    openModal("editorModal");
  }

  function renderEditor() {
    const listView = byId("editorList");
    const formView = byId("editorForm");
    if (state.editor.mode === "list") {
      listView.hidden = false;
      formView.hidden = true;
      renderEditorList();
    } else {
      listView.hidden = true;
      formView.hidden = false;
      renderEditorForm();
    }
  }

  function renderEditorList() {
    const cats = store.getEffectiveCategories();
    const wrap = byId("editorCategories");
    wrap.innerHTML = "";
    for (const cat of cats) {
      const row = document.createElement("div");
      row.className = "editor-cat";
      const body = document.createElement("div");
      body.className = "editor-cat-body";
      const name = document.createElement("div");
      name.className = "editor-cat-name";
      const nameText = document.createElement("span");
      nameText.textContent = cat.name;
      name.appendChild(nameText);
      const badge = document.createElement("span");
      badge.className = "badge" + (cat.builtin ? "" : " custom");
      badge.textContent = cat.builtin ? "Standard" : "Eigene";
      name.appendChild(badge);
      const meta = document.createElement("div");
      meta.className = "editor-cat-meta";
      meta.textContent = cat.items.length + " Begriffe";
      body.append(name, meta);

      const actions = document.createElement("div");
      actions.className = "editor-cat-actions";
      const edit = document.createElement("button");
      edit.className = "mini-btn";
      edit.textContent = "Bearbeiten";
      edit.addEventListener("click", () => openEditForm(cat.id));
      actions.appendChild(edit);
      if (!cat.builtin) {
        const del = document.createElement("button");
        del.className = "mini-btn danger";
        del.textContent = "Löschen";
        del.addEventListener("click", () => {
          if (confirm('Kategorie "' + cat.name + '" wirklich löschen?')) {
            store.deleteCategory(cat.id);
            renderCategoriesList();
            renderEditorList();
            showToast("Kategorie gelöscht", "success");
          }
        });
        actions.appendChild(del);
      }
      row.append(body, actions);
      wrap.appendChild(row);
    }
  }

  function openEditForm(catId) {
    state.editor.mode = "form";
    state.editor.editingCatId = catId || null;
    renderEditor();
  }

  function openNewForm() {
    openEditForm(null);
  }

  function renderEditorForm() {
    const isEdit = !!state.editor.editingCatId;
    byId("editorFormTitle").textContent = isEdit ? "Kategorie bearbeiten" : "Neue Kategorie";
    byId("saveCategoryBtn").firstChild.textContent = isEdit ? "Änderungen speichern" : "Kategorie hinzufügen";

    const nameInput = byId("catNameInput");
    const itemsInput = byId("catItemsInput");

    if (isEdit) {
      const cats = store.getEffectiveCategories();
      const cat = cats.find((c) => c.id === state.editor.editingCatId);
      if (cat) {
        nameInput.value = cat.name;
        nameInput.disabled = !!cat.builtin;
        itemsInput.value = cat.items.join(", ");
      }
    } else {
      nameInput.value = "";
      nameInput.disabled = false;
      itemsInput.value = "";
    }
    updateParsePreview();
    setTimeout(() => (isEdit ? itemsInput.focus() : nameInput.focus()), 60);
  }

  function updateParsePreview() {
    const raw = byId("catItemsInput").value;
    const items = store.parseItems(raw);
    const summary = byId("parseSummary");
    summary.textContent = items.length + " Begriff" + (items.length === 1 ? "" : "e") + " erkannt";
    summary.classList.toggle("has-items", items.length > 0);
    const preview = byId("parsePreview");
    preview.innerHTML = "";
    const limit = 80;
    items.slice(0, limit).forEach((t) => {
      const chip = document.createElement("span");
      chip.className = "preview-chip";
      chip.textContent = t;
      preview.appendChild(chip);
    });
    if (items.length > limit) {
      const more = document.createElement("span");
      more.className = "preview-chip";
      more.style.opacity = "0.6";
      more.textContent = "+" + (items.length - limit) + " weitere";
      preview.appendChild(more);
    }
  }

  function saveCategory() {
    const name = byId("catNameInput").value;
    const items = store.parseItems(byId("catItemsInput").value);
    try {
      if (state.editor.editingCatId) {
        store.updateCategory(state.editor.editingCatId, name, items);
        showToast("Gespeichert", "success");
      } else {
        if (!name.trim()) {
          showToast("Name darf nicht leer sein", "error");
          byId("catNameInput").focus();
          return;
        }
        if (!items.length) {
          showToast("Mindestens 1 Begriff angeben", "error");
          byId("catItemsInput").focus();
          return;
        }
        store.createCategory(name, items);
        showToast("Kategorie hinzugefügt (" + items.length + " Begriffe)", "success");
      }
      state.editor.mode = "list";
      state.editor.editingCatId = null;
      renderEditor();
      renderCategoriesList();
    } catch (e) {
      showToast(e.message, "error");
    }
  }

  /* --------------------------------------------------------
     Event wiring
     -------------------------------------------------------- */

  function onClick(e) {
    const target = e.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;
    switch (action) {
      case "players-plus":
        state.playerCount = clamp(state.playerCount + 1, 3, 10);
        saveSettings();
        renderStepper();
        break;
      case "players-minus":
        state.playerCount = clamp(state.playerCount - 1, 3, 10);
        saveSettings();
        renderStepper();
        break;
      case "spies-plus":
        state.spyCount = clamp(state.spyCount + 1, 1, Math.max(1, state.playerCount - 2));
        saveSettings();
        renderStepper("spies");
        break;
      case "spies-minus":
        state.spyCount = clamp(state.spyCount - 1, 1, Math.max(1, state.playerCount - 2));
        saveSettings();
        renderStepper("spies");
        break;
      case "cats-all":
        setAllCategories(true);
        break;
      case "cats-none":
        setAllCategories(false);
        break;
      case "open-browser":
        openBrowser();
        break;
      case "open-editor":
        openEditor();
        break;
      case "open-help":
        openModal("helpModal");
        break;
      case "close-modal":
        closeAllModals();
        break;
      case "start":
        enterNamesScreen();
        break;
      case "names-back":
        showScreen("screen-setup");
        break;
      case "names-start":
        commitNames();
        startRound();
        break;
      case "timer-start":
        startTimer();
        break;
      case "timer-pause":
        toggleTimer();
        break;
      case "timer-reset":
        resetTimer();
        break;
      case "timer-reveal":
        if (state.timer && state.timer.expired) {
          stopAlarm();
          state.timer = null;
          showReveal();
        } else if (confirm("Runde jetzt beenden und Spion(e) auflösen?")) {
          stopAlarm();
          state.timer = null;
          showReveal();
        }
        break;
      case "next-round":
        stopAlarm();
        startRound();
        break;
      case "back-to-setup":
        stopAlarm();
        state.round = null;
        state.timer = null;
        showScreen("screen-setup");
        break;
      case "new-category":
        openNewForm();
        break;
      case "editor-back":
        state.editor.mode = "list";
        renderEditor();
        break;
      case "save-category":
        saveCategory();
        break;
      case "export-data":
        try {
          store.exportData();
          showToast("JSON exportiert", "success");
        } catch (e) {
          showToast("Export fehlgeschlagen", "error");
        }
        break;
      case "import-data":
        byId("importFile").click();
        break;
      default:
        break;
    }
  }

  function onTimerSliderInput(e) {
    const slider = e.target;
    const minutes = parseInt(slider.value, 10) || 8;
    state.timerSeconds = minutes * 60;
    byId("timerValue").textContent = String(minutes);
    updateSliderFill(slider);
  }

  function onTimerSliderChange() {
    saveSettings();
  }

  function onCardClick() {
    onCardTap();
  }

  function onCardKey(e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onCardTap();
    }
  }

  function onImportChange(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    store
      .importData(file)
      .then(() => {
        showToast("Daten importiert", "success");
        renderCategoriesList();
        renderEditor();
      })
      .catch((err) => showToast("Import-Fehler: " + err.message, "error"))
      .finally(() => {
        e.target.value = "";
      });
  }

  function onSearchInput(e) {
    renderBrowser(e.target.value);
  }

  function onKeyDown(e) {
    if (e.key === "Escape") {
      closeAllModals();
    }
  }

  function onParseInput() {
    updateParsePreview();
  }

  function wireEvents() {
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKeyDown);

    const slider = byId("timerSlider");
    if (slider) {
      slider.addEventListener("input", onTimerSliderInput);
      slider.addEventListener("change", onTimerSliderChange);
    }

    const card = byId("gameCard");
    card.addEventListener("click", onCardClick);
    card.addEventListener("keydown", onCardKey);

    byId("browserSearch").addEventListener("input", onSearchInput);

    byId("catItemsInput").addEventListener("input", onParseInput);
    byId("importFile").addEventListener("change", onImportChange);
  }

  /* --------------------------------------------------------
     Bootstrap
     -------------------------------------------------------- */

  function init() {
    loadSettings();
    renderStepper();
    renderTimerSlider();
    renderCategoriesList();
    wireEvents();
    showScreen("screen-setup");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
