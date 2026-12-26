/* ══════════════════════════════════════════
   Tvara — Practice stats from this device
   Reads the drill attempts ('tvara_attempts') and
   Daily Tvara history ('tvara_daily'). No network.
   ══════════════════════════════════════════ */

export const GAMES = {
  'pattern-pulse': { name: 'Pattern Pulse', topic: 'Number series', icon: 'hash', tone: 'sky', target: 6000, href: '/games/pattern-pulse/', blurb: 'Number series, 10 seconds each', section: 'logic', timed: true },
  'speed-math':    { name: 'Speed Math', topic: 'Arithmetic', icon: 'plus', tone: 'mint', target: 4000, href: '/games/speed-math/', blurb: 'Mental arithmetic under the clock', section: 'math', timed: true },
  'percent-panic': { name: 'Percent Panic', topic: 'Percentages', icon: 'percent', tone: 'coral', target: 6000, href: '/games/percent-panic/', blurb: 'Percentages, discounts, profit', section: 'math', timed: true },
  'prime-sprint':  { name: 'Prime Sprint', topic: 'Primes', icon: 'prime', tone: 'lilac', target: 2500, href: '/games/prime-sprint/', blurb: 'Prime or not, 45 seconds', section: 'math', timed: true },
  'odd-one-out':   { name: 'Odd One Out', topic: 'Classification', icon: 'search', tone: 'peach', target: 5000, href: '/games/odd-one-out/', blurb: 'Spot what doesn\u2019t belong', section: 'logic', timed: true },
  'word-scramble': { name: 'Word Scramble', topic: 'Vocabulary', icon: 'type', tone: 'pink', target: 7000, href: '/games/word-scramble/', blurb: 'Unscramble words fast', section: 'words', timed: true },
  'cipher-sprint': { name: 'Cipher Sprint', topic: 'Coding-decoding', icon: 'lock', tone: 'sun', target: 9000, href: '/games/cipher-sprint/', blurb: 'Crack the letter code', section: 'logic', timed: true, daily: true },
  'logic-lock':    { name: 'Logic Lock', topic: 'Deduction', icon: 'logic', tone: 'lilac', href: '/games/logic-lock/', blurb: 'Crack the code in 8 tries', section: 'logic' },
  'memory-grid':   { name: 'Memory Grid', topic: 'Memory', icon: 'grid', tone: 'mint', href: '/games/memory-grid/', blurb: 'Recall growing grids', section: 'memory' },
  'reflex-rush':   { name: 'Reflex Rush', topic: 'Reaction', icon: 'target', tone: 'coral', href: '/games/reflex-rush/', blurb: 'Tap targets before they vanish', section: 'speed' },
  'seat-logic':    { name: 'Seat Logic', topic: 'Seating', icon: 'seat', tone: 'sky', href: '/games/seat-logic/', blurb: 'Daily seating puzzle', section: 'logic', daily: true, lower: true, unit: 's' },
  'symbol-algebra':{ name: 'Symbol Algebra', topic: 'Equations', icon: 'shapes', tone: 'peach', href: '/games/symbol-algebra/', blurb: 'Three picture equations a day', section: 'math', daily: true },
  'number-bridge': { name: 'Number Bridge', topic: 'Mental maths', icon: 'bridge', tone: 'mint', href: '/games/number-bridge/', blurb: 'Hit the target number', section: 'math', daily: true },
};

export const ICONS = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  chart: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  flame: '<path fill="currentColor" stroke="none" d="M12 22c4.2 0 7-2.9 7-6.8 0-3.6-2.3-5.6-3.6-9.2-1.7 1.6-2 3.4-2 3.4S10.6 7.5 10.8 3C7.4 5 5 9.2 5 15.2 5 19.1 7.8 22 12 22z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  share: '<path d="M4 12v8h16v-8M12 3v13M7 8l5-5 5 5"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  plus: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/>',
  percent: '<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  logic: '<circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/><path d="M6 15V3M18 9a9 9 0 0 1-9 9"/>',
  type: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  prime: '<path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  seat: '<path d="M6 3v9h12V3"/><path d="M4 12h16v3H4zM6 15v6M18 15v6"/>',
  shapes: '<circle cx="7" cy="7" r="4"/><rect x="13" y="13" width="8" height="8" rx="1.5"/><path d="m17 3 4 7h-8z"/>',
  bridge: '<path d="M2 18h20M4 18v-5M20 18v-5M2 13c4-6 16-6 20 0M12 9v9M8 10.5V18M16 10.5V18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  idea: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
};

export const icon = (n, s = 22) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

