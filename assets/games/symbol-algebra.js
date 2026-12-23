/* ══════════════════════════════════════════
   Tvara — Symbol Algebra (UI)
   ══════════════════════════════════════════ */
import { generate, tokensText, SETS } from './symbol-algebra-engine.js';
import { istDate, dayNumber, makeRng, dailyStore, track, shareText, whatsappLink, fmtClock, hashStr } from '../js/puzzle-kit.js';
import { createDrill, quickStart } from '../js/drill-kit.js';

const GAME = 'symbol-algebra';
const LAUNCH = '2026-12-24';
const LEVEL_NAME = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };
const store = dailyStore(GAME);
const dk = createDrill(GAME);
const $ = (id) => document.getElementById(id);

const S = { mode: 'daily', puzzles: [], idx: 0, input: '', results: [], t0: 0, clock: null, level: 2, answered: false };

function show(id) {
  ['pz-intro', 'pz-play', 'pz-result'].forEach((s) => $(s).classList.toggle('active', s === id));
  window.scrollTo(0, 0);
}

function start(mode) {
  if (mode === 'daily' && store.today()) mode = 'practice';
  S.mode = mode;
  if (mode === 'daily') {
    const date = istDate();
    const rng = makeRng(`${GAME}-${date}`);
    const set = hashStr(date) % SETS.length;
    S.puzzles = [1, 2, 3].map((lvl) => generate(rng, lvl, set));
  } else {
    const rng = makeRng(Date.now() ^ Math.floor(Math.random() * 1e9));
    S.puzzles = Array.from({ length: 5 }, () => generate(rng, S.level));
  }
  S.idx = 0;
  S.results = [];
  S.t0 = Date.now();
  clearInterval(S.clock);
  S.clock = setInterval(() => { $('pz-clock').textContent = fmtClock(Date.now() - S.t0); }, 500);
  $('pz-mode').textContent = mode === 'daily' ? `Daily #${dayNumber(istDate(), LAUNCH)}` : `Practice · ${LEVEL_NAME[S.level]}`;
  dk.begin();
  track('puzzle_start', { game: GAME, mode });
  show('pz-play');
  renderPuzzle();
}

function rowHtml(tokens, set, right, question) {
  const parts = tokens.map((t) => (typeof t === 'object' ? `<span>${set[t.s]}</span>` : `<span class="sa-op">${t}</span>`)).join('');
  return `<div class="sa-row${question ? ' sa-question' : ''}">${parts}<span class="sa-eq">=</span><span class="sa-val">${right}</span></div>`;
}

function renderPuzzle() {
  const p = S.puzzles[S.idx];
  S.input = '';
  S.answered = false;
  $('sa-progress').textContent = `${S.idx + 1} / ${S.puzzles.length}`;
  $('sa-level').textContent = LEVEL_NAME[p.level];
  $('sa-rows').innerHTML = p.rows.map((r) => rowHtml(r.tokens, p.set, r.value)).join('') + rowHtml(p.question, p.set, '?', true);
  $('sa-feedback').hidden = true;
  $('sa-pad').removeAttribute('aria-disabled');
  renderInput();
  dk.ask();
}

function renderInput() {
  const el = $('sa-answer');
  el.className = 'sa-answer';
  el.textContent = S.input === '' ? '?' : S.input;
}

function key(k) {
  if (S.answered) return;
  if (k === 'del') S.input = S.input.slice(0, -1);
  else if (k === 'ok') return submit();
  else if (S.input.length < 4) S.input = (S.input === '0' ? '' : S.input) + k;
  renderInput();
}

function submit() {
  if (S.answered || S.input === '') return;
  S.answered = true;
  const p = S.puzzles[S.idx];
  const given = parseInt(S.input, 10);
  const ok = given === p.answer;
  S.results.push(ok);
  const why = p.steps.join(' ');
  dk.item({ q: `${tokensText(p.question, p.set)} = ?`, a: p.answer, given, ok, kind: `level-${p.level}`, why });
  const el = $('sa-answer');
  el.className = 'sa-answer ' + (ok ? 'ok' : 'bad');
  if (!ok) el.textContent = `${given} → ${p.answer}`;
  $('sa-pad').setAttribute('aria-disabled', 'true');
  const t = $('sa-fb-title');
  t.className = 'sa-fb-title ' + (ok ? 'ok' : 'bad');
  t.textContent = ok ? `Correct, it's ${p.answer}.` : `Not quite. The answer is ${p.answer}.`;
  $('sa-steps').innerHTML = p.steps.map((s) => `<li>${s}</li>`).join('');
  $('sa-next').textContent = S.idx + 1 < S.puzzles.length ? 'Next puzzle →' : 'See your result →';
  $('sa-feedback').hidden = false;
  setTimeout(() => $('sa-next').focus({ preventScroll: false }), 50);
}

