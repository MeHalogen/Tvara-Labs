/* ══════════════════════════════════════════
   Tvara — Pattern Pulse Game Logic
   ══════════════════════════════════════════ */

import { createDrill, quickStart } from '../js/drill-kit.js';

const LS_KEY = 'tf_pp_best';
const dk = createDrill('pattern-pulse');

const state = {
  score:    0,
  answer:   0,
  current:  null,
  timer:    null,
  timeLeft: 10,
  running:  false,
  // User-configurable
  timerSec:   0,    // 0 = adaptive default
  maxRounds:  0,    // 0 = infinite (survive mode)
  roundsPlayed: 0,
};

// ── Audio ────────────────────────────────────────────
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;
function getAudio() {
  if (!audioCtx) audioCtx = new AudioCtx();
  return audioCtx;
}
function playTone(freq, type, dur, vol = 0.18) {
  try {
    const ctx  = getAudio();
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + dur);
  } catch (_) {}
}
const SFX = {
  correct() {
    playTone(660, 'sine', 0.12, 0.15);
    setTimeout(() => playTone(880, 'sine', 0.15, 0.12), 80);
  },
  wrong()  { playTone(200, 'sawtooth', 0.22, 0.18); },
  tick()   { playTone(440, 'sine', 0.04, 0.06); },
  start()  {
    playTone(520, 'sine', 0.1, 0.12);
    setTimeout(() => playTone(660, 'sine', 0.12, 0.1), 100);
  },
};

// ── Persistence ──────────────────────────────────────
function getBest()    { return parseInt(localStorage.getItem(LS_KEY) || '0', 10); }
function saveBest(n)  { if (n > getBest()) localStorage.setItem(LS_KEY, n); }

// ── Difficulty ───────────────────────────────────────
function getDiff(score) { return score <= 3 ? 'easy' : score <= 8 ? 'medium' : 'hard'; }
function getTime(diff)  {
  // User override takes priority
  if (state.timerSec) return state.timerSec;
  return diff === 'hard' ? 8 : diff === 'medium' ? 9 : 10;
}

// ── Pattern generators ───────────────────────────────
function rand(a, b) { return Math.floor(Math.random() * (b - a + 1)) + a; }

const fmtSeq = (a) => a.join(', ') + ', ?';

const patterns = {
  arithmetic() {
    const s = rand(1,15), d = rand(2,8);
    const seq = [s, s+d, s+2*d, s+3*d], answer = s+4*d;
    return { seq, answer, kind: 'arithmetic', why: `Add ${d} each time: ${seq[3]} + ${d} = ${answer}.` };
  },
  multiplication() {
    const s = rand(1,4), r = rand(2,4);
    const seq = [s, s*r, s*r**2, s*r**3], answer = s*r**4;
    return { seq, answer, kind: 'geometric', why: `Multiply by ${r} each time: ${seq[3]} × ${r} = ${answer}.` };
  },
  squares() {
    const s = rand(2,6);
    const seq = [s**2, (s+1)**2, (s+2)**2, (s+3)**2], answer = (s+4)**2;
    return { seq, answer, kind: 'squares', why: `Perfect squares ${s}², ${s+1}², ${s+2}², ${s+3}², so next is ${s+4}² = ${answer}.` };
  },
  increasingDiff() {
    const s = rand(1,5), d = rand(1,3);
    const seq = [s]; let diff = d; const gaps = [];
    for (let i = 1; i < 4; i++) { seq.push(seq[i-1] + diff); gaps.push(diff); diff += d; }
    const answer = seq[3] + diff;
    return { seq, answer, kind: 'growing-gaps', why: `Gaps grow by ${d}: +${gaps.join(', +')}, so the next gap is +${diff}: ${seq[3]} + ${diff} = ${answer}.` };
  },
  alternating() {
    // Two series take turns: 1st/3rd/5th terms step by x, 2nd/4th/6th by y
    const a = rand(2,9), b = rand(10,20), x = rand(2,5);
    let y = rand(1,6); if (y === x) y = x + 1;
    const seq = [a, b, a+x, b+y, a+2*x], answer = b+2*y;
    return { seq, answer, kind: 'alternating', why: `Two series take turns. Odd places: ${a}, ${a+x}, ${a+2*x} (+${x}). Even places: ${b}, ${b+y}, ? (+${y}), so ${b+y} + ${y} = ${answer}.` };
  },
  fibonacci() {
    const a = rand(1,5), b = rand(a+1, a+6);
    const seq = [a, b, a+b, a+2*b], answer = (a+b)+(a+2*b);
    return { seq, answer, kind: 'fibonacci', why: `Each term is the sum of the two before it: ${seq[2]} + ${seq[3]} = ${answer}.` };
  },
  mixedOps() {
    const s = rand(2,6), d = rand(2,4), r = rand(2,3);
    const seq = [s, s+d, (s+d)*r, (s+d)*r+d], answer = ((s+d)*r+d)*r;
    return { seq, answer, kind: 'mixed-operations', why: `Steps alternate: +${d}, ×${r}, +${d}, so the next step is ×${r}: ${seq[3]} × ${r} = ${answer}.` };
  },
  cubes() {
    const s = rand(2,4);
    const seq = [s**3, (s+1)**3, (s+2)**3, (s+3)**3], answer = (s+4)**3;
    return { seq, answer, kind: 'cubes', why: `Perfect cubes ${s}³, ${s+1}³, ${s+2}³, ${s+3}³, so next is ${s+4}³ = ${answer}.` };
  },
};

