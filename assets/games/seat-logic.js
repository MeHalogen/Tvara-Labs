/* ══════════════════════════════════════════
   Tvara — Seat Logic (UI)
   Daily seating arrangement puzzle + practice.
   ══════════════════════════════════════════ */
import { NAMES, generate, deduce, clueText, clueStatus } from './seat-logic-engine.js';
import { istDate, dayNumber, makeRng, dailyStore, track, shareText, whatsappLink, fmtClock, toast } from '../js/puzzle-kit.js';
import { createDrill, quickStart } from '../js/drill-kit.js';

const GAME = 'seat-logic';
const LAUNCH = '2026-12-24';          // Daily #1
const DAILY_SEATS = 5;
const COLORS = ['#a78bfa', '#60a5fa', '#f472b6', '#34d399', '#fbbf24', '#fb923c', '#22d3ee'];

const store = dailyStore(GAME);
const dk = createDrill(GAME);
const $ = (id) => document.getElementById(id);

const S = {
  mode: 'daily',        // 'daily' | 'practice'
  puzzle: null,
  seats: [],            // seat -> person | null
  locked: new Set(),    // seats placed by a hint
  selected: null,       // { from: 'tray'|'seat', person, seat? }
  mistakes: 0,
  hints: 0,
  t0: 0,
  clock: null,
  done: false,
  level: 5,
  steps: [],
};

