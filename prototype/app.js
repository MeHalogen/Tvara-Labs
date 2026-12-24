/* ══════════════════════════════════════════════
   Tvara redesign prototype — one file, no framework.
   Routes live in the hash: #today #practice #daily #drill #progress #learn #guide-series #you #brand
   Sample history is generated (marked "sample"); anything you play here is stored
   in this browser and added on top, so the charts move as you practise.
   ══════════════════════════════════════════════ */
{
'use strict';

/* ───────── Helpers ───────── */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('tvp_' + k); return v ? JSON.parse(v) : d; } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem('tvp_' + k, JSON.stringify(v)); } catch (_) {} },
  del(k) { try { localStorage.removeItem('tvp_' + k); } catch (_) {} },
};
const DAY = 864e5;
const IST = 5.5 * 36e5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pct = (v) => Math.round(v * 100) + '%';
const sec1 = (v) => v.toFixed(1) + 's';
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('calm');

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 1800);
}
async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done || 'Copied'); }
  catch (_) { toast('Copy was blocked here. Select the text instead.'); }
}

/* ───────── Icons (stroke, 24 grid) ───────── */
const ICONS = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  chart: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  bars: '<path d="M4 20V11M10 20V4M16 20v-6M22 20H2"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  flame: '<path fill="currentColor" stroke="none" d="M12 22c4.2 0 7-2.9 7-6.8 0-3.6-2.3-5.6-3.6-9.2-1.7 1.6-2 3.4-2 3.4S10.6 7.5 10.8 3C7.4 5 5 9.2 5 15.2 5 19.1 7.8 22 12 22z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  share: '<path d="M4 12v8h16v-8M12 3v13M7 8l5-5 5 5"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  percent: '<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  logic: '<circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/><path d="M6 15V3M18 9a9 9 0 0 1-9 9"/>',
  type: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  prime: '<path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3"/>',
  idea: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
  chat: '<path d="M21 12a9 9 0 0 1-13.4 7.8L3 21l1.3-4.4A9 9 0 1 1 21 12z"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
};
const I = (n, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;

/* ───────── Content model ───────── */
const TOPICS = {
  series: { n: 'Number series', s: 'Reasoning', drill: 'pulse', guide: 'guide-series' },
  percent: { n: 'Percentages', s: 'Quant', drill: 'percent' },
  arith: { n: 'Speed maths', s: 'Quant', drill: 'speedmath' },
  numsense: { n: 'Number sense', s: 'Quant', drill: 'prime' },
  ratio: { n: 'Ratios', s: 'Quant', drill: 'percent' },
  average: { n: 'Averages', s: 'Quant', drill: 'speedmath' },
  profit: { n: 'Profit and discount', s: 'Quant', drill: 'percent' },
  tsd: { n: 'Speed and distance', s: 'Quant', drill: 'speedmath' },
  reasoning: { n: 'Logical reasoning', s: 'Reasoning', drill: 'logic' },
  verbal: { n: 'Verbal speed', s: 'Verbal', drill: 'words' },
};
const TK = Object.keys(TOPICS);
const TCOL = { series: 'sky', percent: 'coral', arith: 'sun', numsense: 'lilac', ratio: 'mint', average: 'peach', profit: 'coral', tsd: 'sky', reasoning: 'lilac', verbal: 'mint' };

// pace = target seconds per quick question for that exam; w = how much each topic weighs
const EXAMS = {
  ssc: { n: 'SSC CGL', pace: 6, w: { percent: 2, ratio: 2, average: 2, profit: 2, arith: 2, reasoning: 2, tsd: 1, series: 1, numsense: 1, verbal: 1 } },
  bank: { n: 'Bank PO', pace: 5, w: { arith: 3, percent: 2, series: 2, reasoning: 2, ratio: 1, profit: 1, average: 1, tsd: 1, verbal: 1, numsense: 1 } },
  place: { n: 'Placements', pace: 7, w: { series: 2, percent: 2, reasoning: 2, verbal: 2, tsd: 1, profit: 1, ratio: 1, average: 1, arith: 1, numsense: 1 } },
  cat: { n: 'CAT LRDI + quant', pace: 8, w: { reasoning: 4, percent: 2, ratio: 2, arith: 2, series: 1, average: 1, tsd: 1, profit: 1, numsense: 1, verbal: 1 } },
};

const DRILLS = [
  { id: 'pulse', n: 'Pattern Pulse', t: 'series', ic: 'hash', d: 'Number series, 10 seconds each' },
  { id: 'speedmath', n: 'Speed Math', t: 'arith', ic: 'bolt', d: 'Mental arithmetic under the clock' },
  { id: 'percent', n: 'Percent Panic', t: 'percent', ic: 'percent', d: 'Percentages, discounts, profit' },
  { id: 'prime', n: 'Prime Sprint', t: 'numsense', ic: 'prime', d: 'Prime or not, 45 seconds' },
  { id: 'logic', n: 'Logic Lock', t: 'reasoning', ic: 'logic', d: 'Deduction, the core of LRDI' },
  { id: 'words', n: 'Word Scramble', t: 'verbal', ic: 'type', d: 'Verbal speed, 3 lives' },
  { id: 'memory', n: 'Memory Grid', t: 'reasoning', ic: 'grid', d: 'Hold more in your head' },
  { id: 'reflex', n: 'Reflex Rush', t: 'arith', ic: 'target', d: 'Raw reaction speed' },
];

const TIERS = [
  { n: 'Warm-up', min: 0 }, { n: 'Jogger', min: 450 }, { n: 'Sprinter', min: 600 }, { n: 'Racer', min: 750 }, { n: 'Lightning', min: 880 },
];

/* ───────── Seeded random ───────── */
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ───────── Dates (IST) ───────── */
const istDate = (off = 0) => new Date(Date.now() + IST + off * DAY).toISOString().slice(0, 10);
const istDayStart = (ts) => Math.floor((ts + IST) / DAY) * DAY - IST;
const dayKey = (ts) => new Date(ts + IST).toISOString().slice(0, 10);
const LAUNCH = '2026-12-24';
const dailyNum = (d) => Math.floor((Date.parse(d + 'T00:00:00Z') - Date.parse(LAUNCH + 'T00:00:00Z')) / DAY) + 1;
const msToMidnight = () => { const n = Date.now() + IST; return Math.ceil(n / DAY) * DAY - n; };
const hms = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return [s / 3600, (s % 3600) / 60, s % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':'); };

/* ───────── Profile ───────── */
function profile() {
  let p = store.get('profile', null);
  if (!p) {
    const a = ['Swift', 'Clear', 'Sharp', 'Quick', 'Bright', 'Calm'], b = ['Falcon', 'Wolf', 'Cheetah', 'Hawk', 'Tiger', 'Fox'];
    const r = Math.random;
    p = { name: a[Math.floor(r() * a.length)] + b[Math.floor(r() * b.length)] + Math.floor(10 + r() * 89), exam: 'ssc' };
    store.set('profile', p);
  }
  return p;
}
const initials = (n) => n.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || 'T';

/* ───────── Practice history ───────── */
// Every answer is one attempt: { ts, t: topic, ok, ms, m: mode, sid: session }
const SEED = 9;
const SAMPLE = (() => {
  const r = mulberry32(SEED);
  const base = { series: [.84, 6.4], percent: [.76, 8.6], arith: [.88, 5.6], numsense: [.8, 7], ratio: [.6, 11.8], average: [.8, 9], profit: [.68, 9.8], tsd: [.58, 12.6], reasoning: [.64, 10.6], verbal: [.74, 7.8] };
  const out = [];
  const today0 = istDayStart(Date.now());
  for (let d = 34; d >= 1; d--) {
    if (d > 6 && r() < .3) continue;             // a few rest days, then a 6-day streak
    const prog = (34 - d) / 34;
    const sessions = 1 + Math.floor(r() * 3);
    for (let s = 0; s < sessions; s++) {
      const mode = s === 0 ? 'daily' : 'drill';
      const n = mode === 'daily' ? 10 : 8 + Math.floor(r() * 8);
      const focus = TK[Math.floor(r() * TK.length)];
      let ts = today0 - d * DAY + (8 + Math.floor(r() * 14)) * 36e5;
      const sid = 's' + d + '_' + s;
      for (let i = 0; i < n; i++) {
        const t = mode === 'daily' ? TK[Math.floor(r() * TK.length)] : focus;
        const [a, sc] = base[t];
        const ms = Math.round(Math.max(1600, sc * (1 - prog * .38) * (.75 + r() * .5) * 1000));
        const quick = ms < 3500 ? .12 : 0;           // rushing costs accuracy, as it does in real life
        out.push({ ts, t, ok: r() < Math.min(.97, a + prog * .18 - quick), ms, m: mode, sid, sample: 1 });
        ts += ms;
      }
    }
  }
  return out;
})();
const mine = () => store.get('att', []);
const allAtt = () => SAMPLE.concat(mine());
function record(list) { store.set('att', mine().concat(list)); }

function agg(list) {
  const n = list.length, ok = list.filter((a) => a.ok).length, ms = list.reduce((s, a) => s + a.ms, 0);
  return { n, acc: n ? ok / n : 0, sec: n ? ms / n / 1000 : 0 };
}
const paceScore = (sec) => clamp((14 - sec) / 11, 0, 1);
const speedIndex = (a) => (a.n ? Math.round(a.acc * 600 + paceScore(a.sec) * 400) : 0);
const inRange = (list, fromDaysAgo, toDaysAgo) => {
  const t0 = istDayStart(Date.now());
  const a = t0 - (fromDaysAgo - 1) * DAY, b = t0 - (toDaysAgo - 1) * DAY;
  return list.filter((x) => x.ts >= a && x.ts < b + DAY);
};
// last N days (today included) and the N days before that
const windowNow = (n) => inRange(allAtt(), n, 1);
const windowPrev = (n) => inRange(allAtt(), 2 * n, n + 1);