function next() {
  if (S.idx + 1 < S.puzzles.length) { S.idx++; renderPuzzle(); }
  else finish();
}

function finish() {
  clearInterval(S.clock);
  const ms = Date.now() - S.t0;
  const right = S.results.filter(Boolean).length;
  const total = S.results.length;
  const daily = S.mode === 'daily';
  const num = dayNumber(istDate(), LAUNCH);
  if (daily) store.record({ right, total, ms, grid: S.results });
  track('puzzle_solve', { game: GAME, mode: S.mode, right, total, seconds: Math.round(ms / 1000) });
  $('pz-r-emoji').textContent = right === total ? '🏆' : right >= total / 2 ? '🧮' : '📘';
  $('pz-r-title').textContent = right === total ? 'Full marks!' : `${right} of ${total} right`;
  $('pz-r-sub').textContent = `${fmtClock(ms)} · ${daily ? 'today\'s three' : LEVEL_NAME[S.level] + ' practice'}`;
  $('sa-grid').textContent = S.results.map((r) => (r ? '🟩' : '🟥')).join('');
  const shareRow = $('pz-share-row');
  if (daily) {
    const set = S.puzzles[0].set;
    const text = `Symbol Algebra #${num} ${set.join('')}\n${S.results.map((r) => (r ? '🟩' : '🟥')).join('')} ${right}/${total} in ${fmtClock(ms)}\nCan you crack it? tvaralabs.in/games/symbol-algebra/`;
    shareRow.style.display = '';
    $('pz-share').onclick = () => shareText(text, 'Symbol Algebra', GAME);
    $('pz-wa').href = whatsappLink(text);
    $('pz-wa').onclick = () => track('puzzle_share', { game: GAME, method: 'whatsapp' });
  } else shareRow.style.display = 'none';

  const bestKey = 'tf_sa_best';
  const prev = parseInt(localStorage.getItem(bestKey) || '0', 10);
  const pct = Math.round((right / total) * 100);
  if (pct > prev) localStorage.setItem(bestKey, String(pct));
  dk.finish({
    score: right,
    scoreLabel: 'right answers',
    prevBest: prev,
    best: Math.max(prev, pct),
    isBest: false,
    container: $('pz-result'),
    before: $('pz-again'),
    stats: [
      { label: 'Right', value: `${right}/${total}` },
      { label: 'Time', value: fmtClock(ms) },
      { label: 'Per puzzle', value: Math.round(ms / 1000 / total) + 's' },
    ],
  });
  show('pz-result');
}

function renderIntro() {
  $('pz-num').textContent = `· #${dayNumber(istDate(), LAUNCH)}`;
  const today = store.today();
  const streak = store.streak();
  if (today) {
    $('pz-daily-btn').textContent = 'Practice five more';
    $('pz-streak').textContent = `Today: ${today.right}/${today.total} in ${fmtClock(today.ms)}${streak > 1 ? ` · ${streak}-day streak 🔥` : ''}. New puzzles at midnight.`;
  } else if (streak > 0) {
    $('pz-streak').textContent = `${streak}-day streak 🔥 Keep it going today.`;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderIntro();
  const g = $('pz-level');
  g.addEventListener('click', (e) => {
    const b = e.target.closest('.gs-pill'); if (!b) return;
    g.querySelectorAll('.gs-pill').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    S.level = parseInt(b.dataset.value, 10);
  });
  $('pz-daily-btn').addEventListener('click', () => start('daily'));
  $('pz-practice-btn').addEventListener('click', () => start('practice'));
  $('pz-again').addEventListener('click', () => start('practice'));
  $('pz-home').addEventListener('click', () => { location.href = '/'; });
  $('sa-next').addEventListener('click', next);
  $('sa-pad').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) key(b.dataset.k); });
  document.addEventListener('keydown', (e) => {
    if (!$('pz-play').classList.contains('active')) return;
    if (e.target && e.target.tagName === 'BUTTON' && e.key === 'Enter') return; // the button's own click handles it
    if (S.answered) { if (e.key === 'Enter') { e.preventDefault(); next(); } return; }
    if (/^[0-9]$/.test(e.key)) key(e.key);
    else if (e.key === 'Backspace') key('del');
    else if (e.key === 'Enter') { e.preventDefault(); key('ok'); }
  });
  quickStart(() => start('daily'), { preplayId: 'pz-intro' });
});

export { S as _state };
