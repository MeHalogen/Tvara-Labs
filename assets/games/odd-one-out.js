/* ══════════════════════════════════════════
   Tvara — Odd One Out (UI)
   ══════════════════════════════════════════ */
import { makeRound } from './odd-one-out-engine.js';
import { makeRng, track, shareText, fmtClock } from '../js/puzzle-kit.js';
import { createDrill, quickStart } from '../js/drill-kit.js';

const GAME = 'odd-one-out';
const BEST_KEY = 'tf_oo_best';
const TYPE = { numbers: 'Numbers', pairs: 'Number pairs', letters: 'Letter groups', words: 'Words' };
const dk = createDrill(GAME);
const $ = (id) => document.getElementById(id);
const S = { qs: [], idx: 0, results: [], t0: 0, clock: null, answered: false, auto: null };

function show(id) {
  ['pz-intro', 'pz-play', 'pz-result'].forEach((s) => $(s).classList.toggle('active', s === id));
  window.scrollTo(0, 0);
}

function start() {
  S.qs = makeRound(makeRng(Date.now() ^ Math.floor(Math.random() * 1e9)), 10);
  S.idx = 0;
  S.results = [];
  S.t0 = Date.now();
  clearInterval(S.clock);
  S.clock = setInterval(() => { $('pz-clock').textContent = fmtClock(Date.now() - S.t0); }, 500);
  dk.begin();
  show('pz-play');
  renderQ();
}

function renderDots() {
  $('oo-dots').innerHTML = S.qs.map((_, i) => `<span class="${S.results[i] === true ? 'ok' : S.results[i] === false ? 'bad' : i === S.idx ? 'now' : ''}"></span>`).join('');
}

function renderQ() {
  const q = S.qs[S.idx];
  S.answered = false;
  clearTimeout(S.auto);
  $('oo-type').textContent = TYPE[q.type];
  $('oo-progress').textContent = `${S.idx + 1} / ${S.qs.length}`;
  renderDots();
  const box = $('oo-options');
  box.innerHTML = '';
  q.items.forEach((it, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'oo-opt' + (q.type === 'letters' ? ' letters' : '');
    b.innerHTML = `<small>${i + 1}</small>`;
    b.append(document.createTextNode(it));
    b.addEventListener('click', () => answer(i, b));
    box.appendChild(b);
  });
  $('oo-next-wrap').hidden = true;
  dk.hideWhy();
  dk.ask();
}

function answer(i, btn) {
  if (S.answered) return;
  S.answered = true;
  const q = S.qs[S.idx];
  const ok = i === q.answer;
  S.results.push(ok);
  dk.item({ q: q.items.join(' · '), a: q.items[q.answer], given: q.items[i], ok, kind: q.type, why: q.why });
  document.querySelectorAll('.oo-opt').forEach((b, j) => {
    b.disabled = true;
    if (j === q.answer) b.classList.add('correct');
  });
  if (!ok) btn.classList.add('wrong');
  renderDots();
  dk.showWhy($('oo-options'), { ok, text: q.why, label: ok ? 'Why' : 'The odd one' });
  $('oo-next').textContent = S.idx + 1 < S.qs.length ? 'Next →' : 'See your result →';
  $('oo-next-wrap').hidden = false;
  // right answers move on by themselves after a moment to read the reason
  if (ok) S.auto = setTimeout(next, 2200);
  else setTimeout(() => $('oo-next').focus({ preventScroll: true }), 50);
}

function next() {
  clearTimeout(S.auto);
  if (S.idx + 1 < S.qs.length) { S.idx++; renderQ(); } else finish();
}

function finish() {
  clearInterval(S.clock);
  const ms = Date.now() - S.t0;
  const right = S.results.filter(Boolean).length;
  const total = S.results.length;
  const prev = parseInt(localStorage.getItem(BEST_KEY) || '0', 10);
  const isBest = right > prev;
  if (isBest) localStorage.setItem(BEST_KEY, String(right));
  $('pz-r-emoji').textContent = right === total ? '🏆' : right >= 7 ? '🔎' : '📘';
  $('pz-r-title').textContent = `${right} of ${total} right`;
  $('pz-r-sub').textContent = `${fmtClock(ms)}${isBest && prev ? ' · new best!' : ''}`;
  $('oo-grid').textContent = S.results.map((r) => (r ? '🟩' : '🟥')).join('');
  $('pz-share').onclick = () => shareText(`Odd One Out on Tvara 🔎\n${S.results.map((r) => (r ? '🟩' : '🟥')).join('')} ${right}/${total} in ${fmtClock(ms)}\nCan you beat me? tvaralabs.in/games/odd-one-out/`, 'Odd One Out', GAME);
  dk.finish({
    score: right,
    scoreLabel: 'right of 10',
    prevBest: prev,
    best: Math.max(prev, right),
    isBest: isBest && prev > 0,
    container: $('pz-result'),
    before: $('pz-again'),
  });
  track('puzzle_solve', { game: GAME, right, total, seconds: Math.round(ms / 1000) });
  show('pz-result');
}

document.addEventListener('DOMContentLoaded', () => {
  const best = parseInt(localStorage.getItem(BEST_KEY) || '0', 10);
  if (best) $('oo-best').textContent = `🏆 Your best: ${best}/10`;
  $('pz-daily-btn').addEventListener('click', start);
  $('pz-again').addEventListener('click', start);
  $('pz-home').addEventListener('click', () => { location.href = '/'; });
  $('oo-next').addEventListener('click', next);
  document.addEventListener('keydown', (e) => {
    if (!$('pz-play').classList.contains('active')) return;
    if (S.answered) { if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') next(); return; }
    const i = ['1', '2', '3', '4'].indexOf(e.key);
    if (i >= 0) document.querySelectorAll('.oo-opt')[i]?.click();
  });
  quickStart(start, { preplayId: 'pz-intro' });
});

export { S as _state };