function topicStats(n) {
  const cur = windowNow(n), prev = windowPrev(n);
  return TK.map((t) => {
    const a = agg(cur.filter((x) => x.t === t)), b = agg(prev.filter((x) => x.t === t));
    let status = 'Building';
    if (a.acc >= .85 && a.sec <= 7) status = 'Strong';
    else if (a.acc < .7 || a.sec > 10) status = 'Weak';
    return { t, ...a, prevAcc: b.acc, prevSec: b.sec, dSec: b.n ? a.sec - b.sec : 0, dAcc: b.n ? a.acc - b.acc : 0, status };
  });
}
function readiness(examId, n = 14) {
  const ex = EXAMS[examId], ts = topicStats(n);
  let sw = 0, s = 0;
  const parts = ts.map((x) => {
    const w = ex.w[x.t] || 1;
    const r = x.n ? .55 * x.acc + .45 * clamp(ex.pace / x.sec, 0, 1) : 0;
    sw += w; s += w * r;
    return { ...x, w, r, gap: w * (1 - r) };
  });
  return { score: Math.round((s / sw) * 100), parts: parts.sort((a, b) => b.gap - a.gap) };
}
function dailySeries(days) {
  const all = allAtt(), t0 = istDayStart(Date.now()), out = [];
  for (let d = days - 1; d >= 0; d--) {
    const a = t0 - d * DAY, list = all.filter((x) => x.ts >= a && x.ts < a + DAY), g = agg(list);
    out.push({ day: dayKey(a), si: g.n ? speedIndex(g) : null, acc: g.n ? g.acc : null, sec: g.n ? g.sec : null, n: g.n });
  }
  return out;
}
function playedDays() { return new Set(allAtt().map((a) => dayKey(a.ts))); }
function streak() {
  const days = playedDays();
  let s = 0, d = days.has(istDate()) ? 0 : -1;
  while (days.has(istDate(d))) { s++; d--; }
  let best = 0, run = 0;
  for (let i = -120; i <= 0; i++) { if (days.has(istDate(i))) { run++; best = Math.max(best, run); } else run = 0; }
  return { cur: s, best, today: days.has(istDate()) };
}
function sessions() {
  const map = new Map();
  for (const a of allAtt()) { if (!map.has(a.sid)) map.set(a.sid, []); map.get(a.sid).push(a); }
  return [...map.values()].map((l) => ({ ts: l[0].ts, m: l[0].m, topics: [...new Set(l.map((x) => x.t))], sample: !!l[0].sample, ...agg(l) })).sort((a, b) => b.ts - a.ts);
}
const tierFor = (si) => { let i = 0; TIERS.forEach((t, k) => { if (si >= t.min) i = k; }); return i; };

/* ───────── Daily Tvara question bank (same generator as the live site) ───────── */
function makeGen(rnd) {
  const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const options = (answer, spread = [1, 2, 10, -1, -2, -10]) => {
    const set = new Set([answer]);
    for (const c of shuffle(spread.map((d) => answer + d).filter((v) => v > 0 && v !== answer))) { if (set.size >= 4) break; set.add(c); }
    let k = 3; while (set.size < 4) { set.add(answer + k); k++; }
    return shuffle([...set]);
  };
  const isPrime = (n) => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
  const gens = {
    multiply() { const a = int(12, 29), b = int(6, 19), ans = a * b; return { t: 'arith', q: `${a} × ${b}`, ans, opts: options(ans, [a, -a, 10, -10, b, -b]), why: `${a} × ${b} = ${a} × ${b - (b % 10)} + ${a} × ${b % 10} = ${ans}.` }; },
    percent() { let p, n, ans; do { p = pick([5, 10, 12, 15, 20, 25, 30, 40, 45, 60]); n = int(4, 32) * 25; ans = (p * n) / 100; } while (!Number.isInteger(ans) || ans < 6); return { t: 'percent', q: `${p}% of ${n}`, ans, opts: options(ans, [5, -5, 10, -10, 2, -2]), why: `${p}% of ${n} = ${n} × ${p} ÷ 100 = ${ans}.` }; },
    series() {
      const kind = pick(['ap', 'gp', 'diff']); let seq, ans, why;
      if (kind === 'ap') { const s = int(3, 30), d = int(3, 13); seq = [0, 1, 2, 3].map((i) => s + i * d); ans = s + 4 * d; why = `Each term goes up by ${d}.`; }
      else if (kind === 'gp') { const s = int(2, 6), r = pick([2, 3]); seq = [0, 1, 2, 3].map((i) => s * r ** i); ans = s * r ** 4; why = `Each term is multiplied by ${r}.`; }
      else { const s = int(2, 15), d = int(1, 4); seq = [s]; for (let i = 1; i < 4; i++) seq.push(seq[i - 1] + d + (i - 1) * 2); ans = seq[3] + d + 6; why = `The gaps grow by 2: +${d}, +${d + 2}, +${d + 4}, then +${d + 6}.`; }
      return { t: 'series', q: `${seq.join(', ')}, ?`, ans, opts: options(ans, [2, -2, 4, -4, 1, -1]), why };
    },
    prime() {
      const primes = [], comps = []; for (let n = 31; n < 120; n++) (isPrime(n) ? primes : comps).push(n);
      const tricky = comps.filter((n) => n % 2 && n % 5), ans = pick(primes), set = new Set([ans]);
      while (set.size < 4) set.add(pick(tricky.length ? tricky : comps));
      const other = [...set].find((x) => x !== ans); let f = 3; while (other % f) f++;
      return { t: 'numsense', q: 'Which is prime?', ans, opts: shuffle([...set]), why: `${ans} has no divisor but 1 and itself. ${other} = ${f} × ${other / f}.` };
    },
    discount() { const mrp = int(2, 15) * 100, d = pick([10, 20, 25, 30, 40]), off = (mrp * d) / 100, ans = mrp - off; return { t: 'profit', q: `₹${mrp} at ${d}% off`, ans, opts: options(ans, [50, -50, 25, -25, 100, -100]), why: `${d}% of ${mrp} is ${off}, so ${mrp} − ${off} = ₹${ans}.` }; },
    average() { const avg = int(20, 70), a = avg + int(-12, 12), b = avg + int(-12, 12), c = avg + int(-12, 12), d = 4 * avg - a - b - c; return { t: 'average', q: `Average of ${a}, ${b}, ${c}, ${d}`, ans: avg, opts: options(avg, [1, -1, 2, -2, 3, -3]), why: `Sum = ${a + b + c + d}, and ${a + b + c + d} ÷ 4 = ${avg}.` }; },
    ratio() { const a = int(1, 5), b = a + int(1, 4), u = int(4, 15), total = (a + b) * u, ans = b * u; return { t: 'ratio', q: `${total} split ${a}:${b}, larger share`, ans, opts: options(ans, [u, -u, a, -a, 2 * u]), why: `${a + b} parts of ${u} each, so ${b} × ${u} = ${ans}.` }; },
    speed() { const s = pick([36, 48, 54, 60, 72, 80, 90]), t = pick([1.5, 2, 2.5, 3, 4]), ans = s * t; return { t: 'tsd', q: `${s} km/h for ${t} h, km?`, ans, opts: options(ans, [s / 2, -s / 2, 10, -10, s]), why: `Distance = speed × time = ${s} × ${t} = ${ans} km.` }; },
    square() { const n = int(13, 35), ans = n * n, t = n - (n % 10), u = n % 10; return { t: 'numsense', q: `${n}²`, ans, opts: options(ans, [n, -n, 2 * n, 10, -10]), why: `(${t} + ${u})² = ${t * t} + ${2 * t * u} + ${u * u} = ${ans}.` }; },
    oddOne() { const k = pick([6, 7, 8, 9, 11, 12, 13]), m = shuffle([3, 4, 5, 6, 7, 8, 9]).slice(0, 3).map((x) => x * k); let odd = m[0] + pick([1, 2, -1, -2, 3]); while (odd % k === 0) odd += 1; return { t: 'reasoning', q: 'Odd one out', ans: odd, opts: shuffle([...m, odd]), why: `${m.join(', ')} are multiples of ${k}. ${odd} is not.` }; },
  };
  return { gens, shuffle, int, pick, options };
}
function dailyPuzzle(date) {
  const { gens, shuffle } = makeGen(mulberry32(hashStr('tvara-daily-' + date)));
  return shuffle(Object.keys(gens)).slice(0, 10).map((k) => gens[k]());
}

/* Pattern Pulse: number series with three difficulty bands */
function seriesQ(level, rnd) {
  const { int, pick, options } = makeGen(rnd);
  let seq, ans, why;
  const kind = level === 0 ? pick(['ap', 'gp']) : level === 1 ? pick(['diff', 'sq', 'ap2']) : pick(['alt', 'mul', 'cube']);
  if (kind === 'ap') { const s = int(2, 40), d = int(2, 12); seq = [0, 1, 2, 3].map((i) => s + i * d); ans = s + 4 * d; why = `Constant gap of +${d}.`; }
  if (kind === 'gp') { const s = int(2, 7), r = pick([2, 3]); seq = [0, 1, 2, 3].map((i) => s * r ** i); ans = s * r ** 4; why = `Each term × ${r}.`; }
  if (kind === 'ap2') { const s = int(60, 120), d = int(3, 11); seq = [0, 1, 2, 3, 4].map((i) => s - i * d); ans = s - 5 * d; why = `Constant gap of −${d}.`; }
  if (kind === 'diff') { const s = int(2, 20), d = int(1, 5), g = pick([2, 3]); seq = [s]; for (let i = 1; i < 5; i++) seq.push(seq[i - 1] + d + (i - 1) * g); ans = seq[4] + d + 4 * g; why = `Gaps grow by ${g}: +${d}, +${d + g}, +${d + 2 * g}…`; }
  if (kind === 'sq') { const st = int(2, 8), k = pick([-1, 1, 2, -2, 3]); seq = [0, 1, 2, 3, 4].map((i) => (st + i) ** 2 + k); ans = (st + 5) ** 2 + k; why = `Squares ${k > 0 ? '+' : '−'} ${Math.abs(k)}: ${st}² ${k > 0 ? '+' : '−'} ${Math.abs(k)}, ${st + 1}² ${k > 0 ? '+' : '−'} ${Math.abs(k)}…`; }
  if (kind === 'alt') { const a = int(2, 9), da = int(2, 6), b = int(30, 60), db = int(3, 8); seq = [a, b, a + da, b - db, a + 2 * da, b - 2 * db]; ans = a + 3 * da; why = `Two series take turns: ${a}, ${a + da}, ${a + 2 * da}… and ${b}, ${b - db}, ${b - 2 * db}…`; }
  if (kind === 'mul') { const s = int(1, 5), m = pick([2, 3]), k = pick([1, 2, -1]); seq = [s]; for (let i = 1; i < 5; i++) seq.push(seq[i - 1] * m + k); ans = seq[4] * m + k; why = `Each term × ${m} ${k > 0 ? '+' : '−'} ${Math.abs(k)}.`; }
  if (kind === 'cube') { const st = int(1, 4), k = pick([1, -1, 2]); seq = [0, 1, 2, 3, 4].map((i) => (st + i) ** 3 + k); ans = (st + 5) ** 3 + k; why = `Cubes ${k > 0 ? '+' : '−'} ${Math.abs(k)}.`; }
  return { t: 'series', q: seq.join(', ') + ', ?', ans, opts: options(ans, [1, -1, 2, -2, 3, 4, -4]), why };
}

/* ───────── Shell: nav ───────── */
const NAV = [
  { id: 'today', n: 'Today', ic: 'home' },
  { id: 'practice', n: 'Practice', ic: 'bolt' },
  { id: 'progress', n: 'Progress', ic: 'chart' },
  { id: 'learn', n: 'Learn', ic: 'book' },
  { id: 'you', n: 'You', ic: 'user' },
];
const SECTION_OF = { today: 'today', daily: 'today', practice: 'practice', drill: 'practice', progress: 'progress', learn: 'learn', 'guide-series': 'learn', you: 'you', brand: 'you' };
function shell(route) {
  const cur = SECTION_OF[route] || 'today';
  const links = (cls) => NAV.map((x) => `<a class="${cls}" href="#${x.id}"${x.id === cur ? ' aria-current="page"' : ''}>${I(x.ic)}<span>${x.n}</span></a>`).join('');
  $('#rail-links').innerHTML = links('nav');
  $('#tabbar').innerHTML = links('');
  const st = streak(), p = profile();
  $('#top-streak').innerHTML = `${I('flame', 18)}<span>${st.cur}</span>`;
  $('#top-streak').setAttribute('aria-label', `${st.cur} day streak`);
  $('#top-avatar').textContent = initials(p.name);
}

