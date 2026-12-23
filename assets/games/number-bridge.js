/* ══════════════════════════════════════════
   Tvara — Number Bridge (UI)
   ══════════════════════════════════════════ */
import { generate, solve, apply, stepText } from './number-bridge-engine.js';
import { istDate, dayNumber, makeRng, dailyStore, track, shareText, whatsappLink, fmtClock } from '../js/puzzle-kit.js';
import { createDrill, quickStart } from '../js/drill-kit.js';

const GAME = 'number-bridge';
const LAUNCH = '2026-12-24';
const LEVEL = { 2: 'Easy', 3: 'Medium', 4: 'Hard' };
const store = dailyStore(GAME);
const dk = createDrill(GAME);
const $ = (id) => document.getElementById(id);

const S = {
  mode: 'daily', puzzles: [], idx: 0, results: [], level: 3,
  tiles: [], history: [], sel: null, op: null, done: false, hints: 0, t0: 0, clock: null, qStart: 0,
};
let uid = 0;

function show(id) {
  ['pz-intro', 'pz-play', 'pz-result'].forEach((s) => $(s).classList.toggle('active', s === id));
  window.scrollTo(0, 0);
}

function start(mode) {
  if (mode === 'daily' && store.today()) mode = 'practice';
  S.mode = mode;
  if (mode === 'daily') {
    const rng = makeRng(`${GAME}-${istDate()}`);
    S.puzzles = [2, 3, 4].map((p) => generate(rng, p));
  } else {
    const rng = makeRng(Date.now() ^ Math.floor(Math.random() * 1e9));
    S.puzzles = Array.from({ length: 5 }, () => generate(rng, S.level));
  }
  S.idx = 0;
  S.results = [];
  S.t0 = Date.now();
  clearInterval(S.clock);
  S.clock = setInterval(() => { $('pz-clock').textContent = fmtClock(Date.now() - S.t0); }, 500);
  $('pz-mode').textContent = mode === 'daily' ? `Daily #${dayNumber(istDate(), LAUNCH)}` : `Practice · ${LEVEL[S.level]}`;
  dk.begin();
  track('puzzle_start', { game: GAME, mode });
  show('pz-play');
  loadPuzzle();
}

function loadPuzzle() {
  const p = S.puzzles[S.idx];
  S.tiles = p.tiles.map((v) => ({ id: uid++, v }));
  S.history = [];
  S.sel = null; S.op = null; S.done = false; S.hints = 0;
  S.qStart = Date.now();
  $('nb-progress').textContent = `${S.idx + 1} / ${S.puzzles.length}`;
  $('nb-target').textContent = p.target;
  $('nb-par').textContent = `Shortest route: ${p.par} steps`;
  $('nb-done').hidden = true;
  setFeedback('', '');
  render();
  dk.ask();
}

function setFeedback(cls, msg) {
  const f = $('nb-feedback');
  f.className = 'pz-feedback' + (cls ? ' ' + cls : '');
  f.textContent = msg;
}

function render(newId = null) {
  const p = S.puzzles[S.idx];
  const box = $('nb-tiles');
  box.innerHTML = '';
  S.tiles.forEach((t) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'nb-tile' + (S.sel === t.id ? ' sel' : '') + (t.id === newId ? ' new' : '') + (t.v === p.target && S.done ? ' hit' : '');
    b.textContent = t.v;
    b.disabled = S.done;
    b.addEventListener('click', () => tapTile(t.id));
    box.appendChild(b);
  });
  document.querySelectorAll('#nb-ops button').forEach((b) => {
    b.classList.toggle('sel', b.dataset.op === S.op);
    b.disabled = S.done || S.sel === null;
  });
  $('nb-steps').innerHTML = S.history.map((h) => `<li>${stepText(h.step)}</li>`).join('');
  $('nb-undo').disabled = S.done || !S.history.length;
  $('nb-hint').disabled = S.done;
  $('nb-giveup').disabled = S.done;
}

function tapTile(id) {
  if (S.done) return;
  if (S.sel === null || S.op === null) {
    S.sel = S.sel === id ? null : id;
    S.op = null;
    return render();
  }
  if (id === S.sel) { S.sel = null; S.op = null; return render(); }
  const a = S.tiles.find((t) => t.id === S.sel);
  const b = S.tiles.find((t) => t.id === id);
  const r = apply(a.v, S.op, b.v);
  if (r === null) {
    setFeedback('bad', S.op === '÷' ? `${a.v} ÷ ${b.v} isn't a whole number.` : `${a.v} − ${b.v} would go below zero. Try the other way round.`);
    S.op = null;
    return render();
  }
  const step = { a: a.v, op: S.op, b: b.v, r };
  S.history.push({ step, tiles: S.tiles.map((t) => ({ ...t })) });
  const nt = { id: uid++, v: r };
  S.tiles = S.tiles.filter((t) => t.id !== a.id && t.id !== b.id);
  S.tiles.push(nt);
  S.sel = null;
  S.op = null;
  setFeedback('', '');
  if (r === S.puzzles[S.idx].target) return solved(nt.id);
  render(nt.id);
}

function undo() {
  if (S.done || !S.history.length) return;
  const h = S.history.pop();
  S.tiles = h.tiles;
  S.sel = null; S.op = null;
  setFeedback('', '');
  render();
}

