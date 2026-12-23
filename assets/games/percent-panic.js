/* ══════════════════════════════════════════
   Tvara — Percent Panic
   One wrong answer ends the run.
   ══════════════════════════════════════════ */

import { createDrill, quickStart } from '../js/drill-kit.js';

const LS_KEY = 'tf_pc_best';
const dk = createDrill('percent-panic');

const state = {
  running: false,
  streak: 0,
  best: 0,
  t0: 0,
  timer: null,
  current: null,
};

function getBest() { return parseInt(localStorage.getItem(LS_KEY) || '0', 10); }
function saveBest(n) { if (n > getBest()) localStorage.setItem(LS_KEY, String(n)); }

function toast(msg, dur = 1800) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('show'), dur);
}

function show(id) {
  document.getElementById('pc-preplay').style.display = id === 'pre' ? '' : 'none';
  document.getElementById('pc-game').style.display = id === 'game' ? '' : 'none';
  document.getElementById('pc-gameover').style.display = id === 'over' ? '' : 'none';
}

function randInt(a, b) { return Math.floor(Math.random() * (b - a + 1)) + a; }
function pick(arr) { return arr[randInt(0, arr.length - 1)]; }
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = randInt(0, i); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Round away float noise; show at most 2 decimals, no trailing zeros
function clean(x) { return Math.round(x * 100) / 100; }
function fmt(x) { return String(clean(x)); }
function oneDecimal(x) { return Math.abs(Math.round(x * 10) - x * 10) < 1e-9; }

const FRACTION = {
  5:    (n) => `5% is half of 10%: 10% of ${n} is ${fmt(n / 10)}, half of that is ${fmt(n / 20)}.`,
  10:   (n) => `10% means divide by 10: ${n} ÷ 10 = ${fmt(n / 10)}.`,
  12.5: (n) => `12.5% = 1/8, so ${n} ÷ 8 = ${fmt(n / 8)}.`,
  15:   (n) => `15% = 10% + 5%: ${fmt(n / 10)} + ${fmt(n / 20)} = ${fmt(n * 0.15)}.`,
  20:   (n) => `20% = 1/5, so ${n} ÷ 5 = ${fmt(n / 5)}.`,
  25:   (n) => `25% = 1/4, so ${n} ÷ 4 = ${fmt(n / 4)}.`,
  30:   (n) => `30% = 3 × 10%: 3 × ${fmt(n / 10)} = ${fmt(n * 0.3)}.`,
  35:   (n) => `35% = 25% + 10%: ${fmt(n / 4)} + ${fmt(n / 10)} = ${fmt(n * 0.35)}.`,
  40:   (n) => `40% = 2/5: ${n} ÷ 5 = ${fmt(n / 5)}, × 2 = ${fmt(n * 0.4)}.`,
  50:   (n) => `50% is half: ${n} ÷ 2 = ${fmt(n / 2)}.`,
  60:   (n) => `60% = 3/5: ${n} ÷ 5 = ${fmt(n / 5)}, × 3 = ${fmt(n * 0.6)}.`,
  75:   (n) => `75% = 3/4: ${n} ÷ 4 = ${fmt(n / 4)}, × 3 = ${fmt(n * 0.75)}.`,
};
const NICE = [5, 10, 12.5, 15, 20, 25, 30, 35, 40, 50, 60, 75];

function pickBase() {
  const bases = [40, 50, 60, 80, 100, 120, 150, 160, 200, 240, 250, 300, 320, 400, 500, 600, 800, 1000];
  if (Math.random() < 0.7) return pick(bases);
  return 4 * randInt(5, 225); // 20..900, multiples of 4 keep answers tidy
}

