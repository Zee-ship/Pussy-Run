import { PIKA_CUTOUT_DATA_URL } from '../assets/pikaCutout';

export function buildSingleHtmlContent(): string {
  const safeDataUrl = JSON.stringify(PIKA_CUTOUT_DATA_URL);

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<title>CAT RUN</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;600;700;800&display=swap" rel="stylesheet" />
<style>
  :root {
    --bg-indigo: #2a1a5e;
    --bg-deep: #1a0f40;
    --yellow: #FFD60A;
    --red: #EF4444;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--bg-deep);
    color: #fff;
    font-family: "Baloo 2", ui-rounded, "SF Pro Rounded", "Segoe UI", system-ui, sans-serif;
    user-select: none;
    -webkit-user-select: none;
    overscroll-behavior: none;
    -webkit-tap-highlight-color: transparent;
  }
  #app {
    position: relative;
    width: 100%;
    height: 100dvh;
    overflow: hidden;
    touch-action: none;
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
  }
  .tabular { font-variant-numeric: tabular-nums; }
  .hud {
    position: absolute;
    top: max(12px, env(safe-area-inset-top));
    left: max(12px, env(safe-area-inset-left));
    right: max(12px, env(safe-area-inset-right));
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    pointer-events: none;
    z-index: 20;
  }
  .hud-group { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; pointer-events: auto; }
  .pill {
    background: rgba(26, 15, 64, 0.85);
    border: 2px solid rgba(255, 214, 10, 0.45);
    border-radius: 9999px;
    padding: 6px 14px;
    font-weight: 700;
    font-size: 14px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    backdrop-filter: blur(4px);
  }
  .icon-btn {
    min-width: 44px;
    min-height: 44px;
    padding: 0 14px;
    border-radius: 9999px;
    border: 2px solid rgba(255, 214, 10, 0.55);
    background: rgba(42, 26, 94, 0.92);
    color: #fff;
    font-family: inherit;
    font-weight: 800;
    font-size: 14px;
    cursor: pointer;
    box-shadow: 0 3px 0 #140b33;
    transition: transform 0.1s ease;
  }
  .icon-btn:active { transform: translateY(2px); }
  .overlay {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));
    background: rgba(20, 11, 51, 0.56);
    z-index: 30;
  }
  .hidden { display: none !important; }
  .card {
    width: 100%;
    max-width: 460px;
    max-height: 92dvh;
    overflow-y: auto;
    background: rgba(34, 20, 82, 0.94);
    border: 2px solid rgba(255, 214, 10, 0.5);
    border-radius: 28px;
    padding: 20px 22px;
    text-align: center;
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55);
  }
  .pika-hero {
    width: 92px;
    height: 104px;
    object-fit: contain;
    margin: 0 auto 4px;
    display: block;
    animation: bob 1.4s ease-in-out infinite;
  }
  @keyframes bob {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-7px); }
  }
  @media (prefers-reduced-motion: reduce) {
    .pika-hero { animation: none; }
  }
  h1 {
    margin: 0;
    font-size: 40px;
    line-height: 1;
    font-weight: 800;
    color: var(--yellow);
    letter-spacing: 0.02em;
    text-shadow: 0 4px 0 #b45309;
  }
  .tagline { margin: 4px 0 12px; font-size: 14px; color: #e0d7ff; font-style: italic; }
  .tips {
    background: rgba(20, 11, 51, 0.65);
    border-radius: 16px;
    padding: 10px 12px;
    font-size: 13px;
    line-height: 1.45;
    color: #ede9fe;
    margin-bottom: 12px;
    text-align: left;
  }
  .name-row { margin-bottom: 12px; text-align: left; }
  .name-row label { display: block; font-size: 12px; font-weight: 700; color: #fde68a; margin-bottom: 4px; }
  .name-input {
    width: 100%;
    padding: 10px 14px;
    border-radius: 9999px;
    border: 2px solid rgba(255, 214, 10, 0.55);
    background: #1a0f40;
    color: #fff;
    font-family: inherit;
    font-size: 16px;
    font-weight: 700;
    outline: none;
    user-select: text;
    -webkit-user-select: text;
  }
  .name-locked {
    padding: 8px 14px;
    border-radius: 9999px;
    background: rgba(255, 214, 10, 0.14);
    border: 1.5px solid rgba(255, 214, 10, 0.45);
    font-weight: 800;
    color: var(--yellow);
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .note { font-size: 11.5px; color: #c4b5fd; margin-top: 4px; }
  .error-text { font-size: 12px; color: #fca5a5; font-weight: 700; margin-top: 4px; min-height: 16px; }
  .board {
    background: rgba(20, 11, 51, 0.65);
    border-radius: 16px;
    padding: 10px 12px;
    margin-bottom: 14px;
    text-align: left;
  }
  .board-title { font-size: 12px; font-weight: 800; color: var(--yellow); margin-bottom: 6px; letter-spacing: 0.04em; }
  .board-row { display: flex; justify-content: space-between; font-size: 13.5px; padding: 2px 0; font-weight: 700; }
  .btn-primary {
    width: 100%;
    min-height: 48px;
    border: none;
    border-radius: 9999px;
    background: var(--yellow);
    color: var(--bg-deep);
    font-family: inherit;
    font-size: 20px;
    font-weight: 800;
    cursor: pointer;
    box-shadow: 0 5px 0 #b45309;
    transition: transform 0.1s ease;
  }
  .btn-primary:active { transform: translateY(3px); box-shadow: 0 2px 0 #b45309; }
  .btn-secondary {
    width: 100%;
    min-height: 44px;
    margin-top: 10px;
    border: 2px solid rgba(255, 255, 255, 0.25);
    border-radius: 9999px;
    background: #140b33;
    color: #fff;
    font-family: inherit;
    font-size: 15px;
    font-weight: 800;
    cursor: pointer;
    box-shadow: 0 4px 0 #09041a;
  }
  .btn-secondary:active { transform: translateY(2px); }
  .new-best {
    display: inline-block;
    background: var(--red);
    color: #fff;
    font-size: 12px;
    font-weight: 800;
    padding: 3px 12px;
    border-radius: 9999px;
    margin-bottom: 8px;
  }
  .stats-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin: 12px 0;
  }
  .stat-box {
    background: rgba(20, 11, 51, 0.7);
    border-radius: 14px;
    padding: 8px 6px;
  }
  .stat-label { font-size: 11px; color: #c4b5fd; font-weight: 700; }
  .stat-val { font-size: 20px; font-weight: 800; color: var(--yellow); }
</style>
</head>
<body>
<div id="app">
  <canvas id="gameCanvas"></canvas>

  <div class="hud">
    <div class="hud-group">
      <div class="pill"><span>Score</span><span id="hudScore" class="tabular" style="color:#FFD60A">0</span></div>
      <div class="pill"><span>🐟</span><span id="hudFish" class="tabular" style="color:#7dd3fc">0</span></div>
      <div class="pill"><span>Best</span><span id="hudBest" class="tabular" style="color:#fde68a">0</span></div>
      <div id="hudShield" class="pill hidden" style="border-color:#38BDF8;color:#38BDF8">🛡️ Shield</div>
      <div id="hudMagnet" class="pill hidden" style="border-color:#FB7185;color:#FB7185">🧲 <span id="hudMagnetTime" class="tabular">8.0s</span></div>
    </div>
    <div class="hud-group">
      <button id="btnPause" class="icon-btn hidden" type="button" aria-label="Pause">⏸</button>
      <button id="btnMute" class="icon-btn" type="button" aria-label="Mute">🔊</button>
    </div>
  </div>

  <!-- START SCREEN -->
  <div id="startOverlay" class="overlay">
    <div class="card">
      <img id="startPikaImg" class="pika-hero" alt="Pika" />
      <h1>CAT RUN</h1>
      <p class="tagline">The streets are yours. How far can you go?</p>

      <div class="tips">
        <div><strong>Jump:</strong> Space / ↑ / Tap (hold longer to jump higher)</div>
        <div><strong>Power-ups:</strong> 🛡️ Shield · 🧲 Magnet (8s) · ⭐ Golden Fish (+40)</div>
        <div><strong>Watch out:</strong> Red birds fly at head height after 1,200 distance — stay low!</div>
      </div>

      <div class="name-row">
        <label for="playerNameInput">Player Name (2–12 chars)</label>
        <div id="nameInputWrap">
          <input id="playerNameInput" class="name-input" type="text" maxlength="12" placeholder="Enter your name..." autocomplete="off" />
          <div class="note">Local mode: player names and top 3 are saved on this device. Name uniqueness is only enforced when the shared database is available.</div>
        </div>
        <div id="nameLockedWrap" class="name-locked hidden">
          <span id="lockedNameText"></span>
          <span style="font-size:11px;color:#e0d7ff">LOCKED</span>
        </div>
        <div id="nameError" class="error-text"></div>
      </div>

      <div class="board">
        <div class="board-title">TOP 3 RUNNERS · BEST: <span id="startBest" class="tabular">0</span></div>
        <div id="startBoardRows"></div>
      </div>

      <button id="btnPlay" class="btn-primary" type="button">PLAY</button>
    </div>
  </div>

  <!-- PAUSE SCREEN -->
  <div id="pauseOverlay" class="overlay hidden">
    <div class="card" style="max-width:340px">
      <h1 style="font-size:32px;margin-bottom:14px">PAUSED</h1>
      <button id="btnResume" class="btn-primary" type="button">RESUME</button>
      <button id="btnPauseRestart" class="btn-secondary" type="button">RESTART</button>
    </div>
  </div>

  <!-- GAME OVER SCREEN -->
  <div id="gameOverOverlay" class="overlay hidden">
    <div class="card">
      <div id="newBestBadge" class="new-best hidden">NEW BEST!</div>
      <h1 style="font-size:34px">GAME OVER</h1>
      <div id="goPlayerName" style="font-size:18px;font-weight:800;color:#e0d7ff;margin-top:4px"></div>

      <div class="stats-grid">
        <div class="stat-box"><div class="stat-label">SCORE</div><div id="goScore" class="stat-val tabular">0</div></div>
        <div class="stat-box"><div class="stat-label">FISH</div><div id="goFish" class="stat-val tabular" style="color:#7dd3fc">0</div></div>
        <div class="stat-box"><div class="stat-label">BEST</div><div id="goBest" class="stat-val tabular">0</div></div>
      </div>

      <div class="board">
        <div class="board-title">TOP 3 RUNNERS</div>
        <div id="goBoardRows"></div>
      </div>

      <button id="btnPlayAgain" class="btn-primary" type="button">PLAY AGAIN</button>
      <button id="btnSaveCard" class="btn-secondary" type="button" style="border-color:rgba(255,214,10,0.5);color:#FFD60A">SAVE SCORE CARD (PNG)</button>
      <a id="btnShareX" class="btn-secondary" href="https://twitter.com/intent/tweet" target="_blank" rel="noopener noreferrer" style="display:flex;align-items:center;justify-content:center;text-decoration:none">SHARE SCORE + CARD ON X</a>
      <div id="shareCardHint" style="font-size:11.5px;color:#FFD60A;font-weight:700;margin-top:6px;min-height:14px"></div>
      <div class="name-row" style="margin-top:8px;margin-bottom:0">
        <label for="customShareUrl">Custom Share Link (optional short URL)</label>
        <input id="customShareUrl" class="name-input" type="url" placeholder="e.g. https://bit.ly/catrun" style="font-size:13px;padding:7px 12px" />
      </div>
    </div>
  </div>
</div>

<script>
(() => {
  const PIKA_SRC = ${safeDataUrl};
  const LS_NAME = 'catrun_player_name_v1';
  const LS_BEST = 'catrun_best_score_v1';
  const LS_BOARD = 'catrun_local_leaderboard_v1';

  const pikaImg = new Image();
  let pikaReady = false;
  pikaImg.onload = () => { pikaReady = true; };
  pikaImg.src = PIKA_SRC;
  document.getElementById('startPikaImg').src = PIKA_SRC;

  function readBest() {
    try {
      const n = parseInt(localStorage.getItem(LS_BEST) || '0', 10);
      return Number.isFinite(n) && n > 0 ? n : 0;
    } catch { return 0; }
  }
  function writeBest(s) {
    const next = Math.max(readBest(), Math.floor(s));
    try { localStorage.setItem(LS_BEST, String(next)); } catch {}
    return next;
  }
  function readName() {
    try { return (localStorage.getItem(LS_NAME) || '').trim().slice(0, 12); } catch { return ''; }
  }
  function writeName(n) {
    try { localStorage.setItem(LS_NAME, n); } catch {}
  }
  function readBoard() {
    try {
      const arr = JSON.parse(localStorage.getItem(LS_BOARD) || '[]');
      return Array.isArray(arr) ? arr.slice(0, 3) : [];
    } catch { return []; }
  }
  function upsertBoard(name, score) {
    let arr = readBoard();
    const low = name.toLowerCase();
    const idx = arr.findIndex(x => x && typeof x.name === 'string' && x.name.toLowerCase() === low);
    if (idx >= 0) { arr[idx].bestScore = Math.max(arr[idx].bestScore || 0, score); }
    else { arr.push({ name, bestScore: score }); }
    arr.sort((a, b) => (b.bestScore || 0) - (a.bestScore || 0));
    arr = arr.slice(0, 3);
    try { localStorage.setItem(LS_BOARD, JSON.stringify(arr)); } catch {}
    return arr;
  }

  function renderBoard(el, entries) {
    el.innerHTML = '';
    if (!entries.length) {
      const empty = document.createElement('div');
      empty.style.fontSize = '13px';
      empty.style.color = '#c4b5fd';
      empty.textContent = 'No runs recorded yet. Be the first!';
      el.appendChild(empty);
      return;
    }
    entries.forEach((entry, i) => {
      const row = document.createElement('div');
      row.className = 'board-row';
      const left = document.createElement('span');
      left.textContent = (i + 1) + '. ' + entry.name;
      const right = document.createElement('span');
      right.className = 'tabular';
      right.style.color = '#FFD60A';
      right.textContent = String(entry.bestScore);
      row.appendChild(left);
      row.appendChild(right);
      el.appendChild(row);
    });
  }

  // WebAudio synth
  const audio = (() => {
    let ctx = null, master = null, noise = null;
    let muted = false, musicOn = false, timer = null, step = 0, nextTime = 0;
    const stepDur = 60 / 138 / 4;
    const LEAD = [72,0,75,0,79,0,77,75,72,0,70,72,75,0,0,0,77,0,80,0,84,0,82,80,79,0,75,77,75,0,72,0];
    const BASS = [48,0,48,60,48,0,48,60,46,0,46,58,46,0,46,58,44,0,44,56,44,0,44,56,43,0,43,55,43,55,46,58];
    const HAT  = [1,0,1,1,1,0,1,0,1,0,1,1,1,0,1,1,1,0,1,1,1,0,1,0,1,1,1,0,1,0,1,1];
    const freq = m => 440 * Math.pow(2, (m - 69) / 12);
    function ensure() {
      if (!ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        ctx = new C();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.72;
        master.connect(ctx.destination);
        noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.35), ctx.sampleRate);
        const ch = noise.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    function sched() {
      if (!musicOn || !ctx || ctx.state === 'suspended') return;
      while (nextTime < ctx.currentTime + 0.12) {
        if (!muted) {
          const lm = LEAD[step], bm = BASS[step];
          if (lm) {
            const o = ctx.createOscillator(), g = ctx.createGain();
            o.type = 'square'; o.frequency.setValueAtTime(freq(lm), nextTime);
            g.gain.setValueAtTime(0.001, nextTime);
            g.gain.linearRampToValueAtTime(0.075, nextTime + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, nextTime + stepDur * 0.9);
            o.connect(g); g.connect(master); o.start(nextTime); o.stop(nextTime + stepDur);
          }
          if (bm) {
            const o = ctx.createOscillator(), g = ctx.createGain();
            o.type = 'triangle'; o.frequency.setValueAtTime(freq(bm), nextTime);
            g.gain.setValueAtTime(0.001, nextTime);
            g.gain.linearRampToValueAtTime(0.13, nextTime + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, nextTime + stepDur * 0.95);
            o.connect(g); g.connect(master); o.start(nextTime); o.stop(nextTime + stepDur);
          }
          if (HAT[step] && noise) {
            const s = ctx.createBufferSource(); s.buffer = noise;
            const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6500;
            const g = ctx.createGain(); g.gain.setValueAtTime(0.05, nextTime);
            g.gain.exponentialRampToValueAtTime(0.001, nextTime + 0.045);
            s.connect(f); f.connect(g); g.connect(master); s.start(nextTime); s.stop(nextTime + 0.05);
          }
        }
        nextTime += stepDur;
        step = (step + 1) % LEAD.length;
      }
    }
    function tone(f1, f2, dur, type, vol, delay) {
      if (muted) return;
      const c = ensure(); if (!c) return;
      const t = c.currentTime + (delay || 0);
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(f1, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(vol || 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.01);
    }
    return {
      startMusic() {
        const c = ensure(); if (!c || musicOn) return;
        musicOn = true; step = 0; nextTime = c.currentTime + 0.04;
        timer = setInterval(sched, 25);
      },
      stopMusic() { musicOn = false; if (timer) { clearInterval(timer); timer = null; } },
      toggleMute() {
        muted = !muted;
        if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.015);
        return muted;
      },
      isMuted: () => muted,
      jump: () => tone(240, 620, 0.13, 'square', 0.11, 0),
      fish: (gold) => {
        if (gold) [784,987.77,1174.66,1567.98].forEach((f,i) => tone(f,0,0.13,'square',0.09,i*0.045));
        else [880,1174.66].forEach((f,i) => tone(f,0,0.11,'triangle',0.14,i*0.045));
      },
      power: () => [523.25,659.25,783.99,1046.5].forEach((f,i) => tone(f,0,0.16,'triangle',0.15,i*0.05)),
      shieldBreak: () => tone(640, 140, 0.22, 'sawtooth', 0.14, 0),
      crash: () => {
        if (muted) return;
        const c = ensure(); if (!c) return;
        const now = c.currentTime;
        if (noise) {
          const s = c.createBufferSource(); s.buffer = noise;
          const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(1400, now);
          f.frequency.exponentialRampToValueAtTime(180, now + 0.28);
          const g = c.createGain(); g.gain.setValueAtTime(0.26, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
          s.connect(f); f.connect(g); g.connect(master); s.start(now); s.stop(now + 0.31);
        }
        tone(150, 42, 0.25, 'sawtooth', 0.2, 0);
        [392,349.23,311.13,261.63].forEach((f,i) => tone(f,0,0.2,'square',0.09,0.16+i*0.14));
      }
    };
  })();

  // UI refs
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const hudScore = document.getElementById('hudScore');
  const hudFish = document.getElementById('hudFish');
  const hudBest = document.getElementById('hudBest');
  const hudShield = document.getElementById('hudShield');
  const hudMagnet = document.getElementById('hudMagnet');
  const hudMagnetTime = document.getElementById('hudMagnetTime');
  const btnPause = document.getElementById('btnPause');
  const btnMute = document.getElementById('btnMute');
  const startOverlay = document.getElementById('startOverlay');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const nameInput = document.getElementById('playerNameInput');
  const nameInputWrap = document.getElementById('nameInputWrap');
  const nameLockedWrap = document.getElementById('nameLockedWrap');
  const lockedNameText = document.getElementById('lockedNameText');
  const nameError = document.getElementById('nameError');

  let playerName = readName();
  let bestScore = readBest();
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function syncNameUI() {
    if (playerName) {
      nameInputWrap.classList.add('hidden');
      nameLockedWrap.classList.remove('hidden');
      lockedNameText.textContent = playerName;
    } else {
      nameInputWrap.classList.remove('hidden');
      nameLockedWrap.classList.add('hidden');
    }
    hudBest.textContent = String(bestScore);
    document.getElementById('startBest').textContent = String(bestScore);
    renderBoard(document.getElementById('startBoardRows'), readBoard());
  }
  syncNameUI();

  // Game state
  let W = 960, H = 540, groundY = 450, pikaX = 140;
  let status = 'START', distance = 0, fish = 0, bonus = 0, score = 0, speed = 290, isNewBest = false;
  let pikaY = 450, vy = 0, onGround = true, coyote = 0, buffer = 0, held = false;
  let runPhase = 0, sx = 1, sy = 1, tilt = 0, dustT = 0;
  let shield = false, magnet = 0, invuln = 0, shake = 0, flash = 0;
  let obstacles = [], birds = [], items = [], parts = [], popups = [];
  let spawnCd = 340, birdCd = 1320, roadOff = 0, lineOff = 0;

  const farB = [], midB = [], nearB = [], clouds = [], bgBirds = [], lamps = [], stars = [];
  function initBg() {
    for (let i = 0; i < 40; i++) stars.push({ xf: ((i*73+19)%100)/100, yf: ((i*41+7)%52)/100, s: i%3===0?2.2:1.4, o: i*0.7 });
    for (let i = 0; i < 6; i++) clouds.push({ x: i*240+40, y: 45+(i%3)*42, sc: 0.75+(i%3)*0.25, sp: 0.06+(i%2)*0.03 });
    for (let i = 0; i < 5; i++) bgBirds.push({ x: 180+i*260, y: 70+(i%3)*38, sp: 24+(i%3)*9, ph: i*1.4, sc: 0.8 });
    for (let i = 0; i < 6; i++) lamps.push({ x: i*280+80 });
    const mkStrip = (arr, n, minW, maxW, minH, maxH, col, tank, ant, neon) => {
      const signs = ['PIZZA','FISH','CAFE'];
      let cx = 0;
      for (let i = 0; i < n; i++) {
        const w = minW + ((i*37+13)%(maxW-minW)), h = minH + ((i*53+29)%(maxH-minH));
        const wins = [];
        for (let r=0; r<Math.max(2,Math.floor((h-28)/24)); r++)
          for (let c=0; c<Math.max(2,Math.floor((w-18)/20)); c++)
            wins.push({ rx: 12+c*20, ry: 16+r*24, lit: (i+r*3+c*7)%5!==0, warm: (r+c+i)%3!==0 });
        arr.push({ x: cx, w, h, col, tank: tank&&i%4===2, ant: ant&&i%3===1, wins, neon: neon&&i%3===0?signs[(i/3)%3]:null });
        cx += w + (neon ? 14 : 4);
      }
    };
    mkStrip(farB, 16, 75, 130, 140, 250, '#271759', false, true, false);
    mkStrip(midB, 15, 85, 145, 110, 200, '#20134c', true, false, false);
    mkStrip(nearB, 12, 110, 175, 82, 145, '#180d3b', false, false, true);
  }
  initBg();

  function resize() {
    const cw = Math.max(300, canvas.clientWidth || window.innerWidth);
    const ch = Math.max(320, canvas.clientHeight || window.innerHeight);
    const asp = cw / ch;
    if (asp < 1) { W = 480; H = Math.max(600, Math.min(860, Math.round(480/asp))); pikaX = 96; }
    else { H = 540; W = Math.max(720, Math.min(1180, Math.round(540*asp))); pikaX = Math.round(W*0.16); }
    groundY = Math.round(H * 0.835);
    if (onGround) pikaY = groundY;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function resetRun() {
    distance = 0; fish = 0; bonus = 0; score = 0; speed = 290; isNewBest = false;
    pikaY = groundY; vy = 0; onGround = true; coyote = 0; buffer = 0; held = false;
    sx = 1; sy = 1; tilt = 0; shield = false; magnet = 0; invuln = 0; shake = 0; flash = 0;
    obstacles = []; birds = []; items = []; parts = []; popups = [];
    spawnCd = 340; birdCd = 1320;
  }

  function startRun() {
    if (!playerName) {
      const val = nameInput.value.trim().replace(/\\s+/g, ' ');
      if (val.length < 2 || val.length > 12) {
        nameError.textContent = 'Name must be 2 to 12 characters.';
        nameInput.focus();
        return;
      }
      nameError.textContent = '';
      playerName = val;
      writeName(playerName);
      syncNameUI();
    }
    resetRun();
    status = 'PLAYING';
    startOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
    btnPause.classList.remove('hidden');
    audio.startMusic();
  }

  function pauseRun() {
    if (status !== 'PLAYING') return;
    status = 'PAUSED';
    held = false;
    pauseOverlay.classList.remove('hidden');
    audio.stopMusic();
  }

  function resumeRun() {
    if (status !== 'PAUSED') return;
    status = 'PLAYING';
    pauseOverlay.classList.add('hidden');
    audio.startMusic();
  }

  function endRun() {
    status = 'GAME_OVER';
    held = false;
    shake = reducedMotion ? 0.12 : 0.34;
    flash = reducedMotion ? 0.35 : 0.78;
    audio.stopMusic();
    audio.crash();
    bestScore = writeBest(score);
    const board = upsertBoard(playerName || 'Player', score);
    btnPause.classList.add('hidden');
    document.getElementById('goPlayerName').textContent = playerName || 'Player';
    document.getElementById('goScore').textContent = String(score);
    document.getElementById('goFish').textContent = String(fish);
    document.getElementById('goBest').textContent = String(bestScore);
    document.getElementById('newBestBadge').classList.toggle('hidden', !isNewBest);
    document.getElementById('shareCardHint').textContent = '';
    updateShareHref();
    renderCardBlob((b) => { cachedCardBlob = b; });
    renderBoard(document.getElementById('goBoardRows'), board);
    gameOverOverlay.classList.remove('hidden');
    syncNameUI();
  }

  let cachedCardBlob = null;
  const shareUrlInput = document.getElementById('customShareUrl');
  try {
    const savedShare = localStorage.getItem('catrun_share_url_v1');
    if (savedShare !== null) shareUrlInput.value = savedShare;
    else if (location.protocol === 'http:' || location.protocol === 'https:') shareUrlInput.value = location.href;
  } catch {}
  function getShareText() {
    let shareText = 'I just scored ' + score + ' in CAT RUN! 🐱💛 Can you beat my score? - ' + (playerName || 'Player');
    const customUrl = (shareUrlInput.value || '').trim();
    if (customUrl) shareText += ' ' + customUrl;
    return shareText;
  }
  function updateShareHref() {
    document.getElementById('btnShareX').href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(getShareText());
  }
  shareUrlInput.addEventListener('input', () => {
    try { localStorage.setItem('catrun_share_url_v1', shareUrlInput.value); } catch {}
    updateShareHref();
  });
  function renderCardBlob(cb) {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 675;
    const g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, 560);
    sky.addColorStop(0, '#180c42'); sky.addColorStop(0.55, '#3b1f7a'); sky.addColorStop(1, '#c94c6d');
    g.fillStyle = sky; g.fillRect(0, 0, 1200, 675);
    g.fillStyle = '#FFD60A'; g.beginPath(); g.arc(1030, 145, 62, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1b0f40'; g.fillRect(0, 565, 1200, 110);
    g.fillStyle = '#FFD60A'; g.fillRect(0, 565, 1200, 6);
    if (pikaReady) g.drawImage(pikaImg, 75, 130, 340, 395);
    g.fillStyle = 'rgba(26,15,64,0.88)'; g.strokeStyle = 'rgba(255,214,10,0.65)'; g.lineWidth = 4;
    g.beginPath(); g.roundRect(455, 76, 680, 448, 36); g.fill(); g.stroke();
    g.font = '800 68px "Baloo 2",system-ui,sans-serif'; g.fillStyle = '#FFD60A'; g.fillText('CAT RUN', 500, 153);
    if (isNewBest) {
      g.fillStyle = '#EF4444'; g.beginPath(); g.roundRect(845, 106, 200, 46, 23); g.fill();
      g.font = '800 22px "Baloo 2",system-ui,sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText('NEW BEST!', 945, 137); g.textAlign = 'left';
    }
    g.font = '700 32px "Baloo 2",system-ui,sans-serif'; g.fillStyle = '#e0d7ff'; g.fillText('Runner: ' + (playerName || 'Player'), 502, 210);
    [['SCORE', score, '#FFD60A'], ['FISH', fish, '#7dd3fc'], ['BEST', bestScore, '#fde68a']].forEach((st, idx) => {
      const sx = 500 + idx * 204;
      g.fillStyle = 'rgba(15,8,40,0.85)'; g.beginPath(); g.roundRect(sx, 250, 186, 152, 24); g.fill();
      g.textAlign = 'center'; g.font = '700 20px "Baloo 2",system-ui,sans-serif'; g.fillStyle = '#c4b5fd'; g.fillText(st[0], sx + 93, 294);
      g.font = '800 50px "Baloo 2",system-ui,sans-serif'; g.fillStyle = st[2]; g.fillText(String(st[1]), sx + 93, 364);
    });
    g.textAlign = 'left'; g.font = '600 24px "Baloo 2",system-ui,sans-serif'; g.fillStyle = '#fde68a';
    g.fillText('The streets are yours. How far can you go?', 502, 470);
    c.toBlob((blob) => { if (blob) cb(blob); }, 'image/png');
  }
  function triggerPngDownload(blob) {
    const u = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = u; a.download = 'cat-run-score-' + score + '.png';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  }
  document.getElementById('btnSaveCard').addEventListener('click', () => {
    if (cachedCardBlob) triggerPngDownload(cachedCardBlob);
    else renderCardBlob(triggerPngDownload);
  });
  document.getElementById('btnShareX').addEventListener('click', (e) => {
    if (!cachedCardBlob) return;
    const f = new File([cachedCardBlob], 'cat-run-score-' + score + '.png', { type: 'image/png' });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [f] })) {
      e.preventDefault();
      navigator.share({ files: [f], text: getShareText() }).catch(() => {});
      return;
    }
    if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
      navigator.clipboard.write([new ClipboardItem({ 'image/png': cachedCardBlob })]).then(() => {
        document.getElementById('shareCardHint').textContent = 'Score Card copied! Press Ctrl+V (or Cmd+V) in X to attach it.';
      }).catch(() => {
        triggerPngDownload(cachedCardBlob);
        document.getElementById('shareCardHint').textContent = 'Score Card downloaded — attach the PNG to your X post!';
      });
    } else {
      triggerPngDownload(cachedCardBlob);
      document.getElementById('shareCardHint').textContent = 'Score Card downloaded — attach the PNG to your X post!';
    }
  });

  document.getElementById('btnPlay').addEventListener('click', startRun);
  document.getElementById('btnPlayAgain').addEventListener('click', startRun);
  document.getElementById('btnPauseRestart').addEventListener('click', startRun);
  document.getElementById('btnResume').addEventListener('click', resumeRun);
  btnPause.addEventListener('click', (e) => { e.stopPropagation(); status === 'PLAYING' ? pauseRun() : resumeRun(); });
  btnMute.addEventListener('click', (e) => {
    e.stopPropagation();
    const m = audio.toggleMute();
    btnMute.textContent = m ? '🔇' : '🔊';
  });

  function pressJump() { if (status === 'PLAYING') { held = true; buffer = 0.12; } }
  function releaseJump() { held = false; if (status === 'PLAYING' && vy < -240) vy *= 0.52; }
  function isTyping() {
    const el = document.activeElement;
    return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
  }

  window.addEventListener('keydown', (e) => {
    if (isTyping()) return;
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      if (!e.repeat) pressJump();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (status === 'PLAYING') pauseRun();
      else if (status === 'PAUSED') resumeRun();
    } else if (e.code === 'KeyR') {
      if (status === 'PLAYING' || status === 'PAUSED' || status === 'GAME_OVER') startRun();
    } else if (e.code === 'KeyM') {
      const m = audio.toggleMute();
      btnMute.textContent = m ? '🔇' : '🔊';
    }
  });
  window.addEventListener('keyup', (e) => {
    if (isTyping()) return;
    if (e.code === 'Space' || e.code === 'ArrowUp') releaseJump();
  });

  canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); pressJump(); });
  window.addEventListener('pointerup', releaseJump);
  window.addEventListener('pointercancel', releaseJump);
  document.addEventListener('visibilitychange', () => { if (document.hidden && status === 'PLAYING') pauseRun(); });
  window.addEventListener('blur', () => { if (status === 'PLAYING') pauseRun(); });

  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpCol = (c1, c2, t) => {
    const k = Math.max(0, Math.min(1, t));
    return 'rgb(' + Math.round(lerp(c1[0],c2[0],k)) + ',' + Math.round(lerp(c1[1],c2[1],k)) + ',' + Math.round(lerp(c1[2],c2[2],k)) + ')';
  };
  function rrect(x, y, w, h, r) {
    const rad = Math.min(r, w/2, h/2);
    ctx.beginPath();
    ctx.moveTo(x+rad,y); ctx.lineTo(x+w-rad,y); ctx.quadraticCurveTo(x+w,y,x+w,y+rad);
    ctx.lineTo(x+w,y+h-rad); ctx.quadraticCurveTo(x+w,y+h,x+w-rad,y+h);
    ctx.lineTo(x+rad,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-rad);
    ctx.lineTo(x,y+rad); ctx.quadraticCurveTo(x,y,x+rad,y); ctx.closePath();
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.05);
    last = now;
    if (flash > 0) flash = Math.max(0, flash - dt * 3.8);
    if (shake > 0) shake = Math.max(0, shake - dt);

    if (status === 'START') {
      scrollBg(240, dt);
      runPhase += dt * 11;
      pikaY = groundY;
    } else if (status === 'PLAYING') {
      speed = lerp(speed, 290 + Math.min(450, distance * 0.125), Math.min(1, dt * 4));
      const dx = speed * dt;
      distance += dx * 0.12;
      score = Math.floor(distance * 0.25) + fish * 10 + bonus;
      if (score > bestScore) { bestScore = score; isNewBest = true; }

      scrollBg(speed, dt);
      if (onGround) {
        coyote = 0.1; runPhase += dt * (8.5 + (speed - 290) * 0.012);
        dustT += dt * (speed / 300);
        if (dustT >= 0.11) { dustT = 0; parts.push({ x: pikaX-18, y: groundY-2, vx: -80, vy: -28, s: 5, l: 0.4, ml: 0.4, c: '#E2D4F8' }); }
      } else coyote = Math.max(0, coyote - dt);
      if (buffer > 0) buffer = Math.max(0, buffer - dt);
      if (buffer > 0 && (onGround || coyote > 0)) {
        onGround = false; coyote = 0; buffer = 0; vy = -805; sx = 0.85; sy = 1.17; audio.jump();
      }
      if (!onGround) {
        vy += (held && vy < 0 ? 2150 : 2550) * dt;
        pikaY += vy * dt;
        if (pikaY >= groundY) { pikaY = groundY; vy = 0; onGround = true; sx = 1.18; sy = 0.84; }
      }
      sx = lerp(sx, 1, Math.min(1, dt * 14)); sy = lerp(sy, 1, Math.min(1, dt * 14));
      tilt = lerp(tilt, onGround ? 0 : Math.max(-0.22, Math.min(0.24, vy * 0.00034)), Math.min(1, dt * 14));

      spawnCd -= dx;
      if (spawnCd <= 0) spawnObs();
      if (distance >= 1200) {
        birdCd -= dx;
        if (birdCd <= 0) {
          birds.push({ x: W+90, y: groundY-138, w: 44, h: 32, ph: Math.random()*6 });
          birdCd = Math.max(620, 1250 - (speed-290)*0.9) + Math.random()*580;
        }
      }

      const pbox = { x: pikaX-18, y: pikaY-82, w: 36, h: 76 };
      for (const o of obstacles) {
        o.x -= dx;
        if (invuln <= 0 && pbox.x < o.x+o.w-6 && pbox.x+pbox.w > o.x+6 && pbox.y < o.y+o.h && pbox.y+pbox.h > o.y+6) {
          if (shield) { shield = false; invuln = 0.95; shake = 0.2; audio.shieldBreak(); }
          else { endRun(); break; }
        }
      }
      obstacles = obstacles.filter(o => o.x + o.w > -90);

      for (const b of birds) {
        b.x -= dx * 1.18; b.ph += dt * 16;
        if (status === 'PLAYING' && invuln <= 0 && pbox.x < b.x+b.w-6 && pbox.x+pbox.w > b.x+6 && pbox.y < b.y+b.h-6 && pbox.y+pbox.h > b.y+6) {
          if (shield) { shield = false; invuln = 0.95; shake = 0.2; audio.shieldBreak(); }
          else { endRun(); break; }
        }
      }
      birds = birds.filter(b => b.x + b.w > -90);

      for (const it of items) {
        it.x -= dx; it.ph += dt * 5;
        if (magnet > 0 && (it.k === 'fish' || it.k === 'gold')) {
          const d = Math.hypot(pikaX - it.x, (pikaY - 48) - it.y);
          if (d < 290 && d > 1) {
            const ps = Math.max(540, speed * 1.45);
            it.x += ((pikaX - it.x) / d) * ps * dt;
            it.y += (((pikaY - 48) - it.y) / d) * ps * dt;
          }
        }
        const by = it.y + Math.sin(it.ph) * 4;
        if (Math.hypot(it.x - pikaX, by - (pikaY - 48)) < it.r + 34) {
          it.done = true;
          if (it.k === 'fish') { fish++; audio.fish(false); popups.push({ x: it.x, y: by-10, t: '+10', c: '#FFD60A', l: 0.65 }); }
          else if (it.k === 'gold') { fish++; bonus += 30; audio.fish(true); popups.push({ x: it.x, y: by-12, t: '+40 GOLDEN!', c: '#FFE066', l: 0.85 }); }
          else if (it.k === 'shield') { shield = true; audio.power(); popups.push({ x: it.x, y: by-12, t: 'SHIELD!', c: '#38BDF8', l: 0.85 }); }
          else if (it.k === 'magnet') { magnet = 8; audio.power(); popups.push({ x: it.x, y: by-12, t: 'MAGNET 8s!', c: '#FB7185', l: 0.85 }); }
        }
      }
      items = items.filter(it => !it.done && it.x + it.r > -60);
      if (magnet > 0) magnet = Math.max(0, magnet - dt);
      if (invuln > 0) invuln = Math.max(0, invuln - dt);

      hudScore.textContent = String(score);
      hudFish.textContent = String(fish);
      hudBest.textContent = String(bestScore);
      hudShield.classList.toggle('hidden', !shield);
      hudMagnet.classList.toggle('hidden', magnet <= 0);
      if (magnet > 0) hudMagnetTime.textContent = magnet.toFixed(1) + 's';
    }

    for (const p of parts) { p.x += p.vx*dt; p.y += p.vy*dt; p.l -= dt; }
    parts = parts.filter(p => p.l > 0);
    for (const u of popups) { u.y -= 42*dt; u.l -= dt; }
    popups = popups.filter(u => u.l > 0);

    draw(now);
    requestAnimationFrame(loop);
  }

  function scrollBg(spd, dt) {
    roadOff = (roadOff + spd * dt) % 90;
    lineOff = (lineOff + spd * 1.65 * dt) % 360;
    for (const c of clouds) { c.x -= spd * c.sp * dt; if (c.x < -180) c.x = W + 120; }
    for (const b of bgBirds) { b.x -= (b.sp + spd * 0.04) * dt; b.ph += dt * 6; if (b.x < -60) b.x = W + 90; }
    const mv = (arr, m, gap) => {
      let mx = 0;
      for (const b of arr) { b.x -= m; if (b.x + b.w > mx) mx = b.x + b.w; }
      for (const b of arr) if (b.x + b.w < -40) { b.x = mx + gap; mx = b.x + b.w; }
    };
    mv(farB, spd * 0.12 * dt, 4);
    mv(midB, spd * 0.28 * dt, 4);
    mv(nearB, spd * 0.52 * dt, 14);
    const span = 280 * lamps.length;
    for (const l of lamps) { l.x -= spd * 0.9 * dt; if (l.x < -80) l.x += span; }
  }

  function spawnObs() {
    const sx0 = W + 80;
    const kinds = ['box','tallCrate','cone','barrier','roadblock'];
    const sizes = { box:[46,46], tallCrate:[44,70], cone:[34,42], barrier:[62,46], roadblock:[74,52] };
    const k = kinds[Math.floor(Math.random() * kinds.length)];
    const [w, h] = sizes[k];
    obstacles.push({ k, x: sx0, y: groundY - h, w, h });
    let cw = w;
    if (speed > 330 && (k === 'cone' || k === 'box' || k === 'barrier') && Math.random() < 0.36) {
      const k2 = k === 'cone' ? 'cone' : 'box';
      const [w2, h2] = sizes[k2];
      const gap = 16 + Math.random() * 12;
      obstacles.push({ k: k2, x: sx0 + w + gap, y: groundY - h2, w: w2, h: h2 });
      cw += gap + w2;
    }
    if (Math.random() < 0.65) {
      const cnt = cw > 70 ? 5 : 3;
      const cx = sx0 + cw * 0.5, ph = h + 74;
      for (let i = 0; i < cnt; i++) {
        const t = (i / (cnt - 1)) * 2 - 1;
        const g = i === Math.floor(cnt/2) && Math.random() < 0.16;
        items.push({ k: g?'gold':'fish', x: cx + t*(cw*0.5+32), y: groundY-ph+t*t*34, r: g?17:14, ph: i*0.5 });
      }
    }
    const nextGap = speed * 0.88 + cw + 70 + 120 + Math.random() * 220;
    const rwLen = nextGap - cw - 220;
    if (rwLen > 140) {
      const r = Math.random();
      if (r < 0.14) items.push({ k: !shield && Math.random()<0.52?'shield':'magnet', x: sx0+cw+110+rwLen*0.5, y: groundY-(Math.random()<0.5?58:110), r: 19, ph: 0 });
      else if (r < 0.58) for (let i=0; i<3; i++) items.push({ k: 'fish', x: sx0+cw+110+i*38, y: groundY-40, r: 14, ph: i*0.4 });
    }
    spawnCd = nextGap;
  }

  function draw(now) {
    ctx.save();
    ctx.scale(canvas.width / W, canvas.height / H);
    if (shake > 0) ctx.translate((Math.random()-0.5)*16, (Math.random()-0.5)*16);

    const dusk = Math.min(1, distance / 3200);
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, lerpCol([52,31,114], [18,9,51], dusk));
    sky.addColorStop(0.55, lerpCol([118,49,130], [49,25,102], dusk));
    sky.addColorStop(1, lerpCol([244,128,86], [138,48,104], dusk));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, groundY);

    if (dusk > 0.15) {
      for (const s of stars) {
        ctx.fillStyle = 'rgba(255,248,220,' + (Math.min(0.85,(dusk-0.15)*1.1)*(0.55+0.45*Math.sin(now*0.003+s.o))).toFixed(2) + ')';
        ctx.fillRect(s.xf*W, s.yf*groundY, s.s, s.s);
      }
    }
    const sunX = W * 0.76, sunY = lerp(groundY*0.28, groundY*0.64, dusk);
    ctx.fillStyle = 'rgba(255,214,10,0.18)'; ctx.beginPath(); ctx.arc(sunX, sunY, 74, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#FFD60A'; ctx.beginPath(); ctx.arc(sunX, sunY, 46, 0, Math.PI*2); ctx.fill();

    for (const c of clouds) {
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.sc, c.sc);
      ctx.fillStyle = dusk > 0.6 ? 'rgba(196,155,232,0.22)' : 'rgba(255,224,210,0.34)';
      ctx.beginPath(); ctx.arc(0,10,18,0,Math.PI*2); ctx.arc(22,4,24,0,Math.PI*2); ctx.arc(48,10,19,0,Math.PI*2); ctx.fill();
      ctx.restore();
    }
    for (const b of bgBirds) {
      ctx.save(); ctx.translate(b.x, b.y); ctx.scale(b.sc, b.sc);
      const fl = Math.sin(b.ph)*5;
      ctx.strokeStyle = 'rgba(30,16,72,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-10,fl); ctx.quadraticCurveTo(-5,-5,0,0); ctx.quadraticCurveTo(5,-5,10,fl); ctx.stroke();
      ctx.restore();
    }

    const drawStrip = (arr, det) => {
      for (const b of arr) {
        if (b.x > W+20 || b.x+b.w < -20) continue;
        const ty = groundY - b.h;
        ctx.fillStyle = b.col; ctx.fillRect(b.x, ty, b.w, b.h);
        if (b.ant) { ctx.fillStyle='#3b2878'; ctx.fillRect(b.x+b.w/2-1.5, ty-26, 3, 26); ctx.fillStyle='#EF4444'; ctx.beginPath(); ctx.arc(b.x+b.w/2, ty-27, 3, 0, Math.PI*2); ctx.fill(); }
        if (b.tank) { ctx.fillStyle='#47308a'; ctx.fillRect(b.x+b.w*0.25, ty-28, 24, 18); }
        if (det) for (const w of b.wins) if (w.lit) { ctx.fillStyle = w.warm?'rgba(255,214,10,0.6)':'rgba(125,211,252,0.45)'; ctx.fillRect(b.x+w.rx, ty+w.ry, 10, 12); }
        if (b.neon) {
          ctx.fillStyle = '#1b0f3f'; ctx.strokeStyle = b.neon==='PIZZA'?'#EF4444':b.neon==='FISH'?'#38BDF8':'#F59E0B';
          ctx.lineWidth = 2.5; rrect(b.x+b.w/2-33, groundY-60, 66, 24, 6); ctx.fill(); ctx.stroke();
          ctx.font = '800 13px "Baloo 2",system-ui,sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
          ctx.fillStyle = '#FFD60A'; ctx.fillText(b.neon, b.x+b.w/2, groundY-47);
        }
      }
    };
    drawStrip(farB, false); drawStrip(midB, true); drawStrip(nearB, true);

    ctx.fillStyle = '#3a277a'; ctx.fillRect(0, groundY-10, W, 12);
    for (const l of lamps) {
      if (l.x < -80 || l.x > W+80) continue;
      const pt = groundY - 122;
      ctx.fillStyle = '#4c3596'; ctx.fillRect(l.x-3, pt, 6, 114); ctx.fillRect(l.x-3, pt, 20, 5);
      const cg = ctx.createLinearGradient(0, pt+5, 0, groundY+18);
      cg.addColorStop(0, 'rgba(255,214,10,0.32)'); cg.addColorStop(1, 'rgba(255,214,10,0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(l.x+8,pt+5); ctx.lineTo(l.x+56,groundY+18); ctx.lineTo(l.x-32,groundY+18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFD60A'; ctx.beginPath(); ctx.arc(l.x+12, pt+6, 5, 0, Math.PI*2); ctx.fill();
    }
    ctx.fillStyle = '#20134a'; ctx.fillRect(0, groundY, W, H - groundY);
    ctx.fillStyle = '#FFD60A'; ctx.fillRect(0, groundY, W, 3);
    ctx.fillStyle = 'rgba(255,240,175,0.45)';
    for (let x = -roadOff; x < W+90; x += 90) { rrect(x, groundY+28, 44, 6, 3); ctx.fill(); }

    if (status === 'PLAYING' && speed > 460 && !reducedMotion) {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2;
      for (let i=0; i<6; i++) {
        const x = ((i*210 - lineOff + W*2) % (W+240)) - 120;
        ctx.beginPath(); ctx.moveTo(x, 65+i*62); ctx.lineTo(x+85, 65+i*62); ctx.stroke();
      }
    }

    for (const p of parts) { ctx.globalAlpha = Math.max(0, p.l/p.ml); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI*2); ctx.fill(); }
    ctx.globalAlpha = 1;

    for (const it of items) {
      const y = it.y + Math.sin(it.ph)*4;
      ctx.save(); ctx.translate(it.x, y);
      if (it.k === 'fish' || it.k === 'gold') {
        const g = it.k === 'gold';
        ctx.fillStyle = g?'#F59E0B':'#0284C7'; ctx.beginPath(); ctx.moveTo(9,0); ctx.lineTo(18,-8); ctx.lineTo(18,8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = g?'#FFD60A':'#38BDF8'; ctx.beginPath(); ctx.ellipse(0,0,12,8,0,0,Math.PI*2); ctx.fill();
      } else if (it.k === 'shield') {
        ctx.fillStyle='#38BDF8'; ctx.strokeStyle='#fff'; ctx.lineWidth=2.5;
        ctx.beginPath(); ctx.moveTo(0,-15); ctx.lineTo(13,-10); ctx.quadraticCurveTo(13,6,0,16); ctx.quadraticCurveTo(-13,6,-13,-10); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else {
        ctx.strokeStyle='#EF4444'; ctx.lineWidth=7; ctx.beginPath(); ctx.arc(0,-1,10,Math.PI,0,false); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-10,-1); ctx.lineTo(-10,9); ctx.moveTo(10,-1); ctx.lineTo(10,9); ctx.stroke();
      }
      ctx.restore();
    }

    for (const o of obstacles) {
      ctx.fillStyle = o.k==='cone'?'#FF6B1A':o.k==='roadblock'?'#EF4444':o.k==='barrier'?'#FFD60A':'#F59E0B';
      ctx.strokeStyle = '#1E1B4B'; ctx.lineWidth = 2.5;
      rrect(o.x, o.y, o.w, o.h, 6); ctx.fill(); ctx.stroke();
    }
    for (const b of birds) {
      const wy = Math.sin(b.ph)*10;
      ctx.save(); ctx.translate(b.x+b.w/2, b.y+b.h/2);
      ctx.fillStyle='#EF4444'; ctx.beginPath(); ctx.ellipse(0,0,17,12,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#FFD60A'; ctx.beginPath(); ctx.moveTo(-15,-3); ctx.lineTo(-26,2); ctx.lineTo(-15,6); ctx.closePath(); ctx.fill();
      ctx.fillStyle='#DC2626'; ctx.beginPath(); ctx.moveTo(-2,-2); ctx.quadraticCurveTo(8,-14+wy,14,wy); ctx.quadraticCurveTo(6,4,-2,3); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // Pika
    const hAbove = Math.max(0, groundY - pikaY);
    const shScale = Math.max(0.35, 1 - hAbove / 210);
    ctx.fillStyle = 'rgba(10,4,28,' + (0.48*shScale).toFixed(2) + ')';
    ctx.beginPath(); ctx.ellipse(pikaX, groundY+4, 30*shScale, 8*shScale, 0, 0, Math.PI*2); ctx.fill();

    if (!(invuln > 0 && Math.floor(now/70)%2===0)) {
      const bob = onGround ? Math.abs(Math.sin(runPhase)) * -4.5 : 0;
      const st = onGround ? Math.sin(runPhase) : 0.7;
      const sto = onGround ? Math.sin(runPhase + Math.PI) : -0.58;
      ctx.save(); ctx.translate(pikaX, pikaY + bob); ctx.rotate(tilt); ctx.scale(sx, sy);
      // Tail
      ctx.save(); ctx.translate(-22,-32); ctx.rotate(-0.35 + Math.sin(runPhase*1.4)*0.25);
      ctx.fillStyle='#EAB308'; ctx.beginPath(); ctx.moveTo(0,0); ctx.quadraticCurveTo(-24,-8,-32,-28); ctx.quadraticCurveTo(-22,-34,-14,-18); ctx.closePath(); ctx.fill();
      ctx.restore();
      // Legs + red sneakers
      const drawLeg = (lx, ang, lc, sc) => {
        ctx.save(); ctx.translate(lx, -24); ctx.rotate(ang*0.62);
        ctx.fillStyle=lc; rrect(-5,0,10,15,4); ctx.fill();
        ctx.fillStyle=sc; rrect(-6,12,20,10,4); ctx.fill();
        ctx.fillStyle='#fff'; ctx.fillRect(-5,19,18,3);
        ctx.restore();
      };
      drawLeg(-8, sto, '#CA8A04', '#B91C1C');
      drawLeg(10, st, '#FACC15', '#EF4444');
      if (pikaReady) ctx.drawImage(pikaImg, -39, -108, 78, 88);
      if (shield) { ctx.strokeStyle='rgba(56,189,248,0.75)'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(0,-56,56,0,Math.PI*2); ctx.stroke(); }
      ctx.restore();
    }

    for (const u of popups) {
      ctx.globalAlpha = Math.max(0, u.l); ctx.font = '800 18px "Baloo 2",system-ui,sans-serif';
      ctx.textAlign = 'center'; ctx.fillStyle = u.c; ctx.fillText(u.t, u.x, u.y);
    }
    ctx.globalAlpha = 1;
    if (flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + flash.toFixed(2) + ')'; ctx.fillRect(0,0,W,H); }
    ctx.restore();
  }

  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`;
}

export function downloadSingleHtmlFile(): void {
  const html = buildSingleHtmlContent();
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cat-run.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