export function istDate(offsetDays = 0, from = Date.now()) {
  return new Date(from + 5.5 * 3600 * 1000 + offsetDays * 86400000).toISOString().slice(0, 10);
}
export function istOf(iso) {
  const t = Date.parse(iso);
  return isNaN(t) ? null : new Date(t + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}
export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function loadAttempts() {
  try {
    const a = JSON.parse(localStorage.getItem('tvara_attempts') || '[]');
    return Array.isArray(a) ? a.filter((r) => r && r.game && r.endedAt) : [];
  } catch (_) { return []; }
}
export function loadDaily() {
  try { return JSON.parse(localStorage.getItem('tvara_daily') || '{}') || {}; } catch (_) { return {}; }
}
export function loadName() {
  try { const u = JSON.parse(localStorage.getItem('tvara_data') || '{}'); return u.username || ''; } catch (_) { return ''; }
}

/* Days with any practice (drills or Daily), as IST dates */
export function activeDays(attempts = loadAttempts(), daily = loadDaily()) {
  const days = new Set();
  attempts.forEach((r) => { const d = istOf(r.endedAt); if (d) days.add(d); });
  Object.keys(daily.history || {}).forEach((d) => days.add(d));
  return days;
}

/* Consecutive days of practice ending today (or yesterday, if today isn't played yet) */
export function streak(days = activeDays()) {
  let n = 0;
  let off = days.has(istDate()) ? 0 : -1;
  while (days.has(istDate(off))) { n++; off--; }
  return { days: n, today: days.has(istDate()) };
}

/* Speed Index (0–1000) for one timed attempt: 60% accuracy, 40% pace against Tvara's target for that drill */
export function attemptIndex(r) {
  const g = GAMES[r.game];
  if (!g || !g.timed || !r.answered) return null;
  const acc = Math.max(0, Math.min(1, r.accuracy || 0));
  const pace = r.avgMs > 0 ? Math.max(0, Math.min(1, g.target / r.avgMs)) : 0;
  return Math.round(600 * acc + 400 * pace);
}

function weighted(list) {
  let w = 0, si = 0, ans = 0, cor = 0, ms = 0, msN = 0;
  list.forEach((r) => {
    const x = attemptIndex(r);
    const n = r.answered || 0;
    if (x != null && n) { si += x * n; w += n; }
    ans += n; cor += r.correct || 0;
    if (r.avgMs > 0 && n) { ms += r.avgMs * n; msN += n; }
  });
  return {
    index: w ? Math.round(si / w) : null,
    answered: ans,
    correct: cor,
    accuracy: ans ? cor / ans : null,
    avgMs: msN ? Math.round(ms / msN) : null,
    runs: list.length,
  };
}

/* Summary over a window of days (0 = all time) */
export function summary(attempts = loadAttempts(), days = 0) {
  const timed = attempts.filter((r) => GAMES[r.game] && GAMES[r.game].timed);
  const since = days ? istDate(-(days - 1)) : null;
  const inWin = since ? timed.filter((r) => istOf(r.endedAt) >= since) : timed;
  const cur = weighted(inWin);
  let prev = null;
  if (days) {
    const from = istDate(-(2 * days - 1));
    prev = weighted(timed.filter((r) => { const d = istOf(r.endedAt); return d >= from && d < since; }));
  }
  return { ...cur, prev };
}

/* Per drill: runs, best score, last played, accuracy and pace, first vs recent */
export function byGame(attempts = loadAttempts()) {
  const out = {};
  attempts.forEach((r) => {
    const g = (out[r.game] = out[r.game] || { game: r.game, list: [] });
    g.list.push(r);
  });
  Object.values(out).forEach((g) => {
    g.list.sort((a, b) => a.endedAt.localeCompare(b.endedAt));
    const w = weighted(g.list);
    Object.assign(g, w);
    const lower = GAMES[g.game] && GAMES[g.game].lower;
    const scores = g.list.map((r) => r.score).filter((x) => typeof x === 'number' && x > 0);
    g.best = scores.length ? (lower ? Math.min(...scores) : Math.max(...scores)) : 0;
    g.bestLabel = g.best ? `${g.best}${(GAMES[g.game] && GAMES[g.game].unit) || ''}` : '';
    g.last = g.list[g.list.length - 1].endedAt;
    const k = Math.min(3, Math.floor(g.list.length / 2));
    if (k >= 1) {
      g.first = weighted(g.list.slice(0, k));
      g.recent = weighted(g.list.slice(-k));
    }
  });
  return out;
}

/* Speed Index per day for the last n days (null where nothing timed was played) */
export function dailySeries(attempts = loadAttempts(), n = 30) {
  const map = {};
  attempts.forEach((r) => {
    if (!GAMES[r.game] || !GAMES[r.game].timed) return;
    const d = istOf(r.endedAt);
    (map[d] = map[d] || []).push(r);
  });
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = istDate(-i);
    const w = map[d] ? weighted(map[d]) : null;
    out.push({ date: d, index: w ? w.index : null, accuracy: w ? w.accuracy : null, answered: w ? w.answered : 0 });
  }
  return out;
}

export function fmtSec(ms) {
  if (ms == null) return '—';
  return ms < 10000 ? (ms / 1000).toFixed(1) + 's' : Math.round(ms / 1000) + 's';
}
export function fmtPct(x) { return x == null ? '—' : Math.round(x * 100) + '%'; }
export function initials(name) {
  const s = String(name || '').trim();
  if (!s) return 'TV';
  const caps = s.match(/[A-Z]/g);
  if (caps && caps.length >= 2) return (caps[0] + caps[1]).toUpperCase();
  return s.slice(0, 2).toUpperCase();
}