function hint() {
  if (S.done) return;
  const p = S.puzzles[S.idx];
  const sol = solve(S.tiles.map((t) => t.v), p.target, 5);
  S.hints++;
  track('puzzle_hint', { game: GAME });
  if (!sol) { setFeedback('bad', 'No route from here. Undo a step or two.'); return; }
  setFeedback('ok', `Try ${sol[0].a} ${sol[0].op} ${sol[0].b} next.`);
}

function finishTarget(ok, overPar) {
  const p = S.puzzles[S.idx];
  S.done = true;
  S.results.push(ok ? (overPar ? 'over' : 'par') : 'miss');
  const used = S.history.map((h) => stepText(h.step)).join(', ');
  dk.item({
    q: `Make ${p.target} from ${p.tiles.join(', ')}`,
    a: p.solution.map(stepText).join(', '),
    given: ok ? used : null,
    ok,
    kind: `par-${p.par}`,
    ms: Date.now() - S.qStart,
    why: `One shortest route: ${p.solution.map(stepText).join(', then ')}.`,
  });
  $('nb-done-title').className = 'sa-fb-title ' + (ok ? 'ok' : 'bad');
  $('nb-solution').innerHTML = p.solution.map((s) => `<li>${stepText(s)}</li>`).join('');
  $('nb-next').textContent = S.idx + 1 < S.puzzles.length ? 'Next target →' : 'See your result →';
  $('nb-done').hidden = false;
  setTimeout(() => $('nb-next').focus({ preventScroll: false }), 50);
}

function solved(newId) {
  const p = S.puzzles[S.idx];
  const steps = S.history.length;
  const over = steps > p.par;
  S.done = true;
  S.sel = null;
  render(newId);
  finishTarget(true, over);
  $('nb-done-title').textContent = over
    ? `Made ${p.target} in ${steps} steps. The shortest route takes ${p.par}:`
    : `Made ${p.target} in ${steps} steps, the shortest possible! One route:`;
}

function giveUp() {
  if (S.done) return;
  finishTarget(false, false);
  $('nb-done-title').textContent = `Here's a route to ${S.puzzles[S.idx].target}:`;
  render();
}

function next() {
  if (S.idx + 1 < S.puzzles.length) { S.idx++; loadPuzzle(); } else finish();
}

function finish() {
  clearInterval(S.clock);
  const ms = Date.now() - S.t0;
  const made = S.results.filter((r) => r !== 'miss').length;
  const par = S.results.filter((r) => r === 'par').length;
  const total = S.results.length;
  const daily = S.mode === 'daily';
  const num = dayNumber(istDate(), LAUNCH);
  const grid = S.results.map((r) => (r === 'par' ? '🟩' : r === 'over' ? '🟨' : '🟥')).join('');
  if (daily) store.record({ made, par, total, ms, grid: S.results });
  track('puzzle_solve', { game: GAME, mode: S.mode, made, par, total, seconds: Math.round(ms / 1000) });
  $('pz-r-emoji').textContent = par === total ? '🏆' : '🌉';
  $('pz-r-title').textContent = par === total ? 'Every target in the fewest steps!' : `${made} of ${total} targets made`;
  $('pz-r-sub').textContent = `${par} in the fewest steps · ${fmtClock(ms)}`;
  $('nb-grid').textContent = grid;
  const row = $('pz-share-row');
  if (daily) {
    const text = `Number Bridge #${num} 🌉\n${grid} ${made}/${total} in ${fmtClock(ms)}\nCan you build it shorter? tvaralabs.in/games/number-bridge/`;
    row.style.display = '';
    $('pz-share').onclick = () => shareText(text, 'Number Bridge', GAME);
    $('pz-wa').href = whatsappLink(text);
    $('pz-wa').onclick = () => track('puzzle_share', { game: GAME, method: 'whatsapp' });
  } else row.style.display = 'none';
  dk.finish({
    score: made,
    scoreLabel: 'targets made',
    prevBest: 0, best: made, isBest: false,
    container: $('pz-result'),
    before: $('pz-again'),
    stats: [
      { label: 'Made', value: `${made}/${total}` },
      { label: 'Fewest steps', value: `${par}/${total}` },
      { label: 'Time', value: fmtClock(ms) },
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
    $('pz-streak').textContent = `Today: ${today.made}/${today.total} made in ${fmtClock(today.ms)}${streak > 1 ? ` · ${streak}-day streak 🔥` : ''}. New targets at midnight.`;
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
  $('nb-ops').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    S.op = S.op === b.dataset.op ? null : b.dataset.op;
    render();
  });
  $('nb-undo').addEventListener('click', undo);
  $('nb-hint').addEventListener('click', hint);
  $('nb-giveup').addEventListener('click', giveUp);
  $('nb-next').addEventListener('click', next);
  document.addEventListener('keydown', (e) => {
    if (!$('pz-play').classList.contains('active') || S.done) return;
    const map = { '+': '+', '-': '−', '*': '×', 'x': '×', '/': '÷' };
    if (map[e.key] && S.sel !== null) { S.op = map[e.key]; render(); }
    else if (e.key === 'Backspace' || (e.key === 'z' && (e.metaKey || e.ctrlKey))) undo();
  });
  quickStart(() => start('daily'), { preplayId: 'pz-intro' });
});

export { S as _state };