/* ───────── Shared bits ───────── */
function weekStrip() {
  const days = playedDays(), names = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  let html = '';
  for (let i = -6; i <= 0; i++) {
    const d = istDate(i), wd = new Date(d + 'T00:00:00Z').getUTCDay(), on = days.has(d);
    html += `<div><i class="${on ? 'on' : ''}${i === 0 ? ' today' : ''}">${on ? I('check', 16) : ''}</i>${names[wd]}</div>`;
  }
  return `<div class="week" aria-label="Last 7 days">${html}</div>`;
}
function deltaTag(v, goodWhenNeg, fmt) {
  if (!v || Math.abs(v) < 0.005) return '<span class="delta">no change</span>';
  const good = goodWhenNeg ? v < 0 : v > 0;
  return `<span class="delta ${good ? 'up' : 'down'}">${v > 0 ? '+' : '−'}${fmt(Math.abs(v))}</span>`;
}
function kpis(n, noSI) {
  const a = agg(windowNow(n)), b = agg(windowPrev(n));
  return `<div class="kpis">
    ${noSI ? `<div class="kpi"><small>Answers</small><b>${a.n}</b>${deltaTag(a.n - b.n, false, (x) => Math.round(x))}</div>` : `<div class="kpi"><small>Speed Index</small><b>${speedIndex(a)}</b>${deltaTag(speedIndex(a) - speedIndex(b), false, (x) => Math.round(x))}</div>`}
    <div class="kpi"><small>Accuracy</small><b>${pct(a.acc)}</b>${deltaTag(a.acc - b.acc, false, (x) => Math.round(x * 100) + ' pts')}</div>
    <div class="kpi"><small>Per question</small><b>${sec1(a.sec)}</b>${deltaTag(a.sec - b.sec, true, (x) => x.toFixed(1) + 's')}</div>
  </div>`;
}
function examPills(cur, act = 'exam') {
  return `<div class="row wrap" role="group" aria-label="Your exam">${Object.entries(EXAMS).map(([id, e]) => `<button class="pill" data-act="${act}" data-v="${id}" aria-pressed="${id === cur}">${esc(e.n)}</button>`).join('')}</div>`;
}
function leagueRows(compact) {
  const p = profile(), me = speedIndex(agg(windowNow(7)));
  const rows = [['Aarav', 'AK', me + 41], ['Riya', 'RS', me + 12], [p.name, initials(p.name), me, 1], ['Kabir', 'KM', me - 27], ['Sneha', 'SP', me - 63]]
    .sort((a, b) => b[2] - a[2]).slice(0, compact ? 4 : 5);
  return rows.map((r, i) => `<div class="league-row${r[3] ? ' me' : ''}"><span class="pos">${i + 1}</span><span class="av">${esc(r[1])}</span><span><b>${esc(r[0])}</b>${r[3] ? ' <span class="tiny">you</span>' : ''}</span><span class="d">${r[2]}</span></div>`).join('');
}

/* ───────── Screen: Today ───────── */
function viewToday() {
  const p = profile(), st = streak(), today = istDate(), num = dailyNum(today), res = store.get('daily', {})[today];
  const hr = new Date(Date.now() + IST).getUTCHours();
  const greet = hr < 5 ? 'Up late' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const msg = st.today ? `Day ${st.cur} done. Your streak is safe.` : st.cur ? `${st.cur}-day streak. Play today to keep it.` : 'Start a streak today.';
  const rd = readiness(p.exam), gap = rd.parts[0];
  const a = agg(windowNow(7)), b = agg(windowPrev(7)), si = speedIndex(a);
  const bolt = `<svg class="bolt" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>`;
  const hero = res ? `
      <span class="num">${I('check', 16)} Daily Tvara #${num} done</span>
      <div class="done-score"><span class="d big" style="font-size:64px">${res.score}/10</span><span class="d h3">in ${res.secs}s</span></div>
      <div class="row wrap" style="margin-top:auto;position:relative"><a class="btn sun" href="#daily">${I('share', 20)} Share result</a></div>
      <span class="tiny cd" data-cd>New challenge in ${hms(msToMidnight())}</span>` : `
      <span class="num">${I('bolt', 16)} Daily Tvara #${num}</span>
      <h2 class="d h1" style="margin:4px 0 0">Today's 90 seconds</h2>
      <div class="facts"><span>${I('target', 18)} 10 questions</span><span>${I('users', 18)} Same for all of India</span></div>
      <div class="row wrap" style="margin-top:auto;position:relative"><a class="btn sun" href="#daily" data-act="startDaily">Start today's challenge</a></div>
      <span class="tiny cd" data-cd>Closes in ${hms(msToMidnight())}</span>`;
  let i = 0; const n = () => `style="--i:${i++}"`;
  return `<div class="fade">
  <div class="hello"><h1 class="d h2">${greet}, ${esc(p.name)}</h1><p class="muted">${msg}</p></div>
  <div class="bento">
    <section class="tile hero s2 r2" ${n()} aria-label="Daily Tvara">${bolt}${hero}</section>
    <a class="tile s2" href="#you" ${n()}>
      <div class="row between"><span class="lbl">This week</span><span class="chip-streak" style="height:32px">${I('flame', 16)} ${st.cur} days</span></div>
      ${weekStrip()}
    </a>
    <a class="tile" href="#progress" ${n()}><span class="lbl">Speed Index</span><span class="val">${si}</span>${deltaTag(si - speedIndex(b), false, (x) => Math.round(x))}<svg class="spark" data-chart="spark" aria-hidden="true"></svg></a>
    <a class="tile" href="#progress" ${n()}><span class="lbl">Accuracy</span><span class="val">${pct(a.acc)}</span>${deltaTag(a.acc - b.acc, false, (x) => Math.round(x * 100) + ' pts')}<span class="tiny" style="margin-top:auto">${sec1(a.sec)} a question</span></a>
    <a class="tile s2" href="#drill" data-act="drill" data-v="${TOPICS[gap.t].drill}" ${n()}>
      <div class="row" style="gap:12px"><span class="ic" style="--tc:var(--c-coral);--tt:var(--c-coral-t)">${I('target', 20)}</span><span class="lbl">Fix your weakest spot</span></div>
      <b class="d h3">${esc(TOPICS[gap.t].n)}: ${pct(gap.acc)} right, ${sec1(gap.sec)} a question</b>
      <span class="tiny">Tvara's drill target for ${esc(EXAMS[p.exam].n)} is ${EXAMS[p.exam].pace}s. Two minutes on this lifts your readiness most.</span>
      <span class="btn v sm" style="align-self:flex-start;margin-top:4px">${I('bolt', 18)} Drill it</span>
    </a>
    <a class="tile" href="#progress" ${n()}><span class="lbl">${esc(EXAMS[p.exam].n)} readiness</span><div style="margin:auto 0">${ring(rd.score, 104)}</div></a>
    <a class="tile" href="#guide-series" ${n()}><span class="ic" style="--tc:var(--c-lilac);--tt:var(--c-lilac-t)">${I('book', 20)}</span><span class="lbl">Learn the shortcut</span><b>Number series: 5 patterns</b><span class="tiny" style="margin-top:auto">4 min read + practice</span></a>
    <section class="tile s2" ${n()}>
      <div class="row between"><b>Friends league</b><span class="tag">This week</span></div>
      <div>${leagueRows(true)}</div>
      <p class="tiny">Sample league. Real friends arrive with sign-in.</p>
    </section>
    <section class="tile s2" ${n()}>
      <b>Your exam</b>
      <p class="tiny">Tvara tunes your readiness score and weak spots to it.</p>
      ${examPills(p.exam)}
    </section>
  </div>
  <section class="sec">
    <div class="sec-h"><h2 class="d h3 speed">Quick drills</h2><a href="#practice">All drills ${I('arrow', 16)}</a></div>
    <div class="grid g4">${DRILLS.slice(0, 4).map(drillTile).join('')}</div>
  </section>
  </div>`;
}
function drillTile(d) {
  const st = agg(windowNow(14).filter((a) => a.t === d.t));
  const c = TCOL[d.t];
  return `<a class="drill" href="#drill" data-act="drill" data-v="${d.id}"><span class="ic" style="--tc:var(--c-${c});--tt:var(--c-${c}-t)">${I(d.ic)}</span><b>${esc(d.n)}</b><span class="tiny">${esc(d.d)}</span><span class="meta"><span>${esc(TOPICS[d.t].n)}</span><span>${st.n ? pct(st.acc) : 'New'}</span></span></a>`;
}
function ring(score, size = 150) {
  const r = 42, c = 2 * Math.PI * r, off = c * (1 - score / 100);
  return `<div class="ring" style="width:${size}px;height:${size}px" role="img" aria-label="${score} percent ready">
    <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="${r}" fill="none" style="stroke:var(--s2)" stroke-width="10"/><circle cx="50" cy="50" r="${r}" fill="none" style="stroke:var(--pri)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}"/></svg>
    <div class="c"><div><div class="d" style="font-size:${size / 3.6}px">${score}%</div><div class="tiny">ready</div></div></div></div>`;
}

/* ───────── Screen: Practice ───────── */
let practiceFilter = 'All';
function viewPractice() {
  const secs = ['All', 'Quant', 'Reasoning', 'Verbal'];
  const list = DRILLS.filter((d) => practiceFilter === 'All' || TOPICS[d.t].s === practiceFilter);
  return `<div class="fade">
    <h1 class="d h1">Practice</h1>
    <p class="lead" style="margin-top:6px">Short drills, one skill each. Every answer you give is tracked.</p>
    <div class="row wrap" style="margin:18px 0" role="group" aria-label="Section">${secs.map((s) => `<button class="pill" data-act="pfilter" data-v="${s}" aria-pressed="${s === practiceFilter}">${s}</button>`).join('')}</div>
    <a class="hero" href="#daily" style="display:block;text-decoration:none;margin-bottom:16px"><div class="num">Daily Tvara</div><div class="d h2" style="margin:4px 0">10 mixed questions, 90 seconds</div><div class="tiny">The fastest way to keep your streak.</div></a>
    <div class="grid g4">${list.map(drillTile).join('')}</div>
    <section class="card sec row wrap between">
      <div><b>Mock set</b><p class="tiny">20 questions across five topics, with a topic-by-topic scorecard.</p></div>
      <span class="tag">Kept from today's site</span>
    </section>
  </div>`;
}