const POOL = {
  easy:   ['arithmetic', 'multiplication'],
  medium: ['arithmetic', 'multiplication', 'squares', 'increasingDiff', 'alternating'],
  hard:   ['squares', 'increasingDiff', 'alternating', 'fibonacci', 'mixedOps', 'cubes'],
};

function buildQuestion(diff) {
  const pool = POOL[diff];
  return patterns[pool[rand(0, pool.length - 1)]]();
}

function buildOptions(answer) {
  const used = new Set([answer]);
  const opts = [answer];
  const spread = Math.max(5, Math.floor(answer * 0.25));
  let tries = 0;
  while (opts.length < 4 && tries++ < 200) {
    let w = answer + rand(-spread, spread);
    if (w <= 0) w = answer + rand(1, spread);
    if (!used.has(w)) { used.add(w); opts.push(w); }
  }
  return opts.sort(() => Math.random() - 0.5);
}

// ── Screen management ────────────────────────────────
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

// ── Toast ────────────────────────────────────────────
function showToast(msg, dur = 2000) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('show'), dur);
}

// ── UI helpers ───────────────────────────────────────
function updateScoreBadge() {
  const b = document.getElementById('score');
  b.textContent = 'Score: ' + state.score;
  b.classList.remove('pop');
  void b.offsetWidth;
  b.classList.add('pop');
}
function updateDiffBadge(diff) {
  const el = document.getElementById('diff-badge');
  el.className = 'diff-badge ' + diff;
  document.getElementById('diff-label').textContent =
    diff.charAt(0).toUpperCase() + diff.slice(1);
}
function updateTimerUI() {
  const bar = document.getElementById('timer-bar');
  const pct = (state.timeLeft / getTime(getDiff(state.score))) * 100;
  document.getElementById('timer-count').textContent = state.timeLeft + 's';
  bar.style.width = pct + '%';
  bar.classList.remove('warning', 'danger');
  if (state.timeLeft <= 3)      bar.classList.add('danger');
  else if (state.timeLeft <= 5) bar.classList.add('warning');
}

// ── Timer ────────────────────────────────────────────
function startTimer(total) {
  state.timeLeft = total;
  updateTimerUI();
  clearInterval(state.timer);
  state.timer = setInterval(() => {
    state.timeLeft--;
    updateTimerUI();
    if (state.timeLeft === 3) SFX.tick();
    if (state.timeLeft <= 0) { clearInterval(state.timer); handleTimeout(); }
  }, 1000);
}

