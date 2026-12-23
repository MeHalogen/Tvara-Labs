/* ══════════════════════════════════════════
   Tvara — Question generators
   Shared by Daily Tvara and the topic practice sets.
   Every question: { topic, q, ans, opts[4], why }
   ══════════════════════════════════════════ */

/* ── Seeded PRNG ── */
export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── Question generators ── */
export function makeGen(rnd) {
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