/* ───────── Screen: Daily Tvara ───────── */
const D = { phase: 'intro', idx: 0, marks: [], picks: [], times: [], start: 0, qStart: 0, timer: 0, puzzle: null };
const DAILY_SECS = 90;
function viewDaily() {
  const today = istDate(), res = store.get('daily', {})[today];
  if (D.phase === 'play') return dailyPlay();
  if (res) return dailyResult(res);
  const st = streak();
  return `<div class="play fade">
    <div class="play-top"><a class="iconbtn" href="#today" aria-label="Back">${I('back')}</a><span class="sp" style="flex:1"></span></div>
    <div class="qbox" style="justify-content:flex-start;gap:16px">
      <div class="num volt-t" style="font-weight:800">Daily Tvara #${dailyNum(today)}</div>
      <h1 class="d big">90<span class="h2"> seconds</span></h1>
      <p class="lead">Ten questions. Maths, percentages, series and reasoning. Everyone in India gets the same set today, so compare in your group.</p>
      <div class="kpis" style="margin-top:6px">
        <div class="kpi"><small>Your streak</small><b>${st.cur}</b></div>
        <div class="kpi"><small>Questions</small><b>10</b></div>
        <div class="kpi"><small>Closes in</small><b class="cd" data-cd style="font-size:20px">${hms(msToMidnight())}</b></div>
      </div>
    </div>
    <button class="btn v full" data-act="startDaily"><span class="lines"></span>Start</button>
    <p class="tiny" style="text-align:center">Keys 1 to 4 work on a keyboard. One play per day.</p>
  </div>`;
}
function startDaily() {
  Object.assign(D, { phase: 'play', idx: 0, marks: [], picks: [], times: [], puzzle: dailyPuzzle(istDate()), start: Date.now(), qStart: Date.now() });
  document.body.classList.add('focus');
  render();
  clearInterval(D.timer);
  D.timer = setInterval(dailyTick, 100);
}
function dailyPlay() {
  const q = D.puzzle[D.idx];
  const segs = D.puzzle.map((_, i) => `<i class="${i < D.idx ? (D.marks[i] ? 'ok' : 'no') : i === D.idx ? 'cur' : ''}"></i>`).join('');
  return `<div class="play full">
    <div class="play-top"><button class="iconbtn" data-act="quitDaily" aria-label="Stop">${I('x')}</button><div class="segs" aria-label="Question ${D.idx + 1} of 10">${segs}</div><span class="d" style="width:44px;text-align:right">${D.idx + 1}/10</span></div>
    <div class="clock" id="clock"><span class="d t" id="clock-t">${DAILY_SECS}</span><div class="track"><i id="clock-bar"></i></div></div>
    <div class="qbox"><span class="lbl">${esc(TOPICS[q.t].n)}</span><div class="d q">${esc(q.q)}</div></div>
    <div class="opts">${q.opts.map((o, i) => `<button class="opt" data-act="answerDaily" data-v="${i}"><kbd>${i + 1}</kbd>${esc(o)}</button>`).join('')}</div>
    <div class="flash" id="flash" aria-live="assertive"></div>
  </div>`;
}
function dailyTick() {
  const left = Math.max(0, DAILY_SECS - (Date.now() - D.start) / 1000);
  const t = $('#clock-t'), bar = $('#clock-bar'), c = $('#clock');
  if (t) { t.textContent = Math.ceil(left); bar.style.transform = `scaleX(${left / DAILY_SECS})`; c.classList.toggle('hot', left <= 10); }
  if (left <= 0) finishDaily();
}
function answerDaily(i) {
  if (D.lock) return;
  const q = D.puzzle[D.idx], ok = q.opts[i] === q.ans, ms = Date.now() - D.qStart;
  D.marks.push(ok); D.picks.push(q.opts[i]); D.times.push(ms);
  const btns = document.querySelectorAll('.opt');
  btns[i].classList.add(ok ? 'ok' : 'no');
  if (!ok) btns[q.opts.indexOf(q.ans)].classList.add('ok');
  $('#flash').innerHTML = ok ? `<span class="go-t">Right · ${(ms / 1000).toFixed(1)}s</span>` : `<span class="miss-t">It was ${esc(q.ans)}</span>`;
  D.lock = true;
  setTimeout(() => {
    D.lock = false;
    D.idx++;
    if (D.idx >= D.puzzle.length) return finishDaily();
    D.qStart = Date.now();
    render();
    dailyTick();
  }, ok ? 280 : 700);
}
function finishDaily() {
  if (D.phase !== 'play') return;
  clearInterval(D.timer);
  const secs = Math.min(DAILY_SECS, Math.round((Date.now() - D.start) / 1000)), sid = 'd' + Date.now();
  while (D.marks.length < 10) { D.marks.push(false); D.picks.push(null); D.times.push(0); }
  const today = istDate(), all = store.get('daily', {});
  all[today] = { score: D.marks.filter(Boolean).length, secs, marks: D.marks, picks: D.picks, times: D.times };
  store.set('daily', all);
  record(D.puzzle.map((q, i) => ({ ts: Date.now() - (10 - i) * 1000, t: q.t, ok: D.marks[i], ms: D.times[i] || 9000, m: 'daily', sid })).filter((a, i) => D.picks[i] !== null));
  D.phase = 'result';
  document.body.classList.remove('focus');
  render();
}
function shareText(res, num) {
  const sq = res.marks.map((m) => (m ? '🟩' : '⬜')).join('');
  return `Daily Tvara #${num} ⚡ ${res.score}/10 in ${res.secs}s\n${sq}\nStreak ${streak().cur} 🔥\ntvaralabs.in/daily`;
}
function dailyResult(res) {
  const today = istDate(), num = dailyNum(today), puzzle = dailyPuzzle(today), p = profile(), st = streak();
  const prevDays = sessions().filter((s) => s.m === 'daily' && dayKey(s.ts) !== today);
  const prev = prevDays[0];
  let compare = 'Your first Daily. This is your baseline.';
  if (prev) {
    const ps = Math.round(prev.acc * 10), pt = Math.min(90, Math.round(prev.sec * 10));
    const d = res.score - ps;
    compare = `Last Daily you got ${ps}/10 in ${pt}s. ` + (d > 0 ? `That's ${d} more right today.` : d < 0 ? `Today was tougher. Check the methods below.` : res.secs < pt ? `Same score, ${pt - res.secs}s faster.` : 'Same score. Tomorrow, beat the clock.');
  }
  const weak = puzzle.filter((q, i) => !res.marks[i]).map((q) => q.t);
  const focus = weak.length ? TOPICS[weak[0]] : null;
  const wa = 'https://wa.me/?text=' + encodeURIComponent(shareText(res, num));
  return `<div class="result fade">
    <div class="play-top"><a class="iconbtn" href="#today" aria-label="Back">${I('back')}</a><b style="flex:1">Daily Tvara #${num}</b><button class="btn line sm" data-act="replayDaily">Replay (prototype)</button></div>
    <figure class="share-card pop" style="margin:0" aria-label="Result card">
      <div class="head"><span class="row" style="gap:8px"><img src="logo.webp" width="48" height="29" alt=""/><span class="d" style="font-size:20px">Tvara</span></span><span>#${num} · ${new Date(today + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })}</span></div>
      <div class="score"><div class="d big">${res.score}/10</div><div class="d h2">in ${res.secs} seconds</div></div>
      <div class="sq">${res.marks.map((m) => `<i class="${m ? 'ok' : ''}"></i>`).join('')}</div>
      <div class="foot"><span>${esc(p.name)} · ${st.cur}-day streak</span><span>tvaralabs.in/daily</span></div>
    </figure>
    <p class="h3" style="text-align:center;font-weight:700">${esc(compare)}</p>
    <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
      <a class="btn v" href="${wa}" target="_blank" rel="noopener">${I('chat', 20)} WhatsApp</a>
      <button class="btn ink" data-act="copyShare">${I('copy', 20)} Copy result</button>
    </div>
    ${focus ? `<a class="card row" href="#drill" data-act="drill" data-v="${focus.drill}" style="text-decoration:none"><span style="flex:1"><span class="lbl">You missed ${esc(focus.n.toLowerCase())}</span><br><b>Drill it for 2 minutes while it's fresh</b></span><span class="btn ink sm">${I('bolt', 18)}</span></a>` : ''}
    <section class="card"><h2 class="d h3">Answers and quick methods</h2><div class="review" style="margin-top:6px">
      ${puzzle.map((q, i) => `<div class="it"><span class="mk ${res.marks[i] ? 'ok' : 'no'}">${I(res.marks[i] ? 'check' : 'x', 16)}</span><div><b>${esc(q.q)}</b> <span class="tiny">= ${esc(q.ans)}</span><div class="tiny" style="margin-top:2px">${esc(q.why)}</div></div><span class="tiny">${res.times[i] ? (res.times[i] / 1000).toFixed(1) + 's' : 'skipped'}</span></div>`).join('')}
    </div></section>
    <p class="tiny" style="text-align:center" data-cd>Next Daily Tvara in ${hms(msToMidnight())}</p>
  </div>`;
}

/* ───────── Screen: Drill (Pattern Pulse) ───────── */
const P = { phase: 'intro', rounds: 10, i: 0, score: 0, combo: 0, best: 0, q: null, qStart: 0, timer: 0, att: [], rnd: null, lim: 10 };
function viewDrill() {
  if (P.phase === 'play') return drillPlay();
  if (P.phase === 'end') return drillEnd();
  const st = agg(windowNow(14).filter((a) => a.t === 'series')), best = store.get('pulseBest', 0);
  return `<div class="play fade">
    <div class="play-top"><a class="iconbtn" href="#practice" aria-label="Back">${I('back')}</a><span style="flex:1"></span></div>
    <div class="qbox" style="justify-content:flex-start;gap:14px">
      <span class="lbl">Number series · Reasoning</span>
      <h1 class="d h1">Pattern Pulse</h1>
      <p class="lead">Find the next number. Ten seconds each, and the patterns get harder as you go. Answer fast to build a combo.</p>
      <div class="kpis"><div class="kpi"><small>Your accuracy</small><b>${pct(st.acc)}</b></div><div class="kpi"><small>Per question</small><b>${sec1(st.sec)}</b></div><div class="kpi"><small>Best score</small><b>${best || '—'}</b></div></div>
      <div><span class="lbl">Rounds</span><div class="row wrap" style="margin-top:8px">${[5, 10, 15].map((n) => `<button class="pill" data-act="rounds" data-v="${n}" aria-pressed="${P.rounds === n}">${n}</button>`).join('')}</div></div>
      <a class="guide-link" href="#guide-series"><span class="n">${I('book', 20)}</span><span><b>Stuck on a pattern type?</b><br><span class="tiny">Read the 4-minute number series guide first</span></span></a>
    </div>
    <button class="btn v full" data-act="startDrill"><span class="lines"></span>Start drill</button>
  </div>`;
}
function startDrill() {
  Object.assign(P, { phase: 'play', i: 0, score: 0, combo: 0, best: 0, att: [], rnd: mulberry32(Date.now() >>> 0), sid: 'p' + Date.now() });
  document.body.classList.add('focus');
  nextDrillQ();
}
function nextDrillQ() {
  const level = P.i < 3 ? 0 : P.i < 7 ? 1 : 2;
  P.q = seriesQ(level, P.rnd); P.lim = [10, 10, 12][level]; P.qStart = Date.now();
  render();
  clearInterval(P.timer); P.timer = setInterval(drillTick, 100); drillTick();
}
function drillPlay() {
  const lvl = P.i < 3 ? 'Warm-up' : P.i < 7 ? 'Medium' : 'Hard';
  return `<div class="play full">
    <div class="play-top"><button class="iconbtn" data-act="quitDrill" aria-label="Stop">${I('x')}</button><div class="segs">${Array.from({ length: P.rounds }, (_, k) => `<i class="${k < P.i ? (P.att[k] && P.att[k].ok ? 'ok' : 'no') : k === P.i ? 'cur' : ''}"></i>`).join('')}</div><span class="d" style="min-width:44px;text-align:right">${P.score}</span></div>
    <div class="clock" id="clock"><span class="d t" id="clock-t">${P.lim}</span><div class="track"><i id="clock-bar"></i></div></div>
    <div class="row between"><span class="tag">${lvl}</span>${P.combo >= 2 ? `<span class="combo pop">${I('bolt', 18)} ×${P.combo} combo</span>` : '<span></span>'}</div>
    <div class="qbox"><div class="d q">${esc(P.q.q)}</div></div>
    <div class="opts">${P.q.opts.map((o, k) => `<button class="opt" data-act="answerDrill" data-v="${k}"><kbd>${k + 1}</kbd>${esc(o)}</button>`).join('')}</div>
    <div class="flash" id="flash" aria-live="assertive"></div>
  </div>`;
}
function drillTick() {
  const left = Math.max(0, P.lim - (Date.now() - P.qStart) / 1000);
  const t = $('#clock-t'), bar = $('#clock-bar'), c = $('#clock');
  if (t) { t.textContent = Math.ceil(left); bar.style.transform = `scaleX(${left / P.lim})`; c.classList.toggle('hot', left <= 3); }
  if (left <= 0 && P.phase === 'play') answerDrill(-1);
}
function answerDrill(k) {
  if (P.lock) return;
  P.lock = true; clearInterval(P.timer);
  const ok = k >= 0 && P.q.opts[k] === P.q.ans, ms = Math.min(Date.now() - P.qStart, P.lim * 1000);
  const btns = document.querySelectorAll('.opt');
  if (k >= 0) btns[k].classList.add(ok ? 'ok' : 'no');
  if (!ok) btns[P.q.opts.indexOf(P.q.ans)].classList.add('ok');
  if (ok) { P.combo++; P.best = Math.max(P.best, P.combo); P.score += 10 + Math.max(0, Math.round((P.lim * 1000 - ms) / 200)) * (P.combo >= 3 ? 2 : 1); } else P.combo = 0;
  P.att.push({ ts: Date.now(), t: 'series', ok, ms, m: 'drill', sid: P.sid, q: P.q });
  $('#flash').innerHTML = ok ? `<span class="go-t">${(ms / 1000).toFixed(1)}s</span>` : `<span class="miss-t">${k < 0 ? 'Time. ' : ''}${esc(P.q.why)}</span>`;
  setTimeout(() => {
    P.lock = false; P.i++;
    if (P.i >= P.rounds) return endDrill();
    nextDrillQ();
  }, ok ? 300 : 1300);
}
function endDrill() {
  clearInterval(P.timer);
  record(P.att.map(({ q, ...a }) => a));
  if (P.score > store.get('pulseBest', 0)) { store.set('pulseBest', P.score); P.newBest = true; } else P.newBest = false;
  P.phase = 'end';
  document.body.classList.remove('focus');
  render();
}
function drillEnd() {
  const a = agg(P.att), hist = agg(SAMPLE.filter((x) => x.t === 'series' && x.ts > Date.now() - 14 * DAY));
  const faster = hist.sec - a.sec;
  const missed = P.att.filter((x) => !x.ok);
  return `<div class="result fade">
    <div class="play-top"><a class="iconbtn" href="#practice" aria-label="Back">${I('back')}</a><b style="flex:1">Pattern Pulse</b></div>
    <section class="hero"><div class="num">${P.newBest ? 'New best score' : 'Drill done'}</div><div class="d big">${P.score}</div><div class="facts"><span>${I('target', 18)} ${pct(a.acc)} right</span><span>${I('clock', 18)} ${sec1(a.sec)} a question</span><span>${I('bolt', 18)} best combo ×${P.best}</span></div></section>
    <div class="insight"><span class="ic">${I('chart')}</span><div><b>${faster > 0 ? `${faster.toFixed(1)}s faster than your 14-day average` : `${Math.abs(faster).toFixed(1)}s slower than your 14-day average`}</b><p class="tiny">Your number series average was ${sec1(hist.sec)} a question at ${pct(hist.acc)} accuracy.</p></div></div>
    ${missed.length ? `<section class="card"><h2 class="d h3">What tripped you</h2><div class="review" style="margin-top:6px">${missed.map((x) => `<div class="it"><span class="mk no">${I('x', 16)}</span><div><b>${esc(x.q.q)}</b> <span class="tiny">= ${esc(x.q.ans)}</span><div class="tiny">${esc(x.q.why)}</div></div><span></span></div>`).join('')}</div></section>` : '<p class="d h3" style="text-align:center">Clean run. No misses.</p>'}
    <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr))"><button class="btn v" data-act="startDrill">Again</button><a class="btn ink" href="#guide-series">${I('book', 20)} Learn patterns</a></div>
    <a class="btn line full" href="#progress">See it in your progress</a>
  </div>`;
}

/* ───────── Screen: Progress ───────── */
let PR = { n: 14 };
function viewProgress() {
  const p = profile(), n = PR.n, cur = agg(windowNow(n)), prev = agg(windowPrev(n)), si = speedIndex(cur), dsi = si - speedIndex(prev);
  const ts = topicStats(n), rd = readiness(p.exam, n), tier = tierFor(si);
  const fast = windowNow(n).filter((x) => x.ms < 3500), slow = windowNow(n).filter((x) => x.ms >= 3500);
  const fa = agg(fast), sa = agg(slow);
  const byHour = (h0, h1) => agg(windowNow(n).filter((x) => { const h = new Date(x.ts + IST).getUTCHours(); return h >= h0 && h < h1; }));
  const morn = byHour(5, 12), eve = byHour(17, 24);
  const improved = ts.filter((x) => x.n && x.dSec < 0).sort((a, b) => a.dSec - b.dSec)[0];
  const slowest = ts.filter((x) => x.n).sort((a, b) => b.sec - a.sec)[0];
  const sess = sessions().slice(0, 8);
  const insights = [
    fast.length > 5 && sa.acc - fa.acc >= .03 ? { ic: 'bolt', h: `Rushing costs you ${Math.round((sa.acc - fa.acc) * 100)} points of accuracy`, p: `Answers under 3.5 seconds are ${pct(fa.acc)} right; slower ones are ${pct(sa.acc)}. On ${esc(EXAMS[p.exam].n)}, a wrong answer can cost marks, so take half a second more.` } : null,
    fast.length > 5 && sa.acc - fa.acc < .03 ? { ic: 'bolt', h: 'Your quick answers hold up', p: `Answers under 3.5 seconds are ${pct(fa.acc)} right, as good as your slower ones. You can push the pace.` } : null,
    improved ? { ic: 'chart', h: `${esc(TOPICS[improved.t].n)} is your biggest jump`, p: `${Math.abs(improved.dSec).toFixed(1)}s faster per question than the ${n} days before, at ${pct(improved.acc)} accuracy.` } : null,
    slowest ? { ic: 'clock', h: `${esc(TOPICS[slowest.t].n)} eats the most time`, p: `${sec1(slowest.sec)} per question. Read the guide, then do a 2-minute drill on it each day.` } : null,
    morn.n > 10 && eve.n > 10 ? { ic: 'sun', h: morn.acc >= eve.acc ? 'You are sharper in the morning' : 'You are sharper in the evening', p: `${pct(morn.acc)} right before noon, ${pct(eve.acc)} after 5 PM. Plan your mock tests for your better time.` } : null,
  ].filter(Boolean);
  const fastCut = EXAMS[p.exam].pace + 1.5, quad = { fr: [], rs: [], fc: [], nw: [] };
  ts.filter((x) => x.n).forEach((x) => { const f = x.sec <= fastCut, r = x.acc >= .85; quad[f && r ? 'fr' : r ? 'rs' : f ? 'fc' : 'nw'].push(x); });
  const qbox = (k, title, tone) => `<div class="qcell ${tone}"><b>${title}</b><div class="row wrap" style="gap:6px;margin-top:8px">${quad[k].length ? quad[k].map((x) => `<button class="tag" data-act="topic" data-v="${x.t}">${esc(TOPICS[x.t].n)}</button>`).join('') : '<span class="tiny">None</span>'}</div></div>`;
  return `<div class="fade">
    <div class="row between wrap"><h1 class="d h1">Your progress</h1>
      <div class="seg" role="group" aria-label="Period">${[7, 14, 30].map((d) => `<button data-act="range" data-v="${d}" aria-pressed="${n === d}">${d} days</button>`).join('')}</div></div>
    <p class="lead" style="margin-top:6px">Every answer counts: how often you're right, how fast, and where the time goes.</p>

    <section class="card sec si">
      <div>
        <div class="lbl">Speed Index</div>
        <div class="row" style="align-items:baseline;gap:12px"><span class="d big">${si}</span>${deltaTag(dsi, false, (x) => Math.round(x))}</div>
        <p class="tiny">One number for accuracy and speed together, out of 1000. You're a <b>${TIERS[tier].n}</b>${tier < 4 ? `, ${TIERS[tier + 1].min - si} points from ${TIERS[tier + 1].n}` : ''}.</p>
        <div class="tiers">${TIERS.map((t, i) => `<div class="${i <= tier ? 'on' : ''}"><i></i>${t.n}</div>`).join('')}</div>
      </div>
      <div><svg class="chart" data-chart="si" role="img" aria-label="Speed Index by day, last 30 days"></svg></div>
    </section>

    <div class="sec">${kpis(n, true)}</div>

    <section class="card sec">
      <div class="row between wrap"><h2 class="d h3">Exam readiness</h2>${examPills(p.exam)}</div>
      <div class="row wrap" style="gap:22px;margin-top:16px;align-items:center">
        ${ring(rd.score)}
        <div class="stack" style="flex:1;min-width:240px">
          <p class="muted">Tvara's drill target for ${esc(EXAMS[p.exam].n)} is ${EXAMS[p.exam].pace}s a quick question, a Tvara benchmark rather than an official figure. These topics hold your score back most:</p>
          ${rd.parts.slice(0, 3).map((x) => `<div><div class="row between"><b>${esc(TOPICS[x.t].n)}</b><span class="tiny">${pct(x.acc)} · ${sec1(x.sec)}</span></div><div class="bar" style="margin-top:6px"><i class="${x.r < .6 ? 'miss' : 'v'}" style="width:${Math.round(x.r * 100)}%"></i></div></div>`).join('')}
        </div>
      </div>
      <p class="tiny" style="margin-top:12px">An estimate from your drills, not a predicted exam score.</p>
    </section>

    <div class="grid g2 sec">
      <section class="card">
        <h2 class="d h3">Speed against accuracy</h2>
        <p class="tiny" style="margin:4px 0 12px">Where each topic sits now. The goal is to move everything into the first box.</p>
        <div class="quad">${qbox('fr', 'Fast and right', 'go')}${qbox('rs', 'Right but slow', '')}${qbox('fc', 'Fast but careless', '')}${qbox('nw', 'Needs work', 'miss')}</div>
        <p class="tiny" style="margin-top:8px">Fast means within ${fastCut}s for ${esc(EXAMS[p.exam].n)}. Right means 85% or more.</p>
      </section>
      <section class="card">
        <h2 class="d h3">What the numbers say</h2>
        <div class="stack" style="margin-top:12px">${insights.map((x) => `<div class="insight"><span class="ic">${I(x.ic, 20)}</span><div><b>${x.h}</b><p class="tiny" style="margin-top:2px">${x.p}</p></div></div>`).join('')}</div>
      </section>
    </div>

    <section class="card sec">
      <h2 class="d h3">Every topic</h2>
      <div style="margin-top:8px">
        <div class="topic-row topic-head"><span>Topic</span><span>Accuracy</span><span style="text-align:right">Per Q</span><span style="text-align:right">Trend</span></div>
        ${ts.map((x) => `<button class="topic-row" data-act="topic" data-v="${x.t}"><span><b>${esc(TOPICS[x.t].n)}</b><br><span class="tag ${x.status === 'Strong' ? 'go' : x.status === 'Weak' ? 'miss' : ''}">${x.status}</span> <span class="tiny">${x.n} answers</span></span><span><span class="bar"><i class="${x.acc >= .85 ? 'go' : x.acc < .7 ? 'miss' : 'v'}" style="width:${Math.round(x.acc * 100)}%"></i></span><span class="tiny">${x.n ? pct(x.acc) : '—'}</span></span><span class="num">${x.n ? sec1(x.sec) : '—'}</span><span class="num ${x.dSec < -0.05 ? 'go-t' : x.dSec > 0.05 ? 'miss-t' : ''}">${x.dSec < -0.05 ? '▲' : x.dSec > 0.05 ? '▼' : '–'}</span></button>`).join('')}
      </div>
      <p class="tiny" style="margin-top:8px">Tap a topic for its own charts. ▲ means faster than the ${n} days before.</p>
    </section>

    <section class="card sec log">
      <h2 class="d h3">Recent sessions</h2>
      <div style="margin-top:6px">${sess.map((s) => `<div class="it"><span><b>${s.m === 'daily' ? 'Daily Tvara' : s.m === 'learn' ? 'Guide practice' : 'Drill · ' + esc(TOPICS[s.topics[0]].n)}</b><br><span class="tiny">${new Date(s.ts + IST).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })}${s.sample ? ' · sample' : ' · you'}</span></span><span>${pct(s.acc)}</span><span class="d">${sec1(s.sec)}</span></div>`).join('')}</div>
    </section>
  </div>`;
}
function topicSheet(t) {
  const all = allAtt().filter((a) => a.t === t), t0 = istDayStart(Date.now()), series = [];
  for (let w = 4; w >= 0; w--) { const a = t0 - (w * 7 + 6) * DAY, b = t0 - w * 7 * DAY + DAY; const g = agg(all.filter((x) => x.ts >= a && x.ts < b)); series.push({ label: w ? `${w}w ago` : 'This week', ...g }); }
  const last = all.slice(-12), tp = TOPICS[t], g = agg(windowNow(14).filter((x) => x.t === t));
  const drill = DRILLS.find((d) => d.id === tp.drill);
  $('#sheet-root').innerHTML = `<div class="sheet" data-act="closeSheet"><div class="in" role="dialog" aria-modal="true" aria-label="${esc(tp.n)}">
    <div class="row between"><h2 class="d h2">${esc(tp.n)}</h2><button class="iconbtn" data-act="closeSheet" aria-label="Close">${I('x')}</button></div>
    <div class="kpis" style="margin-top:14px"><div class="kpi"><small>Accuracy</small><b>${pct(g.acc)}</b></div><div class="kpi"><small>Per question</small><b>${sec1(g.sec)}</b></div><div class="kpi"><small>Answers</small><b>${g.n}</b></div></div>
    <h3 class="lbl" style="margin-top:18px">Seconds per question, week by week</h3>
    <div class="stack" style="margin-top:8px;gap:8px">${series.map((s) => `<div class="row"><span class="tiny" style="width:72px">${s.label}</span><div class="bar" style="flex:1;height:12px"><i class="v" style="width:${s.n ? clamp(s.sec / 15, 0.05, 1) * 100 : 0}%"></i></div><span class="d" style="width:52px;text-align:right">${s.n ? sec1(s.sec) : '—'}</span></div>`).join('')}</div>
    <h3 class="lbl" style="margin-top:18px">Last ${last.length} answers</h3>
    <div class="row wrap" style="gap:6px;margin-top:8px">${last.map((a) => `<span class="tag ${a.ok ? 'go' : 'miss'}">${(a.ms / 1000).toFixed(1)}s</span>`).join('')}</div>
    <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:20px">
      <a class="btn v" href="#drill" data-act="closeSheet" data-v="${tp.drill}">${I('bolt', 20)} ${esc(drill ? drill.n : 'Drill')}</a>
      ${tp.guide ? `<a class="btn ink" href="#${tp.guide}" data-act="closeSheet">${I('book', 20)} Guide</a>` : '<span class="btn line" aria-disabled="true">Guide coming</span>'}
    </div>
  </div></div>`;
  $('.sheet .iconbtn').focus();
}

/* charts drawn at their real width */
function drawCharts() {
  document.querySelectorAll('svg[data-chart="si"]').forEach((svg) => {
    const w = svg.clientWidth || 300, h = svg.clientHeight || 180, pad = { l: 34, r: 8, t: 10, b: 22 };
    const data = dailySeries(30), vals = data.filter((d) => d.si !== null).map((d) => d.si);
    if (!vals.length) { svg.innerHTML = ''; return; }
    const lo = Math.floor((Math.min(...vals) - 30) / 50) * 50, hi = Math.ceil((Math.max(...vals) + 30) / 50) * 50;
    const x = (i) => pad.l + (i / (data.length - 1)) * (w - pad.l - pad.r), y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * (h - pad.t - pad.b);
    let path = '', dots = '';
    data.forEach((d, i) => { if (d.si === null) return; path += (path ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(d.si).toFixed(1); dots += `<circle cx="${x(i).toFixed(1)}" cy="${y(d.si).toFixed(1)}" r="${i === data.length - 1 ? 5 : 2.5}" style="fill:${i === data.length - 1 ? 'var(--volt)' : 'var(--pri)'}"/>`; });
    // straight trend line (least squares) so the direction is obvious at a glance
    const pts = data.map((d, i) => [i, d.si]).filter((p) => p[1] !== null), m = pts.length;
    const sx = pts.reduce((s, p) => s + p[0], 0), sy = pts.reduce((s, p) => s + p[1], 0), sxy = pts.reduce((s, p) => s + p[0] * p[1], 0), sxx = pts.reduce((s, p) => s + p[0] * p[0], 0);
    const slope = (m * sxy - sx * sy) / (m * sxx - sx * sx || 1), icpt = (sy - slope * sx) / m;
    const grid = [lo, (lo + hi) / 2, hi].map((v) => `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--line)"/><text x="${pad.l - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v)}</text>`).join('');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = `${grid}<line x1="${x(0)}" y1="${y(icpt)}" x2="${x(data.length - 1)}" y2="${y(icpt + slope * (data.length - 1))}" style="stroke:var(--volt)" stroke-width="2" stroke-dasharray="5 5"/><path d="${path}" fill="none" style="stroke:var(--pri)" stroke-width="2" stroke-linejoin="round"/>${dots}<text x="${pad.l}" y="${h - 4}">30 days ago</text><text x="${w - pad.r}" y="${h - 4}" text-anchor="end">today</text>`;
  });
}
function drawSparks() {
  document.querySelectorAll('svg[data-chart="spark"]').forEach((svg) => {
    const w = svg.clientWidth || 160, h = svg.clientHeight || 36;
    const d = dailySeries(14).map((x) => x.si).filter((v) => v !== null);
    if (d.length < 2) { svg.innerHTML = ''; return; }
    const lo = Math.min(...d) - 10, hi = Math.max(...d) + 10;
    const pts = d.map((v, i) => [(i / (d.length - 1)) * (w - 6) + 3, h - 3 - ((v - lo) / (hi - lo)) * (h - 6)]);
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = `<polyline points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" style="stroke:var(--pri)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${pts[pts.length - 1][0]}" cy="${pts[pts.length - 1][1]}" r="4" style="fill:var(--volt)"/>`;
  });
}
const chartRO = new ResizeObserver(() => { drawCharts(); drawSparks(); });