// ── Question generation ──────────────────────────────
function generateQuestion() {
  // Round limit reached → end like a win
  if (state.maxRounds > 0 && state.roundsPlayed >= state.maxRounds) {
    clearInterval(state.timer);
    triggerGameOver();
    return;
  }
  state.roundsPlayed++;

  const diff = getDiff(state.score);
  const q = buildQuestion(diff);
  const { seq, answer } = q;
  state.answer = answer;
  state.current = q;
  updateDiffBadge(diff);

  const qa = document.getElementById('question-area');
  qa.style.opacity   = '0';
  qa.style.transform = 'scale(0.97)';
  setTimeout(() => {
    document.getElementById('question').textContent = seq.join('  →  ') + '  →  ?';
    qa.style.opacity   = '1';
    qa.style.transform = 'scale(1)';
    renderOptions(buildOptions(answer));
    startTimer(getTime(diff));
    dk.ask();
  }, 150);
}

function renderOptions(opts) {
  const div = document.getElementById('options');
  div.innerHTML = '';
  opts.forEach(val => {
    const btn = document.createElement('button');
    btn.className = 'option';
    btn.textContent = val;
    btn.addEventListener('click', () => handleAnswer(btn, val === state.answer, val));
    div.appendChild(btn);
  });
}

function logItem(given, ok) {
  const q = state.current;
  return dk.item({ q: fmtSeq(q.seq), a: q.answer, given, ok, kind: q.kind, why: q.why });
}

function handleAnswer(btn, isCorrect, val) {
  if (!state.running) return;
  clearInterval(state.timer);
  state.running = false;
  document.querySelectorAll('.option').forEach(b => (b.disabled = true));
  logItem(val, isCorrect);

  if (isCorrect) {
    btn.classList.add('correct');
    SFX.correct();
    state.score++;
    updateScoreBadge();
    dk.showWhy(document.getElementById('question-area'), { ok: true, text: state.current.why, label: 'Last one' });
    setTimeout(() => { state.running = true; generateQuestion(); }, 520);
  } else {
    btn.classList.add('wrong');
    SFX.wrong();
    document.querySelectorAll('.option').forEach(b => {
      if (Number(b.textContent) === state.answer) b.classList.add('correct');
    });
    setTimeout(() => explainThenEnd(val), 700);
  }
}

function handleTimeout() {
  if (!state.running) return;
  state.running = false;
  document.querySelectorAll('.option').forEach(b => {
    b.disabled = true;
    if (Number(b.textContent) === state.answer) b.classList.add('correct');
  });
  logItem(null, false);
  SFX.wrong();
  setTimeout(() => explainThenEnd(null), 500);
}

async function explainThenEnd(given) {
  const q = state.current;
  await dk.pause({
    title: given === null ? "Time's up" : 'Not quite',
    lines: [
      { cls: 'q', text: fmtSeq(q.seq) },
      given === null ? { cls: 'bad', text: 'No answer in time.' } : { cls: 'bad', text: `You picked ${given}.` },
      { cls: 'ok', text: `Answer: ${q.answer}` },
      { cls: 'why', label: 'How to see it', text: q.why },
    ],
  });
  triggerGameOver();
}

function triggerGameOver() {
  clearInterval(state.timer);
  state.running = false;
  const prevBest = getBest();
  saveBest(state.score);
  renderGameOver(state.score);
  dk.finish({
    score: state.score,
    scoreLabel: 'correct in a row',
    prevBest,
    best: Math.max(prevBest, state.score),
    isBest: state.score > prevBest,
    container: document.getElementById('gameover-screen'),
    before: document.getElementById('restart-btn'),
  });
}

