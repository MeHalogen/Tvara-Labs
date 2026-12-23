/* ══════════════════════════════════════════
   Tvara — Daily Tvara
   One shared 90-second aptitude challenge per day (IST).
   Same 10 questions for everyone, generated from the date.
   ══════════════════════════════════════════ */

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

/* ── Seeded PRNG ── */
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── Question generators ── */
function makeGen(rnd) {
  const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  // Build 4 unique options around the answer
  const options = (answer, spread = [1, 2, 10, -1, -2, -10]) => {
    const set = new Set([answer]);
    const cands = shuffle(spread.map((d) => answer + d).filter((v) => v > 0 && v !== answer));
    for (const c of cands) { if (set.size >= 4) break; set.add(c); }
    let k = 3;
    while (set.size < 4) { set.add(answer + k); k++; }
    return shuffle([...set]);
  };
  const isPrime = (n) => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };

  const gens = {
    multiply() {
      const a = int(12, 29), b = int(6, 19), ans = a * b;
      return { topic: 'Speed maths', q: `${a} × ${b} = ?`, ans, opts: options(ans, [a, -a, 10, -10, b, -b]),
        why: `${a} × ${b} = ${a} × ${b - (b % 10)} + ${a} × ${b % 10} = ${ans}.` };
    },
    percent() {
      let p, n, ans;
      do { p = pick([5, 10, 12, 15, 20, 25, 30, 40, 45, 60]); n = int(4, 32) * 25; ans = (p * n) / 100; } while (!Number.isInteger(ans) || ans < 6);
      return { topic: 'Percentages', q: `${p}% of ${n} = ?`, ans, opts: options(ans, [5, -5, 10, -10, 2, -2]),
        why: `${p}% of ${n} = ${n} × ${p} ÷ 100 = ${ans}.` };
    },
    series() {
      const kind = pick(['ap', 'gp', 'diff']);
      let seq, ans, why;
      if (kind === 'ap') {
        const s = int(3, 30), d = int(3, 13);
        seq = [0, 1, 2, 3].map((i) => s + i * d); ans = s + 4 * d; why = `Each term goes up by ${d}.`;
      } else if (kind === 'gp') {
        const s = int(2, 6), r = pick([2, 3]);
        seq = [0, 1, 2, 3].map((i) => s * r ** i); ans = s * r ** 4; why = `Each term is multiplied by ${r}.`;
      } else {
        const s = int(2, 15), d = int(1, 4);
        seq = [s]; for (let i = 1; i < 4; i++) seq.push(seq[i - 1] + d + (i - 1) * 2);
        ans = seq[3] + d + 6; why = `The gaps grow by 2 each time: +${d}, +${d + 2}, +${d + 4}, then +${d + 6}.`;
      }
      return { topic: 'Number series', q: `${seq.join(', ')}, ?`, ans, opts: options(ans, [2, -2, 4, -4, 1, -1]), why };
    },
    prime() {
      const primes = [], comps = [];
      for (let n = 31; n < 120; n++) (isPrime(n) ? primes : comps).push(n);
      const tricky = comps.filter((n) => n % 2 && n % 5); // odd composites like 51, 57, 91 that look prime
      const ans = pick(primes);
      const set = new Set([ans]);
      while (set.size < 4) set.add(pick(tricky.length ? tricky : comps));
      return { topic: 'Number sense', q: 'Which of these is a prime number?', ans, opts: shuffle([...set]),
        why: `${ans} has no divisor other than 1 and itself. The others factor, for example ${[...set].filter((x) => x !== ans).map((x) => { for (let i = 3; i < x; i++) if (x % i === 0) return `${x} = ${i} × ${x / i}`; return `${x}`; })[0]}.` };
    },
    discount() {
      const mrp = int(2, 15) * 100, d = pick([10, 20, 25, 30, 40]);
      const ans = mrp - (mrp * d) / 100;
      return { topic: 'Profit and discount', q: `A ₹${mrp} item is ${d}% off. Sale price?`, ans: ans, opts: options(ans, [50, -50, 25, -25, 100, -100]),
        why: `${d}% of ${mrp} is ${(mrp * d) / 100}, so ${mrp} − ${(mrp * d) / 100} = ₹${ans}.` };
    },
    average() {
      const avg = int(20, 70);
      const a = avg + int(-12, 12), b = avg + int(-12, 12), c = avg + int(-12, 12);
      const d = 4 * avg - a - b - c;
      return { topic: 'Averages', q: `Average of ${a}, ${b}, ${c} and ${d}?`, ans: avg, opts: options(avg, [1, -1, 2, -2, 3, -3]),
        why: `Sum = ${a + b + c + d}, and ${a + b + c + d} ÷ 4 = ${avg}.` };
    },
    ratio() {
      const a = int(1, 5), b = a + int(1, 4), unit = int(4, 15), total = (a + b) * unit;
      const ans = b * unit;
      return { topic: 'Ratios', q: `Split ${total} in the ratio ${a}:${b}. The larger share?`, ans, opts: options(ans, [unit, -unit, a, -a, 2 * unit]),
        why: `${a}+${b} = ${a + b} parts, each part is ${total} ÷ ${a + b} = ${unit}, so ${b} × ${unit} = ${ans}.` };
    },
    speed() {
      const s = pick([36, 48, 54, 60, 72, 80, 90]), t = pick([1.5, 2, 2.5, 3, 4]);
      const ans = s * t;
      return { topic: 'Speed and distance', q: `${s} km/h for ${t} hours covers how many km?`, ans, opts: options(ans, [s / 2, -s / 2, 10, -10, s]),
        why: `Distance = speed × time = ${s} × ${t} = ${ans} km.` };
    },
    square() {
      const n = int(13, 35), ans = n * n;
      return { topic: 'Squares', q: `${n}² = ?`, ans, opts: options(ans, [n, -n, 2 * n, 10, -10]),
        why: `${n}² = (${n - (n % 10)} + ${n % 10})² = ${(n - (n % 10)) ** 2} + ${2 * (n - (n % 10)) * (n % 10)} + ${(n % 10) ** 2} = ${ans}.` };
    },
    oddOne() {
      const k = pick([6, 7, 8, 9, 11, 12, 13]);
      const mults = shuffle([3, 4, 5, 6, 7, 8, 9]).slice(0, 3).map((m) => m * k);
      let odd = mults[0] + pick([1, 2, -1, -2, 3]);
      while (odd % k === 0) odd += 1;
      const ans = odd;
      return { topic: 'Reasoning', q: 'Which number does not belong?', ans, opts: shuffle([...mults, odd]),
        why: `${mults.join(', ')} are all multiples of ${k}. ${odd} is not.` };
    },
  };
  return { gens, shuffle };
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