/* ───────── Screen: Learn ───────── */
function viewLearn() {
  const items = [
    ['5', 'Number series', '5 patterns that solve most questions', 'guide-series'],
    ['%', 'Percentages', 'Fraction shortcuts for 12.5%, 16.66% and more'],
    [':', 'Ratios and proportion', 'Split, combine and compare in seconds'],
    ['km', 'Speed, time and distance', 'Relative speed without the algebra'],
    ['?', 'Logical reasoning', 'Syllogisms, seating and blood relations'],
  ];
  return `<div class="fade article">
    <h1 class="d h1">Learn the shortcut</h1>
    <p class="lead" style="margin-top:6px">Short guides with worked examples, the traps examiners set, and practice built in. Read one, then drill it.</p>
    <div class="stack sec">${items.map((g) => g[3] ? `<a class="guide-link" href="#${g[3]}"><span class="n">${esc(g[0])}</span><span style="flex:1"><b>${esc(g[1])}</b><br><span class="tiny">${esc(g[2])}</span></span>${I('arrow', 20)}</a>` : `<div class="guide-link" aria-disabled="true"><span class="n">${esc(g[0])}</span><span style="flex:1"><b>${esc(g[1])}</b><br><span class="tiny">${esc(g[2])}</span></span><span class="tag">Being written</span></div>`).join('')}</div>
  </div>`;
}
const PRACTICE = [
  { q: '5, 11, 23, 47, ?', o: [94, 95, 96, 93], a: 95, w: 'Each term × 2 + 1: 47 × 2 + 1 = 95.' },
  { q: '120, 60, 20, 5, ?', o: [1, 2, 0.5, 4], a: 1, w: 'Divide by 2, 3, 4, then 5: 5 ÷ 5 = 1.' },
  { q: '6, 11, 21, 36, 56, ?', o: [76, 81, 86, 80], a: 81, w: 'Gaps are 5, 10, 15, 20, so next is +25 = 81.' },
  { q: '3, 50, 6, 45, 9, 40, ?', o: [12, 35, 11, 13], a: 12, w: 'Two series take turns: 3, 6, 9, 12 and 50, 45, 40. The next term belongs to the first series.' },
  { q: '0, 7, 26, 63, 124, ?', o: [215, 217, 216, 225], a: 215, w: 'Cubes minus 1: 1−1, 8−1, 27−1, 64−1, 125−1, so 6³ − 1 = 215.' },
];
const LP = {};
function viewGuide() {
  const toc = ['what', 'patterns', 'examples', 'shortcuts', 'traps', 'practice'];
  const names = { what: 'What gets asked', patterns: '5 patterns', examples: 'Worked examples', shortcuts: 'Shortcuts', traps: 'Traps', practice: 'Practice' };
  const pat = [
    ['Constant gap', '4, 9, 14, 19, ?', 'Same difference every time. Next: 24.'],
    ['Growing gap', '7, 12, 19, 28, 39, ?', 'Differences rise by a fixed step (5, 7, 9, 11). Next gap 13, so 52.'],
    ['Multiply, then adjust', '3, 7, 15, 31, ?', 'Each term × 2 + 1. Next: 63.'],
    ['Squares and cubes ± k', '2, 9, 28, 65, ?', 'n³ + 1. Next: 5³ + 1 = 126.'],
    ['Two series taking turns', '4, 25, 7, 20, 10, 15, ?', 'Odd places go 4, 7, 10; even places go 25, 20, 15. Next: 13.'],
  ];
  const ex = [
    ['SSC CGL style', '7, 12, 19, 28, 39, ?', ['Gaps: 5, 7, 9, 11.', 'The gaps go up by 2 each time, so the next gap is 13.', '39 + 13 = 52.'], '52'],
    ['Bank PO style', '3, 7, 15, 31, 63, ?', ['Gaps: 4, 8, 16, 32. They double, which hints at multiplying.', 'Check × 2 + 1: 3 × 2 + 1 = 7, 7 × 2 + 1 = 15. It holds.', '63 × 2 + 1 = 127.'], '127'],
    ['TCS NQT style', '2, 9, 28, 65, 126, ?', ['Gaps: 7, 19, 37, 61. They grow too fast for a simple step.', 'Terms sit just above cubes: 1, 8, 27, 64, 125.', 'So each term is n³ + 1, and next is 6³ + 1 = 217.'], '217'],
  ];
  return `<article class="fade article">
    <a class="tiny" href="#learn" style="text-decoration:none">← All guides</a>
    <div class="row wrap" style="gap:6px;margin:14px 0 10px"><span class="tag volt">SSC CGL</span><span class="tag volt">Bank PO</span><span class="tag volt">TCS NQT</span><span class="tag volt">CAT</span><span class="tag">4 min read</span></div>
    <h1 class="d h1">Number series: the 5 patterns behind most questions</h1>
    <p class="lead" style="margin-top:10px">Most series questions use one of five patterns. Learn to spot which one in your first three seconds, and you can answer in under ten.</p>
    <nav class="toc" aria-label="On this page">${toc.map((id) => `<a class="pill" href="#guide-series" data-act="jump" data-v="${id}">${names[id]}</a>`).join('')}</nav>

    <h2 class="d h2 speed" id="what">What gets asked</h2>
    <p>You get four to six numbers and pick the next one, or spot the wrong one. Bank prelims often carry a set of about five, SSC reasoning sections usually include a few, and placement aptitude rounds use them often. Once the patterns are familiar, they're some of the quickest marks on the paper.</p>

    <h2 class="d h2 speed" id="patterns">The 5 patterns</h2>
    <div class="grid g2">${pat.map((x, i) => `<div class="pattern"><span class="tag">${i + 1}</span> <b>${x[0]}</b><div class="ex">${x[1]}</div><p class="tiny" style="font-size:15px">${x[2]}</p></div>`).join('')}</div>

    <h2 class="d h2 speed" id="examples">Worked examples</h2>
    ${ex.map((x) => `<div class="worked"><div class="wq"><span class="lbl">${x[0]}</span><div class="d seq">${x[1]}</div></div><details><summary>Show the steps</summary><ol>${x[2].map((s) => `<li>${s}</li>`).join('')}</ol><p style="padding-bottom:14px"><b>Answer: ${x[3]}</b></p></details></div>`).join('')}

    <h2 class="d h2 speed" id="shortcuts">Shortcuts</h2>
    <div class="callout"><b>Always write the gaps first.</b> It takes three seconds and tells you which of the five patterns you're in.</div>
    <div class="callout"><b>Gaps that double or triple</b> mean the series multiplies. Test × 2 + 1, × 2 − 1 and × 3 first.</div>
    <div class="callout"><b>Numbers jumping up and down</b> almost always mean two series taking turns. Split odd and even places.</div>
    <div class="callout"><b>Know squares to 30 and cubes to 12 by heart.</b> Terms near 26, 63, 124 or 215 are a cube ± 1.</div>

    <h2 class="d h2 speed" id="traps">Traps</h2>
    <div class="trap"><b>Stopping at the first gap.</b> 2, 4, 8 can be × 2 or +2, +4. Always check one more term.</div>
    <div class="trap"><b>Missing the second series.</b> If the gaps look random, check every other term before anything else.</div>
    <div class="trap"><b>Slips under time pressure.</b> Most misses are arithmetic, not logic. Say the gap out loud in your head.</div>

    <h2 class="d h2 speed" id="practice">Practice</h2>
    <p>Five questions. Your answers count towards your progress.</p>
    ${PRACTICE.map((q, i) => { const st = LP[i]; return `<div class="pq"><span class="lbl">Question ${i + 1}</span><div class="d seq">${q.q}</div><div class="opts">${q.o.map((o) => `<button class="opt${st ? (o === q.a ? ' ok' : o === st.pick ? ' no' : '') : ''}" data-act="lp" data-v="${i}" data-o="${o}"${st ? ' disabled' : ''}>${o}</button>`).join('')}</div>${st ? `<p class="why"><b class="${st.pick === q.a ? 'go-t' : 'miss-t'}">${st.pick === q.a ? 'Right.' : 'Not quite.'}</b> ${q.w}</p>` : ''}</div>`; }).join('')}

    <div class="stickybar"><span style="flex:1"><b>Ready to go faster?</b><br><span class="tiny" style="color:inherit;opacity:.75">10 timed series questions</span></span><a class="btn v sm" href="#drill" data-act="drill" data-v="pulse">${I('bolt', 18)} Drill now</a></div>
  </article>`;
}

