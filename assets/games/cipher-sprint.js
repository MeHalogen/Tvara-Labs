/* ══════════════════════════════════════════
   Tvara — Cipher Sprint (UI)
   ══════════════════════════════════════════ */
import { makeSet, makeQuestion } from './cipher-sprint-engine.js';
import { istDate, dayNumber, makeRng, dailyStore, track, shareText, whatsappLink, fmtClock } from '../js/puzzle-kit.js';
import { createDrill, quickStart } from '../js/drill-kit.js';

const GAME = 'cipher-sprint';
const LAUNCH = '2026-12-24';
const store = dailyStore(GAME);
const dk = createDrill(GAME);
const $ = (id) => document.getElementById(id);

const S = { mode: 'daily', qs: [], message: '', idx: 0, results: [], t0: 0, clock: null, level: 2, answered: false };

function show(id) {
  ['pz-intro', 'pz-play', 'pz-result'].forEach((s) => $(s).classList.toggle('active', s === id));
  window.scrollTo(0, 0);
}

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function start(mode) {
  if (mode === 'daily' && store.today()) mode = 'practice';
  S.mode = mode;
  if (mode === 'daily') {
    const set = makeSet(makeRng(`${GAME}-${istDate()}`));
    S.qs = set.questions;
    S.message = set.message;
  } else {
    const rng = makeRng(Date.now() ^ Math.floor(Math.random() * 1e9));
    S.qs = Array.from({ length: 8 }, (_, i) => makeQuestion(rng, S.level, i % 2 ? 'decode' : 'encode'));
    S.message = '';
  }
  S.idx = 0;
  S.results = [];
  S.t0 = Date.now();
  clearInterval(S.clock);
  S.clock = setInterval(() => { $('pz-clock').textContent = fmtClock(Date.now() - S.t0); }, 500);
  $('pz-mode').textContent = mode === 'daily' ? `Daily #${dayNumber(istDate(), LAUNCH)}` : `Practice · ${['', 'Easy', 'Medium', 'Hard'][S.level]}`;
  $('cs-secret').style.display = S.message ? '' : 'none';
  dk.begin();
  track('puzzle_start', { game: GAME, mode });
  show('pz-play');
  renderAlpha();
  renderQ();
}

function renderAlpha() {
  const el = $('cs-alpha');
  if (el.childElementCount) return;
  el.innerHTML = Array.from({ length: 26 }, (_, i) => `<div>${String.fromCharCode(65 + i)}<small>${i + 1}</small></div>`).join('');
}

function renderSecret(target) {
  target.innerHTML = [...S.message].map((ch, i) => {
    const r = S.results[i];
    const cls = r === true ? 'ok' : r === false ? 'bad' : (i === S.idx && target.id === 'cs-secret' ? 'next' : '');
    return `<span class="${cls}">${r === undefined && target.id === 'cs-secret' ? '' : ch}</span>`;
  }).join('');
}

function renderQ() {
  const q = S.qs[S.idx];
  S.answered = false;
  $('cs-progress').textContent = `${S.idx + 1} / ${S.qs.length}`;
  if (S.message) renderSecret($('cs-secret'));
  // highlight the codes in the prompt
  $('cs-prompt').innerHTML = esc(q.prompt).replace(/\b([A-Z]{3,}|\d+(?:-\d+)+)\b/g, '<code>$1</code>');
  const box = $('cs-options');
  box.innerHTML = '';
  q.options.forEach((o) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cs-opt';
    b.textContent = o;
    b.addEventListener('click', () => answer(o, b));
    box.appendChild(b);
  });
  $('cs-feedback').hidden = true;
  dk.ask();
}

function answer(o, btn) {
  if (S.answered) return;
  S.answered = true;
  const q = S.qs[S.idx];
  const ok = o === q.answer;
  S.results.push(ok);
  dk.item({ q: q.prompt, a: q.answer, given: o, ok, kind: q.rule, why: q.why });
  document.querySelectorAll('.cs-opt').forEach((b) => {
    b.disabled = true;
    if (b.textContent === q.answer) b.classList.add('correct');
  });
  if (!ok) btn.classList.add('wrong');
  if (S.message) renderSecret($('cs-secret'));
  $('cs-why').innerHTML = `<li><b>${ok ? 'Cracked.' : `Answer: ${esc(q.answer)}.`}</b> ${esc(q.why)}</li>`;
  $('cs-next').textContent = S.idx + 1 < S.qs.length ? 'Next code →' : 'See your result →';
  $('cs-feedback').hidden = false;
  setTimeout(() => $('cs-next').focus({ preventScroll: false }), 50);
}

function next() {
  if (S.idx + 1 < S.qs.length) { S.idx++; renderQ(); } else finish();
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
  $('pz-r-emoji').textContent = right === total ? '🏆' : '🔐';
  $('pz-r-title').textContent = daily ? (right === total ? `You cracked ${S.message}!` : `The secret word was ${S.message}`) : `${right} of ${total} cracked`;
  $('pz-r-sub').textContent = `${right}/${total} codes · ${fmtClock(ms)}`;
  const fin = $('cs-final');
  fin.style.display = daily ? '' : 'none';
  if (daily) renderSecret(fin);
  const row = $('pz-share-row');
  if (daily) {
    const grid = S.results.map((r) => (r ? '🟩' : '🟥')).join('');
    const text = `Cipher Sprint #${num} 🔐\n${grid} ${right}/${total} in ${fmtClock(ms)}\nCrack today's secret word: tvaralabs.in/games/cipher-sprint/`;
    row.style.display = '';
    $('pz-share').onclick = () => shareText(text, 'Cipher Sprint', GAME);
    $('pz-wa').href = whatsappLink(text);
    $('pz-wa').onclick = () => track('puzzle_share', { game: GAME, method: 'whatsapp' });
  } else row.style.display = 'none';
  dk.finish({
    score: right,
    scoreLabel: 'codes cracked',
    prevBest: 0,
    best: right,
    isBest: false,
    container: $('pz-result'),
    before: $('pz-again'),
    stats: [
      { label: 'Cracked', value: `${right}/${total}` },
      { label: 'Time', value: fmtClock(ms) },
      { label: 'Per code', value: Math.round(ms / 1000 / total) + 's' },
    ],
  });
  show('pz-result');
}

function renderIntro() {
  $('pz-num').textContent = `· #${dayNumber(istDate(), LAUNCH)}`;
  const today = store.today();
  const streak = store.streak();
  if (today) {
    $('pz-daily-btn').textContent = 'Practice eight more';
    $('pz-streak').textContent = `Today: ${today.right}/${today.total} in ${fmtClock(today.ms)}${streak > 1 ? ` · ${streak}-day streak 🔥` : ''}. A new code opens at midnight.`;
  } else if (streak > 0) $('pz-streak').textContent = `${streak}-day streak 🔥 Keep it going today.`;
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
  $('cs-next').addEventListener('click', next);
  document.addEventListener('keydown', (e) => {
    if (!$('pz-play').classList.contains('active') || S.answered) return;
    const i = ['1', '2', '3', '4'].indexOf(e.key);
    if (i >= 0) { const b = document.querySelectorAll('.cs-opt')[i]; if (b) b.click(); }
  });
  quickStart(() => start('daily'), { preplayId: 'pz-intro' });
});

export { S as _state };
