/* ══════════════════════════════════════════════════════
   Tvara — Drill kit
   Shared by all eight drills:
   · quick start (?play=1 skips the start card, Enter starts)
   · per-answer explanations (inline strip + "why" card)
   · end-of-drill summary: accuracy, speed, best, recent runs,
     review of answers, Daily Tvara nudge, next drill
   · attempt history in localStorage ('tvara_attempts') and a
     'tvara:attempt' event for cloud sync
   · Analytics events: drill_start, drill_finish
   ══════════════════════════════════════════════════════ */

const ATTEMPTS_KEY = 'tvara_attempts';
const MAX_ATTEMPTS = 300;
const MAX_ITEMS = 60;

export const DRILLS = {
  'pattern-pulse': { name: 'Pattern Pulse', topic: 'number-series', blurb: 'Number series' },
  'speed-math':    { name: 'Speed Math',    topic: 'arithmetic',    blurb: 'Mental arithmetic' },
  'percent-panic': { name: 'Percent Panic', topic: 'percentages',   blurb: 'Percentages and discounts' },
  'prime-sprint':  { name: 'Prime Sprint',  topic: 'primes',        blurb: 'Primes and divisibility' },
  'logic-lock':    { name: 'Logic Lock',    topic: 'logical-deduction', blurb: 'Logical deduction' },
  'memory-grid':   { name: 'Memory Grid',   topic: 'memory',        blurb: 'Visual memory' },
  'reflex-rush':   { name: 'Reflex Rush',   topic: 'reaction',      blurb: 'Reaction speed' },
  'word-scramble': { name: 'Word Scramble', topic: 'vocabulary',    blurb: 'Anagrams and vocabulary' },
  'seat-logic':    { name: 'Seat Logic',    topic: 'seating-arrangement', blurb: 'Daily seating puzzle' },
  'symbol-algebra':{ name: 'Symbol Algebra',topic: 'equations',     blurb: 'Daily emoji equations' },
  'cipher-sprint': { name: 'Cipher Sprint', topic: 'coding-decoding', blurb: 'Crack the letter code' },
  'number-bridge': { name: 'Number Bridge', topic: 'mental-maths', blurb: 'Hit the target number' },
  'odd-one-out':   { name: 'Odd One Out',   topic: 'classification', blurb: 'Spot what doesn\'t belong' },
};

// Which drill to suggest next (keeps practice moving across exam topics)
const NEXT = {
  'pattern-pulse': 'speed-math',
  'speed-math':    'percent-panic',
  'percent-panic': 'prime-sprint',
  'prime-sprint':  'pattern-pulse',
  'logic-lock':    'pattern-pulse',
  'memory-grid':   'logic-lock',
  'reflex-rush':   'speed-math',
  'word-scramble': 'cipher-sprint',
  'seat-logic':    'symbol-algebra',
  'symbol-algebra':'cipher-sprint',
  'cipher-sprint': 'number-bridge',
  'number-bridge': 'odd-one-out',
  'odd-one-out':   'seat-logic',
};

/* ── Audio unlock ──
   Games create their AudioContext on first sound. When a drill starts
   without a tap on this page (?play=1), the browser keeps that context
   suspended, so resume every context on the first real tap or key. */
const audioContexts = [];
(function patchAudio() {
  const Orig = window.AudioContext || window.webkitAudioContext;
  if (!Orig || Orig.__tvaraPatched) return;
  class Tracked extends Orig {
    constructor(...args) { super(...args); audioContexts.push(this); }
  }
  Tracked.__tvaraPatched = true;
  if (window.AudioContext) window.AudioContext = Tracked;
  if (window.webkitAudioContext) window.webkitAudioContext = Tracked;
  const resume = () => audioContexts.forEach((c) => { try { if (c.state === 'suspended') c.resume(); } catch (_) {} });
  ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, resume, { capture: true, passive: true }));
})();