/* ───────── Screen: You ───────── */
function viewYou() {
  const p = profile(), st = streak(), si = speedIndex(agg(windowNow(7))), tier = tierFor(si), days = playedDays();
  const counts = {}; allAtt().forEach((a) => { const k = dayKey(a.ts); counts[k] = (counts[k] || 0) + 1; });
  const wd = new Date(istDate() + 'T00:00:00Z').getUTCDay(), first = -(11 * 7 + wd);
  let heat = '';
  for (let i = first; i < first + 84; i++) {
    const c = i > 0 ? 0 : counts[istDate(i)] || 0, l = c === 0 ? '' : c < 12 ? 'l1' : c < 25 ? 'l2' : 'l3';
    heat += `<i class="${l}"${i > 0 ? ' style="opacity:.3"' : ''} title="${istDate(i)}: ${c} answers"></i>`;
  }
  const theme = store.get('theme', 'light'), calm = store.get('calm', false);
  const bests = [['Pattern Pulse', store.get('pulseBest', 0) || 214], ['Daily Tvara', '9/10 in 58s'], ['Speed Math', 31], ['Percent Panic', 18]];
  const total = allAtt().length;
  return `<div class="fade">
    <section class="row wrap" style="gap:16px">
      <span class="avatar" style="width:68px;height:68px;font-size:24px">${initials(p.name)}</span>
      <div style="flex:1;min-width:200px"><form class="row" data-form="name" style="gap:8px"><label class="sr" for="nm">Your name</label><input id="nm" value="${esc(p.name)}" maxlength="24" style="flex:1;min-height:44px;padding:0 12px;border-radius:12px;border:1.5px solid var(--line);background:var(--s1);color:var(--ink);font:700 18px var(--f)"/><button class="btn sm ink">Save</button></form>
      <p class="tiny" style="margin-top:6px">${total} answers tracked · ${days.size} days practised · stored on this device</p></div>
    </section>

    <div class="grid g2 sec">
      <section class="card">
        <div class="tier"><span class="badge">${I('bolt', 30)}</span><div><div class="lbl">Your level</div><div class="d h2">${TIERS[tier].n}</div><p class="tiny">Speed Index ${si}${tier < 4 ? ` · ${TIERS[tier + 1].min - si} to ${TIERS[tier + 1].n}` : ''}</p></div></div>
        <div class="tiers">${TIERS.map((t, i) => `<div class="${i <= tier ? 'on' : ''}"><i></i>${t.n}</div>`).join('')}</div>
        <h3 class="lbl" style="margin-top:20px">Personal bests</h3>
        <div>${bests.map((b) => `<div class="set"><span>${esc(b[0])}</span><span class="d">${esc(b[1])}</span></div>`).join('')}</div>
      </section>
      <section class="card">
        <div class="row between"><div><div class="lbl">Streak</div><div class="row" style="gap:8px;align-items:baseline"><span class="d big" style="font-size:56px">${st.cur}</span><span class="d h3">days</span></div></div><div style="text-align:right"><div class="lbl">Best</div><div class="d h2">${st.best}</div></div></div>
        <div class="heat" style="margin-top:12px" role="img" aria-label="Practice over the last 12 weeks">${heat}</div>
        <p class="tiny" style="margin-top:8px">Last 12 weeks. Darker means more answers that day.</p>
      </section>
    </div>

    <section class="card sec">
      <div class="row between wrap"><h2 class="d h3">Friends league</h2><span class="tag">Resets Monday</span></div>
      <p class="tiny" style="margin:4px 0 6px">Weekly Speed Index among friends. Top 3 earn a badge.</p>
      ${leagueRows(false)}
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));margin-top:14px">
        <button class="btn v" data-act="invite">${I("users", 20)} Invite friends</button>
        <button class="btn line" data-act="soon"><span class="lock">${I('lock', 18)} Sign in with Google</span></button>
      </div>
      <p class="tiny" style="margin-top:8px">Sample league for the prototype. Sign-in saves your progress in the cloud and lets real friends join; it comes with accounts.</p>
    </section>

    <section class="card sec">
      <h2 class="d h3">Settings</h2>
      <div class="set"><span>Theme</span><div class="seg" role="group" aria-label="Theme">${['system', 'light', 'dark'].map((t) => `<button data-act="theme" data-v="${t}" aria-pressed="${theme === t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div></div>
      <div class="set"><label for="calm">Reduce motion</label><input id="calm" type="checkbox" data-act="calm" ${calm ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--volt)"/></div>
      <div class="set"><span>Your data</span><button class="btn sm line" data-act="export">${I('copy', 18)} Copy export</button></div>
      <div class="set"><span>Prototype</span><button class="btn sm line" data-act="reset">Clear my plays</button></div>
    </section>
  </div>`;
}

/* ───────── Screen: Brand ───────── */
function viewBrand() {
  const sw = [['Learning blue', '#2563EB', 'Main buttons and progress. Calm, trusted, easy to read white text on.'], ['Sunshine', '#FFB703', 'From the logo. Streaks, wins and the Daily button.'], ['Cloud', '#F5F7FC', 'The page. A soft cool white, easy on the eyes.'], ['Ink', '#1E2335', 'Text. Gentler than black, still very readable.'], ['Right', '#15803D', 'Correct answers.'], ['Try again', '#C2410C', 'Wrong answers, in orange rather than alarm red.']];
  return `<div class="fade">
    <a class="tiny" href="#today" style="text-decoration:none">← Back to the app</a>
    <div class="row wrap" style="gap:16px;margin:16px 0 8px"><img src="logo.webp" width="120" height="72" alt="Tvara lightning mark"/><div><h1 class="d h1">The daily speed gym for aptitude</h1><p class="lead"><span class="dev">त्वरा</span> means speed. Everything here is built to make you feel it.</p></div></div>

    <section class="card sec">
      <h2 class="d h3">What changed, and why</h2>
      <div class="stack" style="margin-top:10px">
        ${[
          ['No splash screen', 'Today\u2019s site asks for a tap before showing anything. The new home opens straight on today\u2019s challenge and your streak.'],
          ['Colours that work with the logo', 'The purple UI fought the gold lightning mark. Learning blue now carries the actions and the logo\'s yellow marks streaks and wins, so the two support each other.'],
          ['A home that is a daily routine', 'Instead of a catalogue of 8 coloured cards, Today shows the Daily, your week, your speed, and the one weak spot to fix.'],
          ['Progress you can see', 'A new Progress screen tracks every answer: Speed Index, accuracy and time per topic, trends, exam readiness and plain-language insights.'],
          ['Learn, then drill', 'Topic guides sit next to the drills and feed the same tracking, so reading and practice become one loop.'],
          ['Built for accounts', 'You has a level, streak calendar and friends league, ready for Google sign-in and cloud storage when that work starts.'],
          ['Easy on the eyes, for every age', 'Soft cool-white page, ink text instead of black, rounded headings, larger type and pastel colours per topic. Animations switch off when the phone asks for reduced motion.'],
          ['A modern tile layout', 'Today is a grid of tiles in the style of modern apps: the Daily, your week, speed, accuracy, weakest spot, readiness and friends, each one tap away. Cards and buttons have a soft 3D feel and press down when tapped.'],
        ].map((x) => `<div class="insight"><span class="ic">${I('check', 18)}</span><div><b>${x[0]}</b><p class="tiny" style="margin-top:2px;font-size:14px">${x[1]}</p></div></div>`).join('')}
      </div>
    </section>

    <h2 class="d h2 sec speed">Colour</h2>
    <div class="grid g4" style="margin-top:12px">${sw.map((s) => `<div class="sw"><div class="c" style="background:${s[1]}"></div><div class="t"><b>${s[0]}</b> <span class="tiny">${s[1]}</span><br><span class="tiny">${s[2]}</span></div></div>`).join('')}</div>
    <p class="tiny" style="margin-top:8px">Text on Sunshine is always ink; text on blue is always white. Every text colour passes the readability standard for small text, in light and dark.</p>

    <h2 class="d h2 sec speed">Type</h2>
    <div class="card" style="margin-top:12px">
      <div class="d" style="font-size:clamp(40px,9vw,72px)">8/10 in 54s</div>
      <p class="tiny">Baloo 2 for headlines and scores: round, friendly and bold, and it also has Hindi letters (<span class="dev">त्वरा</span>).</p>
      <p style="margin-top:14px;font-size:17px">Plus Jakarta Sans for reading. Modern and open, easy for a 10-year-old and comfortable for long study sessions.</p>
      <p class="tiny">Body text is 17px, larger than most sites. Numbers line up so timers don't jitter.</p>
    </div>

    <h2 class="d h2 sec speed">Motion</h2>
    <div class="card" style="margin-top:12px">
      <p class="muted">Quick and gentle, 120 to 400 ms. Tiles rise in one after another, buttons press down when tapped, and the timer bar drains from green to orange in the last seconds, without flashing.</p>
      <div class="clock" style="margin-top:14px"><span class="d t" id="demo-t">10</span><div class="track"><i id="demo-bar"></i></div></div>
      <button class="btn ink sm" data-act="demoTimer" style="margin-top:12px">Play the timer</button>
    </div>

    <h2 class="d h2 sec speed">Voice</h2>
    <div class="grid g2" style="margin-top:12px">
      <div class="do"><b>A friendly coach, kind to every age</b><p class="tiny" style="margin-top:6px;font-size:15px">"6 seconds faster than last week." "Ratios cost you the most. Two minutes on it?" "Clean run. No misses."</p></div>
      <div class="dont"><b>Not this</b><p class="tiny" style="margin-top:6px;font-size:15px">Fake counters, made-up leaderboards, "Unlock your genius!", guilt when a streak breaks.</p></div>
    </div>
  </div>`;
}

/* ───────── Router ───────── */
const ROUTES = { today: viewToday, practice: viewPractice, daily: viewDaily, drill: viewDrill, progress: viewProgress, learn: viewLearn, 'guide-series': viewGuide, you: viewYou, brand: viewBrand };
let route = 'today';
function render() {
  const view = $('#view');
  view.innerHTML = ROUTES[route]();
  shell(route);
  chartRO.disconnect();
  document.querySelectorAll('svg[data-chart]').forEach((s) => chartRO.observe(s));
  drawCharts(); drawSparks();
}
function go() {
  const h = location.hash.slice(1);
  const next = ROUTES[h] ? h : 'today';
  if (next !== route) {
    // leaving a game stops its timer
    clearInterval(D.timer); clearInterval(P.timer);
    if (D.phase === 'play') D.phase = 'intro';
    if (P.phase !== 'intro') P.phase = 'intro';
    document.body.classList.remove('focus');
  }
  route = next;
  render();
  scrollTo(0, 0);
  window.claude?.hot?.snapshot?.(() => ({ route }));
}
addEventListener('hashchange', go);

/* countdowns */
setInterval(() => document.querySelectorAll('[data-cd]').forEach((el) => {
  el.textContent = el.textContent.replace(/\d\d:\d\d:\d\d/, hms(msToMidnight()));
}), 1000);

/* ───────── Events ───────── */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act, v = el.dataset.v;
  if (act === 'closeSheet') { if (e.target === el || el.tagName !== 'DIV') $('#sheet-root').innerHTML = ''; return; }
  const p = profile();
  switch (act) {
    case 'startDaily': e.preventDefault(); if (route !== 'daily') { location.hash = 'daily'; setTimeout(startDaily, 0); } else startDaily(); break;
    case 'answerDaily': answerDaily(+v); break;
    case 'quitDaily': clearInterval(D.timer); D.phase = 'intro'; document.body.classList.remove('focus'); render(); break;
    case 'replayDaily': { const all = store.get('daily', {}); delete all[istDate()]; store.set('daily', all); D.phase = 'intro'; render(); break; }
    case 'copyShare': copy(shareText(store.get('daily', {})[istDate()], dailyNum(istDate())), 'Result copied. Paste it in your group.'); break;
    case 'drill': if (v && v !== 'pulse') toast('Only Pattern Pulse is wired up in this prototype'); break;
    case 'rounds': P.rounds = +v; render(); break;
    case 'startDrill': startDrill(); break;
    case 'answerDrill': answerDrill(+v); break;
    case 'quitDrill': clearInterval(P.timer); P.phase = 'intro'; document.body.classList.remove('focus'); render(); break;
    case 'exam': p.exam = v; store.set('profile', p); render(); break;
    case 'pfilter': practiceFilter = v; render(); break;
    case 'range': PR.n = +v; render(); break;
    case 'topic': topicSheet(v); break;
    case 'jump': e.preventDefault(); document.getElementById(v)?.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth' }); break;
    case 'lp': {
      const i = +v, q = PRACTICE[i], pick = +el.dataset.o;
      LP[i] = { pick };
      record([{ ts: Date.now(), t: 'series', ok: pick === q.a, ms: 8000, m: 'learn', sid: 'l' + istDate() }]);
      const y = scrollY; render(); scrollTo(0, y);
      break;
    }
    case 'theme': store.set('theme', v); applyTheme(); render(); break;
    case 'calm': store.set('calm', el.checked); applyTheme(); break;
    case 'invite': copy(`Join my Tvara league: tvaralabs.in/l/${encodeURIComponent(p.name.toLowerCase())}`, 'Invite link copied (prototype link)'); break;
    case 'soon': toast('Sign-in comes with accounts and cloud storage'); break;
    case 'export': copy(JSON.stringify({ profile: p, attempts: mine(), daily: store.get('daily', {}) }), 'Your data is copied'); break;
    case 'reset': store.del('att'); store.del('daily'); store.del('pulseBest'); toast('Your plays were cleared'); render(); break;
    case 'demoTimer': demoTimer(); break;
  }
});
document.addEventListener('submit', (e) => {
  if (e.target.dataset.form !== 'name') return;
  e.preventDefault();
  const v = $('#nm').value.trim().slice(0, 24);
  if (v) { const p = profile(); p.name = v; store.set('profile', p); toast('Saved'); render(); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#sheet-root').innerHTML) { $('#sheet-root').innerHTML = ''; return; }
  const n = +e.key;
  if (n >= 1 && n <= 4 && !e.target.closest('input,textarea')) {
    if (route === 'daily' && D.phase === 'play') answerDaily(n - 1);
    if (route === 'drill' && P.phase === 'play') answerDrill(n - 1);
  }
});

function demoTimer() {
  const t0 = Date.now(), bar = $('#demo-bar'), t = $('#demo-t'), c = t.parentElement;
  clearInterval(demoTimer.id);
  demoTimer.id = setInterval(() => {
    const left = Math.max(0, 10 - (Date.now() - t0) / 1000);
    t.textContent = Math.ceil(left); bar.style.transform = `scaleX(${left / 10})`; c.classList.toggle('hot', left <= 3);
    if (!left) clearInterval(demoTimer.id);
  }, 100);
}

function applyTheme() {
  const t = store.get('theme', 'light'), root = document.documentElement;
  if (t === 'system') { if (!root.dataset.viewerTheme) delete root.dataset.theme; } else root.dataset.theme = t;
  root.classList.toggle('calm', !!store.get('calm', false));
}

/* ───────── Boot ───────── */
function start(data) {
  if (document.documentElement.dataset.theme) document.documentElement.dataset.viewerTheme = '1';
  applyTheme();
  if (data && data.route && !location.hash) location.hash = data.route;
  go();
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
