/* ══════════════════════════════════════════
   Tvara — Daily Tvara
   One shared 90-second aptitude challenge per day (IST).
   Same 10 questions for everyone, generated from the date.
   ══════════════════════════════════════════ */

import { hashStr, mulberry32, makeGen } from './qgen.js';
import { startSession } from './progress/track.js';

const LAUNCH = '2026-12-24';          // Daily Tvara #1
const TOTAL_SECONDS = 90;
const NUM_Q = 10;
const STORE_KEY = 'tvara_daily';
const SITE = 'tvaralabs.in/daily';

/* ── Date helpers (IST) ── */
function istDate(offsetDays = 0) {
  const ms = Date.now() + 5.5 * 3600 * 1000 + offsetDays * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}
function dayNumber(dateStr) {
  const a = Date.parse(LAUNCH + 'T00:00:00Z');
  const b = Date.parse(dateStr + 'T00:00:00Z');
  return Math.floor((b - a) / 86400000) + 1;
}
function msToNextIST() {
  const nowIst = Date.now() + 5.5 * 3600 * 1000;
  const next = Math.floor(nowIst / 86400000 + 1) * 86400000;
  return next - nowIst;
}

function buildPuzzle(dateStr) {
  const rnd = mulberry32(hashStr('tvara-daily-' + dateStr));
  const { gens, shuffle } = makeGen(rnd);
  const order = shuffle(Object.keys(gens)).slice(0, NUM_Q);
  return order.map((k) => gens[k]());
}

/* ── Storage ── */
function load() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch (_) { return {}; }
}
function save(d) { try { localStorage.setItem(STORE_KEY, JSON.stringify(d)); } catch (_) {} }

function track(name, params) {
  try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (_) {}
}

/* ── UI ── */
const $ = (id) => document.getElementById(id);
const today = istDate();
const num = dayNumber(today);
const puzzle = buildPuzzle(today);

let idx = 0, results = [], timeLeft = TOTAL_SECONDS, timerId = null, startedAt = 0;
let tracker = null, qShownAt = 0;

function show(screen) {
  ['dt-intro', 'dt-play', 'dt-result'].forEach((s) => $(s).classList.toggle('active', s === screen));
}

