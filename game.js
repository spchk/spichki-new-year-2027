/* Спички · Новогодняя игра 2027
   Механика вдохновлена советской «Электроникой ИМ-02».
   Код-референс: pawel-winiecki/nu-pogodi-html5-game (MIT).
*/
(() => {
  'use strict';

  const VERSION = 1;
  const STORAGE_KEY = 'spichki-budget-2027-v1';
  const SLOT_COUNT = 4;
  const VIEW_W = 800;
  const VIEW_H = 520;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const MODES = {
    easy: {
      label: 'Декабрь',
      gapStart: 1250,
      gapMin: 600,
      travelStart: 2150,
      travelMin: 1250,
      maxActive: 3,
      minGap: 300,
    },
    hard: {
      label: '31 декабря',
      gapStart: 820,
      gapMin: 430,
      travelStart: 1580,
      travelMin: 820,
      maxActive: 4,
      minGap: 190,
    },
  };

  // 0 = лево-верх, 1 = право-верх, 2 = лево-низ, 3 = право-низ
  const SLOT_POINT = [
    { x: 120, y: 150 },
    { x: 680, y: 150 },
    { x: 120, y: 368 },
    { x: 680, y: 368 },
  ];

  const TRAIL_D = [
    'M400 116 C332 116 248 78 120 150',
    'M400 116 C468 116 552 78 680 150',
    'M400 116 C338 132 175 232 120 368',
    'M400 116 C462 132 625 232 680 368',
  ];

  const REWARDS = [
    [0, 'Мешки пролетели мимо. Дед Мороз делает вид, что так и задумано.'],
    [1, 'Начало положено! Дед Мороз пока разминается.'],
    [6, 'Неплохой улов. На мандарины точно хватит.'],
    [14, 'Ловко! Дед Мороз одобрительно кивает в бороду.'],
    [26, 'Вот это реакция! Снегурочка аплодирует.'],
    [42, 'Легенда! Дед Мороз просится к вам в ученики.'],
  ];

  const MISSES_TEMPLATE = 'Промахи: {n} из 3';
  const SHARE_TEXT = 'Мой улов в игре «Поймай бюджет»: {score}, темп «{mode}». Сможете больше?';
  const SHARE_TITLE = 'Поймай бюджет: новогодняя игра';
  const SHARE_COPIED = 'Скопировано. Отправляйте!';
  const SHARE_PROMPT = 'Скопируйте и отправьте:';
  const SHARE_LABEL = 'Поделиться';
  const OVER_TITLE_RECORD = 'Новый рекорд!';
  const OVER_TITLE_GENERIC = 'Бюджет в сугробе';
  const OVER_SCORE_LABEL = 'Ваш улов';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const lcd = $('#lcd');
  const stage = $('#stage');
  const bagLayer = $('#bagLayer');
  const floaters = $('#floaters');
  const scoreEl = $('#score');
  const bestEl = $('#best');
  const missPips = $$('#missPips svg');
  const missesText = $('#missesText');
  const pauseButton = $('#pauseButton');
  const soundToggle = $('#soundToggle');
  const live = $('#live');
  const keyButtons = $$('.key');
  const screenIntro = $('#screenIntro');
  const screenPause = $('#screenPause');
  const screenOver = $('#screenOver');
  const finalScoreEl = $('#finalScore');
  const finalRewardEl = $('#finalReward');
  const overTitle = $('#overTitle');
  const trailGroup = $('#trailGroup');

  const trails = [];
  const trailLengths = [];

  const state = {
    phase: 'intro',
    mode: 'easy',
    score: 0,
    misses: 0,
    position: 0,
    bags: [],
    nextSpawnAt: 0,
    lastLandingAt: 0,
    lastSlot: -1,
    deck: [],
    spawnedBags: 0,
    pausedAt: 0,
    rafId: 0,
    autoSpawn: true,
    sound: true,
    best: { easy: 0, hard: 0 },
    recordBefore: 0,
  };

  /* ───────── Storage & sound preference ───────── */

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data && typeof data === 'object') {
        const easy = Number(data.best?.easy);
        const hard = Number(data.best?.hard);
        if (Number.isFinite(easy) && easy >= 0) state.best.easy = Math.floor(easy);
        if (Number.isFinite(hard) && hard >= 0) state.best.hard = Math.floor(hard);
        if (typeof data.sound === 'boolean') state.sound = data.sound;
      }
    } catch (err) {
      // localStorage can be unavailable in private mode — the game still works.
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ best: state.best, sound: state.sound }));
    } catch (err) {
      // ignore
    }
  }

  /* ───────── Trail setup ───────── */

  function buildTrails() {
    const ns = 'http://www.w3.org/2000/svg';
    for (let i = 0; i < SLOT_COUNT; i += 1) {
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', TRAIL_D[i]);
      path.setAttribute('id', `trail-${i}`);
      path.setAttribute('aria-hidden', 'true');
      trailGroup.appendChild(path);
      trails.push(path);
      trailLengths.push(path.getTotalLength());
    }
  }

  function pointOnTrail(slot, t) {
    return trails[slot].getPointAtLength(Math.max(0, Math.min(1, t)) * trailLengths[slot]);
  }

  /* ───────── HUD ───────── */

  function rewardFor(score) {
    let out = REWARDS[0][1];
    for (const [threshold, text] of REWARDS) {
      if (score >= threshold) out = text;
    }
    return out;
  }

  function renderHud() {
    scoreEl.textContent = String(state.score);
    bestEl.textContent = String(state.best[state.mode] || 0);
    missPips.forEach((pip, index) => {
      pip.classList.toggle('is-lost', index < state.misses);
    });
    missesText.textContent = MISSES_TEMPLATE.replace('{n}', String(state.misses));
  }

  function renderBestLabels() {
    $$('[data-best]').forEach((el) => {
      const mode = el.getAttribute('data-best');
      el.textContent = String(state.best[mode] || 0);
    });
  }

  function renderSound() {
    soundToggle.setAttribute('aria-pressed', String(state.sound));
    soundToggle.setAttribute('aria-label', state.sound ? 'Выключить звук' : 'Включить звук');
    const use = soundToggle.querySelector('use');
    if (use) use.setAttribute('href', state.sound ? '#i-volume-on' : '#i-volume-off');
  }

  /* ───────── Sound: a tiny LCD beeper, no audio files ───────── */

  let audioCtx = null;

  function audio() {
    if (!state.sound) return null;
    try {
      if (!audioCtx) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return null;
        audioCtx = new Ctor();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (err) {
      return null;
    }
  }

  function tone(freq, at, duration, type = 'square', gain = 0.035) {
    const ctx = audio();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + at;
      amp.gain.setValueAtTime(0.0001, t0);
      amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(amp).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.03);
    } catch (err) {
      // sound is decoration; never break the game
    }
  }

  function soundStart() {
    tone(392, 0, 0.08);
    tone(523, 0.08, 0.08);
    tone(659, 0.16, 0.14);
  }
  function soundCatch() {
    tone(880, 0, 0.065, 'square', 0.028);
    tone(1320, 0.055, 0.085, 'square', 0.024);
  }
  function soundMiss() {
    tone(150, 0, 0.17, 'sawtooth', 0.04);
    tone(96, 0.12, 0.19, 'sawtooth', 0.028);
  }
  function soundOver() {
    tone(392, 0, 0.12);
    tone(311, 0.12, 0.13);
    tone(262, 0.25, 0.28, 'triangle', 0.04);
  }
  function soundClick() {
    tone(620, 0, 0.025, 'square', 0.012);
  }

  /* ───────── Bags ───────── */

  function makeBagNode() {
    const el = document.createElement('div');
    el.className = 'bag';
    el.innerHTML = '<svg viewBox="0 0 100 110" aria-hidden="true"><use href="#i-bag"></use></svg>';
    return el;
  }

  function positionBag(bag, now) {
    const t = Math.max(0, Math.min(1, (now - bag.start) / bag.travel));
    const p = pointOnTrail(bag.slot, t);
    bag.el.style.left = `${(p.x / VIEW_W) * 100}%`;
    bag.el.style.top = `${(p.y / VIEW_H) * 100}%`;
    if (!reducedMotion.matches) {
      bag.el.style.transform = `translate(-50%, -50%) rotate(${Math.sin(t * 8 + bag.slot) * 4.5}deg)`;
    }
    return t;
  }

  function addBag(slot, travelMs) {
    if (state.phase !== 'playing') return null;
    const now = performance.now();
    const travel = Math.max(120, travelMs || difficulty().travel);
    const el = makeBagNode();
    bagLayer.appendChild(el);
    const bag = { slot, el, start: now, travel };
    state.bags.push(bag);
    positionBag(bag, now);
    return bag;
  }

  function removeBag(bag) {
    const index = state.bags.indexOf(bag);
    if (index !== -1) state.bags.splice(index, 1);
    bag.el.remove();
  }

  function clearBags() {
    state.bags.forEach((bag) => bag.el.remove());
    state.bags = [];
  }

  function floater(text, slot, isMiss) {
    const p = SLOT_POINT[slot];
    const node = document.createElement('span');
    node.className = `floater${isMiss ? ' floater--miss' : ''}`;
    node.textContent = text;
    node.style.left = `${(p.x / VIEW_W) * 100}%`;
    node.style.top = `${(p.y / VIEW_H) * 100}%`;
    floaters.appendChild(node);
    window.setTimeout(() => node.remove(), 820);
  }

  function shakeStage() {
    if (reducedMotion.matches) return;
    stage.classList.remove('is-shaking');
    // force a reflow so repeated quick misses restart the animation
    void stage.offsetWidth;
    stage.classList.add('is-shaking');
    window.setTimeout(() => stage.classList.remove('is-shaking'), 330);
  }

  /* ───────── Difficulty & round flow ───────── */

  function difficulty() {
    const cfg = MODES[state.mode];
    const k = Math.min(1, state.score / 28);
    return {
      travel: cfg.travelStart + (cfg.travelMin - cfg.travelStart) * k,
      gap: cfg.gapStart + (cfg.gapMin - cfg.gapStart) * k,
      maxActive: cfg.maxActive,
      minGap: cfg.minGap,
    };
  }

  function shuffledDeck() {
    const a = [0, 1, 2, 3];
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    if (a[0] === state.lastSlot) [a[0], a[1]] = [a[1], a[0]];
    return a;
  }

  function nextSlot() {
    if (!state.deck.length) state.deck = shuffledDeck();
    const slot = state.deck.pop();
    state.lastSlot = slot;
    return slot;
  }

  function spawnFromStar() {
    const cfg = MODES[state.mode];
    const d = difficulty();
    const now = performance.now();
    if (state.bags.length >= d.maxActive) return;
    // Do not let two bags land at almost the same moment.
    if (state.lastLandingAt && now + d.travel < state.lastLandingAt + cfg.minGap) {
      state.nextSpawnAt = Math.max(now + 30, state.lastLandingAt + cfg.minGap - d.travel);
      return;
    }
    const firstBagBoost = state.mode === 'easy' && state.spawnedBags === 0 ? 1.25 : 1;
    const travel = d.travel * firstBagBoost;
    addBag(nextSlot(), travel);
    state.spawnedBags += 1;
    state.lastLandingAt = now + travel;
    state.nextSpawnAt = now + d.gap;
  }

  function tick() {
    if (state.phase !== 'playing') return;
    const now = performance.now();

    if (state.autoSpawn && now >= state.nextSpawnAt) spawnFromStar();

    for (let i = state.bags.length - 1; i >= 0; i -= 1) {
      const bag = state.bags[i];
      if (!bag) continue;
      const t = positionBag(bag, now);
      if (t >= 1) resolveBag(bag);
      if (state.phase !== 'playing') return;
    }

    state.rafId = window.requestAnimationFrame(tick);
  }

  function resolveBag(bag) {
    const slot = bag.slot;
    removeBag(bag);
    if (slot === state.position) {
      state.score += 1;
      if (state.score > state.best[state.mode]) {
        state.best[state.mode] = state.score;
      }
      floater('+1', slot, false);
      soundCatch();
      renderHud();
      live.textContent = `Поймано. Счёт ${state.score}.`;
    } else {
      state.misses += 1;
      floater('−1', slot, true);
      soundMiss();
      shakeStage();
      renderHud();
      live.textContent = `Промах. ${state.misses} из 3.`;
      if (state.misses >= 3) endGame();
    }
  }

  function updateUiForPhase() {
    const isIntro = state.phase === 'intro';
    const isPlaying = state.phase === 'playing';
    const isPaused = state.phase === 'paused';
    const isOver = state.phase === 'over';

    screenIntro.hidden = !isIntro;
    screenPause.hidden = !isPaused;
    screenOver.hidden = !isOver;
    lcd.dataset.phase = state.phase;
    lcd.dataset.slot = String(state.position);

    keyButtons.forEach((button) => {
      button.disabled = !isPlaying;
      if ((isPlaying || isPaused) && button.dataset.slot === String(state.position)) {
        button.setAttribute('aria-current', 'true');
      } else {
        button.removeAttribute('aria-current');
      }
    });
    pauseButton.disabled = !(isPlaying || isPaused);
  }

  function startGame(mode) {
    if (!MODES[mode]) mode = state.mode;
    window.cancelAnimationFrame(state.rafId);

    state.mode = mode;
    state.phase = 'playing';
    state.score = 0;
    state.misses = 0;
    state.position = 0;
    state.deck = [];
    state.lastSlot = -1;
    state.spawnedBags = 0;
    state.lastLandingAt = 0;
    state.pausedAt = 0;
    state.recordBefore = state.best[mode] || 0;
    clearBags();
    floaters.replaceChildren();

    const now = performance.now();
    state.nextSpawnAt = now + 480;
    state.rafId = window.requestAnimationFrame(tick);

    renderHud();
    renderBestLabels();
    updateUiForPhase();
    soundStart();
    live.textContent = `Игра началась. Режим «${MODES[mode].label}».`;
    stage.focus?.({ preventScroll: true });
  }

  function pauseGame(silent = false) {
    if (state.phase !== 'playing') return;
    state.phase = 'paused';
    state.pausedAt = performance.now();
    window.cancelAnimationFrame(state.rafId);
    updateUiForPhase();
    if (!silent) {
      soundClick();
      window.setTimeout(() => {
        if (state.phase === 'paused') $('#resumeButton').focus({ preventScroll: true });
      }, 30);
    }
    (document.activeElement instanceof HTMLElement) && document.activeElement.blur?.();
  }

  function resumeGame() {
    if (state.phase !== 'paused') return;
    const now = performance.now();
    const delta = now - state.pausedAt;
    state.bags.forEach((bag) => { bag.start += delta; });
    state.nextSpawnAt += delta;
    state.lastLandingAt += delta;
    state.pausedAt = 0;
    state.phase = 'playing';
    updateUiForPhase();
    tone(620, 0, 0.03, 'square', 0.012);
    state.rafId = window.requestAnimationFrame(tick);
    live.textContent = 'Продолжаем.';
  }

  function endGame() {
    if (state.phase === 'over') return;
    state.phase = 'over';
    window.cancelAnimationFrame(state.rafId);
    clearBags();
    renderHud();

    const isRecord = state.score > state.recordBefore;
    overTitle.textContent = isRecord ? OVER_TITLE_RECORD : OVER_TITLE_GENERIC;
    finalScoreEl.textContent = String(state.score);
    finalRewardEl.textContent = rewardFor(state.score);
    renderBestLabels();
    renderHud();
    saveSettings();
    updateUiForPhase();
    soundOver();
    live.textContent = `Игра окончена. ${OVER_SCORE_LABEL}: ${state.score}.`;
    window.setTimeout(() => {
      if (state.phase === 'over') $('#againButton').focus({ preventScroll: true });
    }, 80);
  }

  function backToIntro() {
    window.cancelAnimationFrame(state.rafId);
    state.phase = 'intro';
    state.score = 0;
    state.misses = 0;
    state.position = 0;
    state.bags = [];
    state.deck = [];
    state.lastSlot = -1;
    state.lastLandingAt = 0;
    clearBags();
    floaters.replaceChildren();
    renderHud();
    renderBestLabels();
    updateUiForPhase();
    live.textContent = 'Выберите темп игры.';
    const introButton = $('.mode-button', screenIntro);
    if (introButton) introButton.focus({ preventScroll: true });
  }

  /* ───────── Moving Ded Moroz ───────── */

  function moveTo(slot) {
    if (state.phase !== 'playing') return;
    if (slot < 0 || slot >= SLOT_COUNT || slot === state.position) return;
    state.position = slot;
    lcd.dataset.slot = String(slot);
    keyButtons.forEach((button) => {
      if (button.dataset.slot === String(slot)) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
    soundClick();
  }

  function moveByArrow(code) {
    if (state.phase !== 'playing') return false;
    const row = Math.floor(state.position / 2);
    const col = state.position % 2;
    let next = state.position;

    if (code === 'ArrowLeft') next = row * 2 + 0;
    else if (code === 'ArrowRight') next = row * 2 + 1;
    else if (code === 'ArrowUp') next = (row === 1 ? 0 : row) * 2 + col;
    else if (code === 'ArrowDown') next = (row === 0 ? 1 : row) * 2 + col;
    else return false;

    moveTo(next);
    return true;
  }

  /* ───────── Sharing ───────── */

  let shareTimer = 0;

  async function shareResult() {
    const url = `${location.origin}${location.pathname}`;
    const text = SHARE_TEXT
      .replace('{score}', String(state.score))
      .replace('{mode}', MODES[state.mode].label);
    const shareButton = $('#shareButton');

    try {
      if (navigator.share) {
        await navigator.share({ title: SHARE_TITLE, text, url });
        return;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }

    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      shareButton.textContent = SHARE_COPIED;
      window.clearTimeout(shareTimer);
      shareTimer = window.setTimeout(() => {
        shareButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-share"></use></svg> ' + SHARE_LABEL;
      }, 2400);
    } catch (err) {
      window.prompt(SHARE_PROMPT, url);
    }
  }

  /* ───────── Event wiring ───────── */

  function bindEvents() {
    $$('.mode-button', screenIntro).forEach((button) => {
      button.addEventListener('click', () => startGame(button.dataset.mode));
    });

    keyButtons.forEach((button) => {
      const slot = Number(button.dataset.slot);
      button.addEventListener('pointerdown', (event) => {
        if (button.disabled) return;
        event.preventDefault();
        moveTo(slot);
      });
      button.addEventListener('click', (event) => {
        // Keyboard / screen-reader activation; pointer input is handled on pointerdown.
        if (event.detail === 0) moveTo(slot);
      });
    });

    pauseButton.addEventListener('click', () => pauseGame());
    $('#resumeButton').addEventListener('click', resumeGame);
    $('#restartButton').addEventListener('click', () => startGame(state.mode));
    $('#againButton').addEventListener('click', () => startGame(state.mode));
    $('#changeModeButton').addEventListener('click', backToIntro);
    $('#shareButton').addEventListener('click', shareResult);

    soundToggle.addEventListener('click', () => {
      state.sound = !state.sound;
      renderSound();
      saveSettings();
      if (state.sound) soundClick();
    });

    document.addEventListener('keydown', (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const code = event.code;

      if (state.phase === 'playing') {
        const keyMap = { KeyQ: 0, KeyP: 1, KeyA: 2, KeyL: 3 };
        if (code in keyMap) {
          event.preventDefault();
          if (!event.repeat) moveTo(keyMap[code]);
          return;
        }
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(code)) {
          event.preventDefault();
          if (!event.repeat) moveByArrow(code);
          return;
        }
        if (code === 'Space' || code === 'Escape') {
          event.preventDefault();
          pauseGame();
        }
      } else if (state.phase === 'paused') {
        if (code === 'Space' || code === 'Escape') {
          event.preventDefault();
          resumeGame();
        }
      } else if (state.phase === 'intro' && (code === 'Digit1' || code === 'Digit2')) {
        event.preventDefault();
        startGame(code === 'Digit1' ? 'easy' : 'hard');
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state.phase === 'playing') pauseGame(true);
    });

    window.addEventListener('blur', () => {
      if (state.phase === 'playing') pauseGame(true);
    });
  }

  /* ───────── Boot ───────── */

  function boot() {
    loadSettings();
    buildTrails();
    bindEvents();
    renderSound();
    renderBestLabels();
    renderHud();
    updateUiForPhase();
    document.documentElement.classList.add('is-ready');

    // A small, read-only surface for tests and curious people.
    window.__budgetGame = {
      getState() {
        return {
          phase: state.phase,
          mode: state.mode,
          score: state.score,
          misses: state.misses,
          position: state.position,
          best: { ...state.best },
          bags: state.bags.length,
        };
      },
      start: startGame,
      move: moveTo,
      pause: pauseGame,
      resume: resumeGame,
      spawn: (slot, travel = 500) => addBag(slot, travel),
      end: endGame,
      rewardFor,
      autoSpawn: (enabled) => { state.autoSpawn = Boolean(enabled); },
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