function renderGameOver(finalScore) {
  const best  = getBest();
  const isNew = finalScore > 0 && finalScore >= best;

  const tiers = [
    { min: 0,  emoji: '⚡', msg: "Keep training. 📈" },
    { min: 3,  emoji: '⚡', msg: "Push harder. You can do better." },
    { min: 6,  emoji: '🎯', msg: "Good session. 🎯" },
    { min: 9,  emoji: '⚡', msg: "Sharp thinking. ⚡" },
    { min: 12, emoji: '🔥', msg: "Strong performance. 🔥" },
    { min: 16, emoji: '🏆', msg: "Exam-ready speed. 🏆" },
  ];
  const tier = [...tiers].reverse().find(t => finalScore >= t.min) || tiers[0];

  document.getElementById('go-emoji').textContent           = tier.emoji;
  document.getElementById('go-msg').textContent             = tier.msg;
  document.getElementById('final-score').textContent        = finalScore;
  document.getElementById('best-score-display').textContent = best;
  document.getElementById('go-sub').textContent             = finalScore === 0
    ? 'Speed matters. Try again.'
    : `You answered ${finalScore} correctly.`;

  const bestEl = document.getElementById('best-score-display');
  bestEl.classList.remove('new-best');
  if (isNew) {
    void bestEl.offsetWidth;
    bestEl.classList.add('new-best');
    document.getElementById('beat-best').textContent = '🎉 New personal best!';
  } else if (best > 0) {
    document.getElementById('beat-best').textContent = `Can you beat your best of ${best}?`;
  } else {
    document.getElementById('beat-best').textContent = '';
  }

  const sb = document.getElementById('share-btn');
  sb.textContent = '🔗 Share Score';
  sb.classList.remove('copied');

  showScreen('gameover-screen');
}

// ── Share ────────────────────────────────────────────
function shareScore() {
  const score = parseInt(document.getElementById('final-score').textContent, 10);
  const text  = `I scored ${score} on Pattern Pulse — beat me!\nTrain on Tvara: ${location.origin}`;
  const btn   = document.getElementById('share-btn');

  if (navigator.share) {
    navigator.share({ title: 'Tvara · Pattern Pulse', text }).catch(() => {});
  } else {
    navigator.clipboard.writeText(text)
      .then(() => {
        btn.textContent = '✅ Copied!';
        btn.classList.add('copied');
        showToast('Score copied to clipboard!');
        setTimeout(() => {
          btn.textContent = '🔗 Share Score';
          btn.classList.remove('copied');
        }, 2500);
      })
      .catch(() => showToast('Could not copy — try manually!'));
  }
}

// ── Launch ───────────────────────────────────────────
function launchGame() {
  // Read pill-group settings
  state.timerSec    = parseInt(getPillValue('pp-timer-sel', '0'), 10);
  state.maxRounds   = parseInt(getPillValue('pp-rounds-sel', '0'), 10);
  state.roundsPlayed = 0;
  state.score   = 0;
  state.running = true;
  updateScoreBadge();
  document.getElementById('timer-bar').style.width   = '100%';
  document.getElementById('timer-bar').className     = 'timer-bar';
  SFX.start();
  dk.begin();
  showScreen('game-screen');
  generateQuestion();
}

function getPillValue(id, fallback) {
  const el = document.getElementById(id);
  return el ? (el.dataset.selected || fallback) : fallback;
}

// ── Init ─────────────────────────────────────────────
function initPillGroups() {
  document.querySelectorAll('.gs-pill-group').forEach(group => {
    group.addEventListener('click', e => {
      const btn = e.target.closest('.gs-pill');
      if (!btn) return;
      group.querySelectorAll('.gs-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      group.dataset.selected = btn.dataset.value;
    });
    const active = group.querySelector('.gs-pill.active');
    if (active) group.dataset.selected = active.dataset.value;
  });
}

function init() {
  document.getElementById('pp-best').textContent = getBest() || '—';
  initPillGroups();
  document.getElementById('play-btn').addEventListener('click', launchGame);
  document.getElementById('restart-btn').addEventListener('click', launchGame);
  document.getElementById('share-btn').addEventListener('click', shareScore);
  document.getElementById('menu-btn').addEventListener('click', () => {
    location.href = '/';
  });
  quickStart(launchGame, { preplayId: 'preplay-screen' });
}

document.addEventListener('DOMContentLoaded', init);