/* ── Small helpers ── */
function track(name, params) {
  try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (_) {}
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtSec(ms) {
  if (!ms && ms !== 0) return '—';
  return ms < 10000 ? (ms / 1000).toFixed(1) + 's' : Math.round(ms / 1000) + 's';
}
function istDate(offsetDays = 0) {
  const ms = Date.now() + 5.5 * 3600 * 1000 + offsetDays * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}
function rid() {
  try { if (crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (_) {}
  // RFC 4122 v4 fallback
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function loadAttempts() {
  try {
    const arr = JSON.parse(localStorage.getItem(ATTEMPTS_KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch (_) { return []; }
}
function saveAttempt(rec) {
  const arr = loadAttempts();
  arr.push(rec);
  while (arr.length > MAX_ATTEMPTS) arr.shift();
  try { localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(arr)); } catch (_) {
    // storage full: drop item detail from older records and retry once
    try {
      arr.forEach((r, i) => { if (i < arr.length - 20) delete r.items; });
      localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(arr));
    } catch (_) {}
  }
}

function dailyState() {
  try {
    const d = JSON.parse(localStorage.getItem('tvara_daily') || '{}');
    const today = istDate();
    const played = !!(d.history && d.history[today]);
    const streak = d.lastDate === today || d.lastDate === istDate(-1) ? (d.streak || 0) : 0;
    return { played, streak, todayEntry: played ? d.history[today] : null };
  } catch (_) { return { played: false, streak: 0, todayEntry: null }; }
}
function msToNextIST() {
  const nowIst = Date.now() + 5.5 * 3600 * 1000;
  return Math.floor(nowIst / 86400000 + 1) * 86400000 - nowIst;
}

/* ══════════════════════════════════════════
   Quick start
   ══════════════════════════════════════════ */
let countdownEl = null;

export function quickStart(startFn, { playBtnId, preplayId } = {}) {
  // Enter / Space on the start card starts the drill
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const pre = preplayId && document.getElementById(preplayId);
    if (!pre || !isVisible(pre)) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target.tagName)) return;
    e.preventDefault();
    startFn();
  });

  const params = new URLSearchParams(location.search);
  if (!params.has('play')) return;
  // Remove the flag so a reload or a shared link shows the start card
  try { history.replaceState(history.state, '', location.pathname + location.hash); } catch (_) {}
  countdown(startFn);
}

function isVisible(el) {
  if (!el) return false;
  if (el.style.display === 'none') return false;
  if (el.classList.contains('screen') && !el.classList.contains('active')) return false;
  return el.offsetParent !== null || getComputedStyle(el).position === 'fixed';
}

function countdown(startFn) {
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) { startFn(); return; }
  if (!countdownEl) {
    countdownEl = document.createElement('div');
    countdownEl.className = 'dk-countdown';
    countdownEl.setAttribute('aria-live', 'assertive');
    document.body.appendChild(countdownEl);
  }
  const steps = ['3', '2', '1'];
  let i = 0;
  countdownEl.classList.add('show');
  const tick = () => {
    if (i < steps.length) {
      countdownEl.innerHTML = `<span class="dk-count-num">${steps[i]}</span><span class="dk-count-sub">Get ready</span>`;
      i++;
      setTimeout(tick, 550);
    } else {
      countdownEl.classList.remove('show');
      startFn();
    }
  };
  tick();
}

/* ══════════════════════════════════════════
   Session tracker
   ══════════════════════════════════════════ */