function renderIntro() {
  const d = load();
  $('dt-num').textContent = '#' + num;
  $('dt-date').textContent = new Date(today + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  $('dt-streak-intro').textContent = currentStreak(d);
  if (d.history && d.history[today]) { renderResult(d.history[today], false); return; }
  show('dt-intro');
}

function currentStreak(d) {
  if (!d.lastDate) return 0;
  if (d.lastDate === today || d.lastDate === istDate(-1)) return d.streak || 0;
  return 0;
}

function start() {
  idx = 0; results = []; timeLeft = TOTAL_SECONDS; startedAt = Date.now();
  tracker = startSession({ source: 'daily', activity: 'daily', dailyDate: today });
  show('dt-play');
  renderQ();
  tick();
  timerId = setInterval(tick, 250);
  track('daily_start', { daily_number: num });
}

function tick() {
  const elapsed = (Date.now() - startedAt) / 1000;
  timeLeft = Math.max(0, TOTAL_SECONDS - elapsed);
  $('dt-time').textContent = Math.ceil(timeLeft) + 's';
  $('dt-bar').style.width = (timeLeft / TOTAL_SECONDS) * 100 + '%';
  $('dt-bar').classList.toggle('dt-bar-low', timeLeft <= 15);
  if (timeLeft <= 0) finish();
}

function renderQ() {
  const q = puzzle[idx];
  $('dt-qnum').textContent = `${idx + 1} / ${NUM_Q}`;
  $('dt-topic').textContent = q.topic;
  $('dt-q').textContent = q.q;
  qShownAt = performance.now();
  const box = $('dt-opts');
  box.innerHTML = '';
  q.opts.forEach((o) => {
    const b = document.createElement('button');
    b.className = 'dt-opt';
    b.textContent = typeof o === 'number' && !Number.isInteger(o) ? o.toFixed(1) : o;
    b.addEventListener('click', () => answer(o, b));
    box.appendChild(b);
  });
}

function answer(o, btn) {
  if (timerId === null) return;
  const q = puzzle[idx];
  const ok = o === q.ans;
  results.push(ok ? 1 : 0);
  if (tracker) tracker.answer({ topic: q.topic, question: q.q, given: o, expected: q.ans, correct: ok, timeMs: performance.now() - qShownAt });
  btn.classList.add(ok ? 'dt-ok' : 'dt-bad');
  [...$('dt-opts').children].forEach((c) => (c.disabled = true));
  setTimeout(() => {
    idx++;
    if (idx >= NUM_Q) finish(); else renderQ();
  }, 260);
}

function finish() {
  if (timerId === null) return;
  clearInterval(timerId); timerId = null;
  while (results.length < NUM_Q) results.push(-1); // unanswered
  const used = Math.min(TOTAL_SECONDS, Math.round((Date.now() - startedAt) / 1000));
  const score = results.filter((r) => r === 1).length;
  if (tracker) { tracker.end({ score, durationMs: used * 1000 }); tracker = null; }
  const d = load();
  d.history = d.history || {};
  const entry = { score, used, grid: results };
  d.history[today] = entry;
  d.streak = d.lastDate === istDate(-1) ? (d.streak || 0) + 1 : (d.lastDate === today ? d.streak || 1 : 1);
  d.lastDate = today;
  d.best = Math.max(d.best || 0, score);
  // keep the last 60 days only
  const keys = Object.keys(d.history).sort();
  while (keys.length > 60) delete d.history[keys.shift()];
  save(d);
  track('daily_finish', { daily_number: num, score, seconds: used });
  renderResult(entry, true);
}

function gridEmoji(grid) {
  return grid.map((r) => (r === 1 ? '🟩' : r === 0 ? '🟥' : '⬜')).join('');
}

function shareText(entry, streak) {
  return `Daily Tvara #${num} ⚡ ${entry.score}/${NUM_Q} in ${entry.used}s\n${gridEmoji(entry.grid)}\n🔥 Streak ${streak}\n${SITE}`;
}

function renderResult(entry, fresh) {
  const d = load();
  const streak = currentStreak(d);
  show('dt-result');
  $('dt-r-num').textContent = '#' + num;
  $('dt-r-score').textContent = `${entry.score}/${NUM_Q}`;
  $('dt-r-time').textContent = `${entry.used}s`;
  $('dt-r-streak').textContent = streak;
  $('dt-r-grid').textContent = gridEmoji(entry.grid);
  $('dt-r-msg').textContent = entry.score >= 9 ? 'Lightning fast. Share it and dare your group.'
    : entry.score >= 7 ? 'Strong run. Can your friends beat it?'
    : entry.score >= 4 ? 'Good start. Come back tomorrow to get faster.'
    : 'Every expert started here. Tomorrow is a new one.';
  // explanations
  const ex = $('dt-explain');
  ex.innerHTML = '';
  puzzle.forEach((q, i) => {
    const row = document.createElement('details');
    row.className = 'dt-ex';
    const r = entry.grid[i];
    const s = document.createElement('summary');
    s.textContent = `${r === 1 ? '🟩' : r === 0 ? '🟥' : '⬜'} ${q.q}`;
    const p = document.createElement('p');
    p.textContent = `Answer: ${q.ans}. ${q.why}`;
    row.appendChild(s); row.appendChild(p); ex.appendChild(row);
  });
  updateCountdown();
  setInterval(updateCountdown, 1000);
}

function updateCountdown() {
  const ms = msToNextIST();
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
  $('dt-next').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

async function share() {
  const d = load();
  const entry = d.history && d.history[today];
  if (!entry) return;
  const text = shareText(entry, currentStreak(d));
  track('daily_share', { daily_number: num });
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
  } catch (_) { /* fall back to copy */ }
  try {
    await navigator.clipboard.writeText(text);
    const b = $('dt-share');
    b.textContent = '✓ Copied. Paste it in your group';
    b.classList.add('copied');
    setTimeout(() => { b.textContent = '↗ Share your result'; b.classList.remove('copied'); }, 2500);
  } catch (_) {
    window.prompt('Copy your result:', text);
  }
}

function whatsapp() {
  const d = load();
  const entry = d.history && d.history[today];
  if (!entry) return;
  track('daily_share', { daily_number: num, method: 'whatsapp' });
  window.open('https://wa.me/?text=' + encodeURIComponent(shareText(entry, currentStreak(d))), '_blank', 'noopener');
}

document.addEventListener('DOMContentLoaded', () => {
  $('dt-start').addEventListener('click', start);
  $('dt-share').addEventListener('click', share);
  $('dt-wa').addEventListener('click', whatsapp);
  renderIntro();
});

// Exposed for tests
if (typeof window !== 'undefined') window.__tvaraDaily = { buildPuzzle, dayNumber, istDate };