function show(id) {
  ['pz-intro', 'pz-play', 'pz-result'].forEach((s) => $(s).classList.toggle('active', s === id));
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

/* ── Start ── */
function dailyPuzzle() {
  const date = istDate();
  return generate(makeRng(`${GAME}-${date}`), DAILY_SEATS);
}

function start(mode) {
  S.mode = mode;
  if (mode === 'daily' && store.today()) mode = S.mode = 'practice';
  S.puzzle = mode === 'daily' ? dailyPuzzle() : generate(makeRng(Date.now() ^ Math.floor(Math.random() * 1e9)), S.level);
  const n = S.puzzle.n;
  S.seats = Array(n).fill(null);
  S.locked = new Set();
  S.selected = null;
  S.mistakes = 0;
  S.hints = 0;
  S.done = false;
  S.steps = deduce(S.puzzle, NAMES);
  S.t0 = Date.now();
  clearInterval(S.clock);
  S.clock = setInterval(() => { $('pz-clock').textContent = fmtClock(Date.now() - S.t0); }, 500);
  $('pz-clock').textContent = '0:00';
  $('pz-mode').textContent = mode === 'daily' ? `Daily #${dayNumber(istDate(), LAUNCH)}` : `Practice · ${n} seats`;
  $('sl-n').textContent = n;
  $('sl-feedback').textContent = '';
  $('sl-feedback').className = 'pz-feedback';
  renderMistakes();
  dk.begin();
  track('puzzle_start', { game: GAME, mode, seats: n });
  show('pz-play');
  render();
}

/* ── Rendering ── */
function initial(p) {
  return `<span class="sl-initial" style="background:${COLORS[p % COLORS.length]}">${NAMES[p][0]}</span>`;
}

function render() {
  const n = S.puzzle.n;
  const seatsEl = $('sl-seats');
  seatsEl.style.setProperty('--n', n);
  seatsEl.innerHTML = '';
  for (let s = 0; s < n; s++) {
    const p = S.seats[s];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sl-seat' + (p !== null ? ' filled' : '') + (S.locked.has(s) ? ' locked' : '')
      + (S.selected && S.selected.from === 'seat' && S.selected.seat === s ? ' lifted' : '')
      + (S.selected && p === null ? ' target' : '');
    b.setAttribute('role', 'listitem');
    b.setAttribute('aria-label', `Seat ${s + 1}${p !== null ? ': ' + NAMES[p] : ', empty'}`);
    b.innerHTML = `<span class="sl-seat-num">${s + 1}</span><span class="sl-seat-icon">🪑</span>${p !== null ? initial(p) + `<span class="sl-person">${NAMES[p]}</span>` : ''}`;
    b.addEventListener('click', () => onSeat(s));
    seatsEl.appendChild(b);
  }

  const tray = $('sl-tray');
  tray.innerHTML = '';
  const waiting = [...Array(n).keys()].filter((p) => !S.seats.includes(p));
  if (!waiting.length) tray.innerHTML = '<span class="sl-tray-empty">Everyone is seated.</span>';
  waiting.forEach((p) => {
    const c = document.createElement('button');
    c.type = 'button';
    c.className = 'sl-chip' + (S.selected && S.selected.from === 'tray' && S.selected.person === p ? ' selected' : '');
    c.innerHTML = initial(p) + NAMES[p];
    c.addEventListener('click', () => onChip(p));
    tray.appendChild(c);
  });

  const list = $('sl-clues');
  list.innerHTML = '';
  S.puzzle.clues.forEach((cl) => {
    const li = document.createElement('li');
    const st = clueStatus(cl, S.seats, n);
    li.className = 'sl-clue ' + (st === 'open' ? '' : st);
    li.textContent = clueText(cl, NAMES, n);
    list.appendChild(li);
  });

  $('sl-hint').disabled = S.done;
}

function renderMistakes() {
  const el = $('pz-miss');
  el.textContent = `${S.mistakes} mistake${S.mistakes === 1 ? '' : 's'}`;
  el.classList.toggle('has', S.mistakes > 0);
}

/* ── Interaction ── */
function onChip(p) {
  if (S.done) return;
  S.selected = S.selected && S.selected.from === 'tray' && S.selected.person === p ? null : { from: 'tray', person: p };
  // last person left: seat them straight away
  const empty = S.seats.map((x, i) => (x === null ? i : -1)).filter((i) => i >= 0);
  if (S.selected && empty.length === 1) { onSeat(empty[0]); return; }
  render();
}

function onSeat(s) {
  if (S.done || S.locked.has(s)) return;
  const occupant = S.seats[s];
  const sel = S.selected;
  if (!sel) {
    if (occupant !== null) S.selected = { from: 'seat', person: occupant, seat: s };
    render();
    return;
  }
  if (sel.from === 'seat' && sel.seat === s) {
    // tap the lifted person again: back to the tray
    S.seats[s] = null;
    S.selected = null;
    render();
    return;
  }
  if (sel.from === 'tray') {
    S.seats[s] = sel.person; // any occupant goes back to the tray
  } else {
    S.seats[sel.seat] = occupant; // swap (occupant may be null)
    S.seats[s] = sel.person;
  }
  S.selected = null;
  render();
  if (S.seats.every((p) => p !== null)) check();
}

function check() {
  const n = S.puzzle.n;
  const right = S.seats.every((p, s) => S.puzzle.solution[p] === s);
  const ms = Date.now() - S.t0;
  dk.item({
    q: `Seating ${S.seats.map((p) => NAMES[p][0]).join(' ')}`,
    a: seatingString(),
    given: S.seats.map((p) => NAMES[p]).join(', '),
    ok: right,
    kind: `${n}-seats`,
    ms,
  });
  if (right) return solved();
  S.mistakes++;
  renderMistakes();
  const broken = S.puzzle.clues.map((c, i) => (clueStatus(c, S.seats, n) === 'bad' ? i + 1 : null)).filter(Boolean);
  const fb = $('sl-feedback');
  fb.className = 'pz-feedback bad';
  fb.textContent = broken.length === 1 ? `Not yet: clue ${broken[0]} is broken.` : `Not yet: clues ${broken.join(', ')} are broken.`;
  track('puzzle_check', { game: GAME, ok: false });
}

function seatingString() {
  const order = [];
  S.puzzle.solution.forEach((seat, p) => { order[seat] = NAMES[p]; });
  return order.join(', ');
}

function hint() {
  if (S.done) return;
  // first person, in solving order, who is not yet correctly seated
  const n = S.puzzle.n;
  const solvingOrder = [...S.steps.order];
  for (let p = 0; p < n; p++) if (!solvingOrder.includes(p)) solvingOrder.push(p);
  const target = solvingOrder.find((p) => S.seats[S.puzzle.solution[p]] !== p);
  if (target === undefined) return;
  const seat = S.puzzle.solution[target];
  // remove target from wherever it is, clear the seat's current occupant
  const cur = S.seats.indexOf(target);
  if (cur >= 0) S.seats[cur] = null;
  S.seats[seat] = target;
  S.locked.add(seat);
  S.hints++;
  S.selected = null;
  const step = S.steps.find((st) => st.fixed.includes(target)) || S.steps[S.steps.length - 1];
  const fb = $('sl-feedback');
  fb.className = 'pz-feedback ok';
  fb.textContent = step ? `${NAMES[target]} goes in seat ${seat + 1}. Look at ${step.text.split(':')[0].toLowerCase()}.` : `${NAMES[target]} goes in seat ${seat + 1}.`;
  track('puzzle_hint', { game: GAME });
  render();
  if (S.seats.every((p) => p !== null)) check();
}

function clearSeats() {
  if (S.done) return;
  S.seats = S.seats.map((p, s) => (S.locked.has(s) ? p : null));
  S.selected = null;
  $('sl-feedback').textContent = '';
  render();
}

/* ── Result ── */
function solved() {
  S.done = true;
  clearInterval(S.clock);
  const ms = Date.now() - S.t0;
  const n = S.puzzle.n;
  const num = dayNumber(istDate(), LAUNCH);
  const wasDaily = S.mode === 'daily';
  if (wasDaily) store.record({ ms, mistakes: S.mistakes, hints: S.hints });
  track('puzzle_solve', { game: GAME, mode: S.mode, seats: n, seconds: Math.round(ms / 1000), mistakes: S.mistakes, hints: S.hints });

  const clean = S.mistakes === 0 && S.hints === 0;
  $('pz-r-emoji').textContent = clean ? '🏆' : '🧩';
  $('pz-r-title').textContent = clean ? 'Perfect solve!' : 'Solved!';
  $('pz-r-sub').textContent = `${fmtClock(ms)} · ${S.mistakes} mistake${S.mistakes === 1 ? '' : 's'} · ${S.hints} hint${S.hints === 1 ? '' : 's'}`;

  const fin = $('sl-final');
  fin.style.setProperty('--n', n);
  fin.innerHTML = S.seats.map((p, s) => `<div class="sl-seat filled"><span class="sl-seat-num">${s + 1}</span>${initial(p)}<span class="sl-person">${NAMES[p]}</span></div>`).join('');

  $('pz-steps').innerHTML = S.steps.map((st) => `<li>${st.text} <b>→ ${st.result}</b></li>`).join('');

  const shareRow = $('pz-share-row');
  if (wasDaily) {
    const text = shareLine(num, ms);
    shareRow.style.display = '';
    $('pz-share').onclick = () => shareText(text, 'Seat Logic', GAME);
    $('pz-wa').href = whatsappLink(text);
    $('pz-wa').onclick = () => track('puzzle_share', { game: GAME, method: 'whatsapp' });
  } else {
    shareRow.style.display = 'none';
  }

  // summary: personal best = fastest clean time for this size
  const key = `tf_sl_best_${n}`;
  const prev = parseInt(localStorage.getItem(key) || '0', 10);
  const sec = Math.round(ms / 1000);
  const isBest = S.hints === 0 && (prev === 0 || sec < prev);
  if (isBest) localStorage.setItem(key, String(sec));
  dk.finish({
    score: sec,
    scoreLabel: 'seconds (lower is better)',
    higherIsBetter: false,
    prevBest: prev || '—',
    best: isBest ? sec : prev,
    isBest: isBest && prev > 0,
    container: $('pz-result'),
    before: $('pz-again'),
    review: false,
    answered: 1,
    correct: S.mistakes === 0 ? 1 : 0,
    stats: [
      { label: 'Time', value: fmtClock(ms) },
      { label: 'Mistakes', value: String(S.mistakes) },
      { label: `Best · ${n} seats`, value: (isBest ? sec : prev) ? fmtClock((isBest ? sec : prev) * 1000) : '—' },
    ],
  });
  show('pz-result');
}

function shareLine(num, ms) {
  const marks = S.hints ? '💡'.repeat(S.hints) : '';
  const miss = S.mistakes ? '❌'.repeat(Math.min(S.mistakes, 5)) : '✅';
  return `Seat Logic #${num} 🪑\nSolved in ${fmtClock(ms)} ${miss}${marks}\nCan you beat me? tvaralabs.in/games/seat-logic/`;
}

/* ── Intro ── */
function renderIntro() {
  const num = dayNumber(istDate(), LAUNCH);
  $('pz-num').textContent = `· #${num}`;
  const today = store.today();
  const streak = store.streak();
  if (today) {
    $('pz-daily-btn').textContent = 'Play a practice puzzle';
    $('pz-streak').textContent = `Today's puzzle solved in ${fmtClock(today.ms)}${streak > 1 ? ` · ${streak}-day streak 🔥` : ''}. A new one opens at midnight.`;
  } else {
    $('pz-streak').textContent = streak > 0 ? `${streak}-day streak 🔥 Keep it going today.` : '';
  }
}

function initLevels() {
  const g = $('pz-level');
  g.addEventListener('click', (e) => {
    const b = e.target.closest('.gs-pill');
    if (!b) return;
    g.querySelectorAll('.gs-pill').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    S.level = parseInt(b.dataset.value, 10);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  renderIntro();
  initLevels();
  $('pz-daily-btn').addEventListener('click', () => start('daily'));
  $('pz-practice-btn').addEventListener('click', () => start('practice'));
  $('pz-again').addEventListener('click', () => start('practice'));
  $('pz-home').addEventListener('click', () => { location.href = '/'; });
  $('sl-hint').addEventListener('click', hint);
  $('sl-clear').addEventListener('click', clearSeats);
  quickStart(() => start('daily'), { preplayId: 'pz-intro' });
});

export { start as _start, S as _state, toast as _toast };