// Each builder returns { prompt, answer, secs, kind, why, distractors[] }
const BUILDERS = [
  { w: 0.40, make() {
    // p% of N
    let p, n, ans, guard = 0;
    do { p = pick(NICE); n = pickBase(); ans = clean(p * n / 100); } while (!oneDecimal(ans) && guard++ < 50);
    const d = [p + 5, p - 5, p + 10, p - 10].filter((q) => q > 0).map((q) => clean(q * n / 100));
    d.push(clean(ans * 2), clean(ans / 2));
    return { prompt: `${p}% of ${n} = ?`, answer: ans, secs: 6.5, kind: 'percent-of', why: FRACTION[p](n), distractors: d };
  } },
  { w: 0.22, make() {
    // After discount
    const p = pick([10, 15, 20, 25, 30, 40, 50]);
    const n = pick([200, 240, 300, 400, 500, 800, 1000]);
    const ans = clean(n * (100 - p) / 100);
    return {
      prompt: `${n} after ${p}% off = ?`, answer: ans, secs: 6.5, kind: 'discount',
      why: `${p}% off means you pay ${100 - p}%. ${p}% of ${n} is ${fmt(n * p / 100)}, so ${n} − ${fmt(n * p / 100)} = ${fmt(ans)}.`,
      distractors: [clean(n * p / 100), clean(n * (100 - p - 5) / 100), clean(n * (100 - p + 5) / 100), n - p],
    };
  } },
  { w: 0.16, make() {
    // Increase by %
    const p = pick([5, 10, 12.5, 15, 20, 25]);
    const n = pick([80, 100, 120, 160, 200, 240, 400]);
    const ans = clean(n * (100 + p) / 100);
    return {
      prompt: `${n} increased by ${p}% = ?`, answer: ans, secs: 6.5, kind: 'increase',
      why: `${p}% of ${n} is ${fmt(n * p / 100)}, so ${n} + ${fmt(n * p / 100)} = ${fmt(ans)}.`,
      distractors: [clean(n * (100 - p) / 100), clean(n * (100 + p + 5) / 100), n + p, clean(n * (100 + 2 * p) / 100)],
    };
  } },
  { w: 0.14, make() {
    // What percent of X is Y?
    const p = pick([5, 10, 12.5, 20, 25, 40, 50, 60, 75]);
    const x = pick([40, 80, 120, 160, 200, 240, 320, 400, 480]);
    const y = clean(x * p / 100);
    const frac = { 5: '1/20', 10: '1/10', 12.5: '1/8', 20: '1/5', 25: '1/4', 40: '2/5', 50: '1/2', 60: '3/5', 75: '3/4' }[p];
    return {
      prompt: `${fmt(y)} is what % of ${x}?`, answer: p, secs: 8, kind: 'what-percent', unit: '%',
      why: `${fmt(y)} ÷ ${x} = ${frac}, and ${frac} = ${p}%.`,
      distractors: NICE.filter((q) => q !== p),
    };
  } },
  { w: 0.08, make() {
    // Successive change (CAT favourite)
    const pairs = [[10, 10], [20, -20], [10, -10], [25, -20], [50, -50], [20, 10], [20, 20], [30, -30], [25, 20], [-10, -10], [50, -20]];
    const [a, b] = pick(pairs);
    const net = clean(a + b + a * b / 100);
    const sgn = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v));
    const word = (v) => (v >= 0 ? `up ${v}%` : `down ${-v}%`);
    return {
      prompt: `A price goes ${word(a)}, then ${word(b)}. Net change?`, answer: net, secs: 10, kind: 'successive', unit: '%', signed: true,
      why: `Net % = a + b + (a × b)/100 = ${sgn(a)} ${sgn(b)} ${sgn(a * b / 100)} = ${sgn(net)}%. Changes multiply, they don't simply add.`,
      distractors: [clean(a + b), clean(a + b - a * b / 100), clean(-(a + b + a * b / 100)), clean(a + b + 2 * a * b / 100)],
    };
  } },
];

function buildQuestion() {
  let r = Math.random(), b = BUILDERS[0];
  for (const x of BUILDERS) { if (r < x.w) { b = x; break; } r -= x.w; }
  const q = b.make();
  q.fmt = (v) => {
    const s = q.signed ? ((v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v))) : fmt(v);
    return q.unit ? s + q.unit : s;
  };
  return q;
}

function buildOptions(q) {
  const answer = q.answer;
  const used = new Set([String(answer)]);
  const opts = [answer];
  const ok = (v) => Number.isFinite(v) && (q.signed || v > 0) && oneDecimal(v) && !used.has(String(v));
  for (const v of shuffle(q.distractors.map(clean))) {
    if (opts.length >= 4) break;
    if (ok(v)) { used.add(String(v)); opts.push(v); }
  }
  // Fill any gap with near values on the same step as the answer
  const step = q.unit ? 5 : Math.max(1, Math.round(Math.abs(answer) * 0.05));
  let k = 1;
  while (opts.length < 4 && k < 40) {
    const v = clean(answer + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step);
    if (ok(v)) { used.add(String(v)); opts.push(v); }
    k++;
  }
  return shuffle(opts);
}

function setInline(kind, msg) {
  const el = document.getElementById('pc-inline');
  if (!el) return;
  el.className = 'pc-inline' + (kind === 'good' ? ' good' : kind === 'bad' ? ' bad' : '');
  el.textContent = msg || '';
}

function lockOptions(disabled) {
  document.querySelectorAll('.pc-opt').forEach((b) => { b.disabled = !!disabled; });
}

function renderBest() {
  const best = getBest();
  const el = document.getElementById('pc-best');
  if (el) el.textContent = best > 0 ? best : '—';
}

function renderStreak() {
  const s = document.getElementById('pc-streak');
  if (s) s.textContent = String(state.streak);
}