export function createDrill(game, opts = {}) {
  const meta = DRILLS[game] || { name: game, topic: game };
  const s = {
    game,
    topic: opts.topic || meta.topic,
    name: meta.name,
    startedAt: 0,
    askedAt: 0,
    items: [],
    finished: false,
  };

  function begin() {
    s.startedAt = Date.now();
    s.askedAt = performance.now();
    s.items = [];
    s.finished = false;
    hideWhy();
    track('drill_start', { game: s.game, topic: s.topic });
  }

  // Call when a question appears, so time per answer is measured
  function ask() { s.askedAt = performance.now(); }

  function item(it) {
    const ms = it.ms != null ? it.ms : Math.round(performance.now() - s.askedAt);
    const rec = {
      id: rid(),
      q: String(it.q ?? ''),
      a: String(it.a ?? ''),
      given: it.given == null ? null : String(it.given),
      ok: !!it.ok,
      ms: Math.max(0, Math.round(ms)),
      kind: it.kind || '',
      why: it.why || '',
    };
    if (it.difficulty) rec.difficulty = it.difficulty;
    s.items.push(rec);
    return rec;
  }

  /* Inline explanation strip, shown under the question area.
     Non-blocking: it stays until the next answer replaces it. */
  let whyEl = null;
  function showWhy(anchor, { ok, text, label }) {
    if (!anchor || !text) return;
    if (!whyEl || !whyEl.isConnected) {
      whyEl = document.createElement('div');
      whyEl.className = 'dk-why';
      whyEl.setAttribute('aria-live', 'polite');
    }
    if (whyEl.previousElementSibling !== anchor) anchor.insertAdjacentElement('afterend', whyEl);
    whyEl.className = 'dk-why ' + (ok ? 'ok' : 'bad');
    whyEl.innerHTML = `<span class="dk-why-tag">${esc(label || (ok ? 'Why it works' : 'Answer'))}</span><span class="dk-why-text">${esc(text)}</span>`;
    whyEl.classList.remove('flash'); void whyEl.offsetWidth; whyEl.classList.add('flash');
  }
  function hideWhy() { if (whyEl) whyEl.remove(); }

  /* Blocking explanation card for the answer that ended a run.
     Resolves when the visitor taps the button or presses Enter. */
  function pause({ title, lines = [], button = 'See your summary' }) {
    return new Promise((resolve) => {
      const wrap = document.createElement('div');
      wrap.className = 'dk-pause';
      wrap.setAttribute('role', 'dialog');
      wrap.setAttribute('aria-label', title || 'Explanation');
      wrap.innerHTML = `
        <div class="dk-pause-card">
          <div class="dk-pause-title">${esc(title || '')}</div>
          ${lines.map((l) => `<div class="dk-pause-line ${l.cls || ''}">${l.label ? `<span class="dk-pause-label">${esc(l.label)}</span>` : ''}${esc(l.text)}</div>`).join('')}
          <button class="dk-pause-btn" type="button">${esc(button)} →</button>
        </div>`;
      document.body.appendChild(wrap);
      const btn = wrap.querySelector('.dk-pause-btn');
      let done = false;
      const close = () => {
        if (done) return; done = true;
        document.removeEventListener('keydown', onKey, true);
        wrap.remove();
        resolve();
      };
      const onKey = (e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
      btn.addEventListener('click', close);
      // small delay so a held key or double tap doesn't skip it
      setTimeout(() => { document.addEventListener('keydown', onKey, true); btn.focus({ preventScroll: true }); }, 350);
    });
  }

  /* Finish: record, track, render summary into the game-over screen.
     opts: { score, scoreLabel, higherIsBetter=true, prevBest, best, isBest,
             container, before, stats:[{label,value}], reviewTitle,
             answered, correct, extraNote, retryFn } */
  function finish(o) {
    if (s.finished) return null;
    s.finished = true;
    hideWhy();
    const endedAt = Date.now();
    const items = s.items;
    const answered = o.answered != null ? o.answered : items.length;
    const correct = o.correct != null ? o.correct : items.filter((i) => i.ok).length;
    const accuracy = answered > 0 ? correct / answered : 0;
    const timed = items.filter((i) => i.given !== null && i.ms > 0);
    const avgMs = o.avgMs != null ? o.avgMs : (timed.length ? Math.round(timed.reduce((a, i) => a + i.ms, 0) / timed.length) : 0);

    const prior = loadAttempts().filter((r) => r.game === s.game);

    const rec = {
      v: 1,
      id: rid(),
      game: s.game,
      topic: s.topic,
      startedAt: new Date(s.startedAt || endedAt).toISOString(),
      endedAt: new Date(endedAt).toISOString(),
      durationMs: endedAt - (s.startedAt || endedAt),
      score: o.score,
      answered,
      correct,
      accuracy: Math.round(accuracy * 1000) / 1000,
      avgMs,
      isBest: !!o.isBest,
      items: items.slice(0, MAX_ITEMS).map(({ why, ...rest }) => rest),
    };
    saveAttempt(rec);
    try { document.dispatchEvent(new CustomEvent('tvara:attempt', { detail: rec })); } catch (_) {}
    track('drill_finish', {
      game: s.game,
      topic: s.topic,
      score: o.score,
      answered,
      correct,
      accuracy: Math.round(accuracy * 100),
      duration_sec: Math.round(rec.durationMs / 1000),
      avg_ms: avgMs,
      is_best: !!o.isBest,
    });

    if (o.container) renderSummary(o, { rec, prior, accuracy, avgMs, answered, correct });
    return rec;
  }

  function renderSummary(o, { rec, prior, accuracy, avgMs, answered, correct }) {
    const container = o.container;
    let el = container.querySelector('.dk-summary');
    if (!el) {
      el = document.createElement('div');
      el.className = 'dk-summary';
      let before = o.before || null;
      while (before && before.parentElement && before.parentElement !== container) before = before.parentElement;
      if (before && before.parentElement === container) container.insertBefore(el, before);
      else container.appendChild(el);
    }

    // ── Stats row
    const stats = o.stats || [
      { label: 'Accuracy', value: answered ? Math.round(accuracy * 100) + '%' : '—' },
      { label: 'Avg time', value: avgMs ? fmtSec(avgMs) : '—' },
      { label: 'Answered', value: String(answered) },
    ];

    // ── Progress vs recent runs
    const higher = o.higherIsBetter !== false;
    const recent = prior.slice(-6).map((r) => Number(r.score) || 0);
    const runs = [...recent, Number(o.score) || 0];
    let trend = '';
    if (prior.length === 0) {
      trend = 'Your first run here. Play again and you\'ll see your progress.';
    } else if (o.isBest) {
      trend = `New personal best! Previous best was ${o.prevBest || 0}.`;
    } else {
      const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
      const diff = (Number(o.score) || 0) - avg;
      const rounded = Math.round(Math.abs(diff) * 10) / 10;
      if (Math.abs(diff) < 0.5) trend = `Level with your recent average of ${Math.round(avg * 10) / 10}.`;
      else if ((diff > 0) === higher) trend = `${rounded} above your recent average of ${Math.round(avg * 10) / 10}.`;
      else trend = `${rounded} below your recent average of ${Math.round(avg * 10) / 10}. Your best is ${o.best}.`;
    }
    const maxRun = Math.max(1, ...runs);
    const bars = runs.length > 1 ? `
      <div class="dk-bars" aria-label="Your last ${runs.length} scores">
        ${runs.map((v, i) => `<div class="dk-bar${i === runs.length - 1 ? ' now' : ''}" style="height:${Math.max(6, Math.round((v / maxRun) * 100))}%" title="${esc(v)}"><span>${esc(v)}</span></div>`).join('')}
      </div>
      <div class="dk-bars-cap">Your last ${runs.length} runs · ${esc(o.scoreLabel || 'score')}</div>` : '';

    // ── Review
    const items = s.items;
    const missed = items.filter((i) => !i.ok);
    const okItems = items.filter((i) => i.ok);
    const reviewRow = (i) => `
      <li class="dk-rev ${i.ok ? 'ok' : 'bad'}">
        <div class="dk-rev-q"><span class="dk-rev-mark">${i.ok ? '✓' : '✗'}</span>${esc(i.q)}</div>
        <div class="dk-rev-a">${i.ok ? '' : (i.given === null ? 'Timed out · ' : `You: ${esc(i.given)} · `)}Answer: <strong>${esc(i.a)}</strong>${i.ms && i.given !== null ? ` · ${fmtSec(i.ms)}` : ''}</div>
        ${i.why ? `<div class="dk-rev-why">${esc(i.why)}</div>` : ''}
      </li>`;
    let review = '';
    if (items.length && o.review !== false) {
      const showOk = okItems.slice(-8);
      review = `
        <div class="dk-section-title">${esc(o.reviewTitle || 'Review your answers')}</div>
        ${missed.length ? `<ul class="dk-rev-list">${missed.slice(-6).map(reviewRow).join('')}</ul>` : `<div class="dk-note">No mistakes this run.</div>`}
        ${showOk.length ? `<details class="dk-more"><summary>Show ${showOk.length} correct answer${showOk.length > 1 ? 's' : ''} with methods</summary><ul class="dk-rev-list">${showOk.map(reviewRow).join('')}</ul></details>` : ''}`;
    }

    // ── Daily nudge + next drill
    const d = dailyState();
    const h = Math.floor(msToNextIST() / 3600000);
    const m = Math.floor((msToNextIST() % 3600000) / 60000);
    const daily = d.played
      ? `<div class="dk-daily done">
           <div class="dk-daily-title">Today's Daily Tvara: ${d.todayEntry ? esc(d.todayEntry.score) + '/10' : 'done'}${d.streak > 1 ? ` · ${d.streak}-day streak 🔥` : ''}</div>
           <div class="dk-daily-sub">A new challenge opens in ${h}h ${m}m. Come back to keep your streak.</div>
         </div>`
      : `<a class="dk-daily" href="/daily/" data-dk="daily">
           <div class="dk-daily-title">⚡ Today's Daily Tvara is waiting</div>
           <div class="dk-daily-sub">10 mixed questions in 90 seconds, the same for everyone today.${d.streak > 0 ? ` Keep your ${d.streak}-day streak going.` : ' Start a streak.'}</div>
           <span class="dk-daily-cta">Play →</span>
         </a>`;
    const nextId = NEXT[s.game];
    const next = nextId && DRILLS[nextId] ? `<a class="dk-next" href="/games/${nextId}/?play=1" data-dk="next"><span class="dk-next-k">Next drill</span><span class="dk-next-n">${esc(DRILLS[nextId].name)}</span><span class="dk-next-b">${esc(DRILLS[nextId].blurb)} →</span></a>` : '';

    el.innerHTML = `
      <div class="dk-stats">${stats.map((st) => `<div class="dk-stat"><div class="dk-stat-v">${esc(st.value)}</div><div class="dk-stat-l">${esc(st.label)}</div></div>`).join('')}</div>
      <div class="dk-trend">${esc(trend)}</div>
      ${bars}
      ${o.extraNote ? `<div class="dk-note">${esc(o.extraNote)}</div>` : ''}
      ${review}
      ${daily}
      ${next}`;

    el.querySelectorAll('[data-dk]').forEach((a) => a.addEventListener('click', () => {
      track('drill_nudge_click', { game: s.game, target: a.dataset.dk });
    }));
  }

  return { begin, ask, item, showWhy, hideWhy, pause, finish, get items() { return s.items; } };
}