function next() {
  state.current = buildQuestion();
  const qEl = document.getElementById('pc-question');
  const oEl = document.getElementById('pc-options');
  if (qEl) qEl.textContent = state.current.prompt;
  if (oEl) oEl.innerHTML = '';

  const opts = buildOptions(state.current);
  opts.forEach((v) => {
    const btn = document.createElement('button');
    btn.className = 'pc-opt';
    btn.textContent = state.current.fmt(v);
    btn.dataset.val = String(v);
    btn.addEventListener('click', () => choose(Number(v)));
    oEl.appendChild(btn);
  });

  setInline('', '');
  startTimer();
  dk.ask();
}

function startTimer() {
  const bar = document.getElementById('pc-timer-bar');
  clearInterval(state.timer);
  state.t0 = performance.now();

  state.timer = setInterval(() => {
    const elapsed = (performance.now() - state.t0) / 1000;
    const total = state.current.secs || 6.5;
    const left = Math.max(0, total - elapsed);
    if (bar) bar.style.width = (left / total * 100) + '%';
    if (left <= 0) {
      clearInterval(state.timer);
      fail(null);
    }
  }, 80);
}

function choose(v) {
  if (!state.running) return;
  clearInterval(state.timer);
  lockOptions(true);

  const q = state.current;
  const ans = Number(q.answer);
  const ok = Math.abs(v - ans) < 1e-9;
  if (ok) {
    dk.item({ q: q.prompt, a: q.fmt(ans), given: q.fmt(v), ok: true, kind: q.kind, why: q.why });
    state.streak += 1;
    renderStreak();
    dk.showWhy(document.getElementById('pc-options'), { ok: true, text: q.why, label: 'Shortcut' });
    setTimeout(() => {
      lockOptions(false);
      next();
    }, 420);
  } else {
    fail(v);
  }
}

async function fail(given) {
  if (!state.running) return;
  state.running = false;
  clearInterval(state.timer);
  lockOptions(true);
  const q = state.current;
  dk.item({ q: q.prompt, a: q.fmt(q.answer), given: given === null ? null : q.fmt(given), ok: false, kind: q.kind, why: q.why });
  document.querySelectorAll('.pc-opt').forEach((b) => {
    if (Math.abs(Number(b.dataset.val) - q.answer) < 1e-9) b.classList.add('correct');
    else if (given !== null && Math.abs(Number(b.dataset.val) - given) < 1e-9) b.classList.add('wrong');
  });
  await new Promise((r) => setTimeout(r, 450));
  await dk.pause({
    title: given === null ? "Time's up" : 'Not quite',
    lines: [
      { cls: 'q', text: q.prompt },
      { cls: 'bad', text: given === null ? 'No answer in time.' : `You picked ${q.fmt(given)}.` },
      { cls: 'ok', text: `Answer: ${q.fmt(q.answer)}` },
      { cls: 'why', label: 'Shortcut', text: q.why },
    ],
  });

  const streak = state.streak;
  const prevBest = getBest();
  const isBest = streak > prevBest;
  saveBest(streak);

  const fs = document.getElementById('pc-final-streak');
  const best = document.getElementById('pc-best-display');
  const beat = document.getElementById('pc-beat-best');
  if (fs) fs.textContent = String(streak);
  if (best) best.textContent = String(Math.max(streak, prevBest));
  if (beat) beat.textContent = isBest ? '🎉 New Personal Best!' : '';

  show('over');
  renderBest();
  dk.finish({
    score: streak,
    scoreLabel: 'streak',
    prevBest,
    best: Math.max(prevBest, streak),
    isBest,
    container: document.getElementById('pc-gameover'),
    before: document.getElementById('pc-share-btn'),
  });
}

function start() {
  state.running = true;
  state.streak = 0;
  renderStreak();
  dk.begin();
  show('game');
  next();
}

function share() {
  const streak = state.streak;
  const text = `I hit a ${streak} streak on Percent Panic (Tvara). Try it: tvaralabs.in`;
  if (navigator.share) {
    navigator.share({ title: 'Percent Panic — Tvara', text, url: 'https://tvaralabs.in' }).catch(() => {});
  } else {
    navigator.clipboard.writeText(text).then(() => toast('Copied share text.')).catch(() => toast('Copy failed.'));
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderBest();
  show('pre');

  const play = document.getElementById('pc-play-btn');
  const retry = document.getElementById('pc-restart-btn');
  const menu = document.getElementById('pc-menu-btn');
  const shareBtn = document.getElementById('pc-share-btn');

  if (play) play.addEventListener('click', start);
  if (retry) retry.addEventListener('click', start);
  if (menu) menu.addEventListener('click', () => { location.href = '/'; });
  if (shareBtn) shareBtn.addEventListener('click', share);
  quickStart(start, { preplayId: 'pc-preplay' });
});

