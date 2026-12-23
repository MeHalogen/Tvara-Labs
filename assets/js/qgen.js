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

  // ── Practice-only generators ──
  // Kept out of `gens` on purpose: Daily Tvara shuffles Object.keys(gens), so adding
  // keys there would change every past and future Daily puzzle.
  const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const letterAt = (n) => L[((n - 1) % 26 + 26) % 26];
  const pos = (ch) => L.indexOf(ch) + 1;
  const uniq4 = (ans, cands) => {
    const set = new Set([ans]);
    for (const c of shuffle(cands)) { if (set.size >= 4) break; if (c !== ans && c !== '' && c != null) set.add(c); }
    return shuffle([...set]);
  };
  const NAMES = ['Asha', 'Ravi', 'Meera', 'Kabir', 'Neha', 'Arjun', 'Tara', 'Vikram', 'Isha', 'Dev', 'Pooja', 'Rohan'];
  const MEN = ['Ravi', 'Kabir', 'Arjun', 'Vikram', 'Dev', 'Rohan'];
  const WOMEN = ['Asha', 'Meera', 'Neha', 'Tara', 'Isha', 'Pooja'];

  const extra = {
    timeWork() {
      const pairs = [[6, 3], [12, 6], [10, 15], [20, 30], [12, 4], [24, 12], [18, 9], [36, 12], [15, 10], [40, 10], [21, 42], [20, 5], [30, 15], [8, 24]];
      const [a, b] = pick(pairs), ans = (a * b) / (a + b);
      return { topic: 'Time and work', q: `A finishes a job in ${a} days and B in ${b} days. Working together, how many days?`, ans,
        opts: options(ans, [1, -1, 2, -2, 3]),
        why: `A does 1/${a} and B does 1/${b} of the job a day. Together that is ${a + b}/${a * b}, so ${a * b} ÷ ${a + b} = ${ans} days.` };
    },
    interest() {
      if (rnd() < 0.5) {
        const P = int(4, 40) * 1000, R = pick([5, 6, 8, 10, 12]), T = pick([2, 3, 4, 5]);
        const ans = (P * R * T) / 100;
        return { topic: 'Simple interest', q: `Simple interest on ₹${P} at ${R}% a year for ${T} years?`, ans,
          opts: options(ans, [P / 100, -P / 100, (P * R) / 100, -(P * R) / 100, 100]),
          why: `SI = P × R × T ÷ 100 = ${P} × ${R} × ${T} ÷ 100 = ₹${ans}.` };
      }
      const P = int(10, 100) * 100, R = pick([10, 20]);
      const ans = Math.round(P * ((1 + R / 100) ** 2 - 1));
      const si = (P * R * 2) / 100;
      return { topic: 'Compound interest', q: `Compound interest on ₹${P} at ${R}% a year for 2 years?`, ans,
        opts: options(ans, [si - ans, 10, -10, 100, -100]),
        why: `Amount = ${P} × ${1 + R / 100} × ${1 + R / 100} = ${P + ans}, so CI = ${P + ans} − ${P} = ₹${ans}. Simple interest would be only ₹${si}.` };
    },
    mixture() {
      let x, y, a, b, ans;
      do {
        x = int(1, 5); y = int(1, 5); a = pick([10, 20, 30, 40]); b = pick([50, 60, 70, 80, 90]);
        ans = (x * a + y * b) / (x + y);
      } while (!Number.isInteger(ans));
      return { topic: 'Mixtures', q: `${x} L of a ${a}% acid solution is mixed with ${y} L of a ${b}% solution. What percent acid is the mix?`, ans,
        opts: options(ans, [5, -5, 10, -10, 2, -2].filter((d) => ans + d < 100)),
        why: `Acid = ${x} × ${a}% + ${y} × ${b}% = ${(x * a + y * b) / 100} L in ${x + y} L, which is ${ans}%.` };
    },
    simplify() {
      const a = int(10, 60), b = int(3, 12), c = int(3, 12), e = int(2, 9), d = e * int(2, 12);
      const ans = a + b * c - d / e;
      return { topic: 'Simplification', q: `${a} + ${b} × ${c} − ${d} ÷ ${e} = ?`, ans,
        opts: options(ans, [(a + b) * c - d / e - ans, d / e, -(d / e), 2, -2, 10].filter((v) => v !== 0)),
        why: `Multiply and divide first: ${b} × ${c} = ${b * c} and ${d} ÷ ${e} = ${d / e}. Then ${a} + ${b * c} − ${d / e} = ${ans}.` };
    },
    di() {
      const y0 = int(2019, 2022), base = int(3, 10) * 20, p = pick([5, 10, 15, 20, 25, 30, 40, 50]);
      const next = base + (base * p) / 100;
      const prev = base - int(1, 3) * 10, after = next + int(-2, 4) * 10;
      return { topic: 'Data interpretation', q: `Sales (₹ lakh): ${y0}: ${prev}, ${y0 + 1}: ${base}, ${y0 + 2}: ${next}, ${y0 + 3}: ${after}. By what percent did sales grow from ${y0 + 1} to ${y0 + 2}?`, ans: p,
        opts: options(p, [5, -5, 10, -10]),
        why: `The rise is ${next} − ${base} = ${next - base}. ${next - base} ÷ ${base} × 100 = ${p}%.` };
    },
    letterSeries() {
      const start = int(1, 8), step = pick([2, 3, 4, 5, -2, -3]);
      const first = step > 0 ? start : 26 - start;
      const seq = [0, 1, 2, 3].map((i) => letterAt(first + i * step));
      const ans = letterAt(first + 4 * step);
      return { topic: 'Letter series', q: `${seq.join(', ')}, ?`, ans,
        opts: uniq4(ans, [letterAt(first + 4 * step + 1), letterAt(first + 4 * step - 1), letterAt(first + 5 * step), letterAt(first + 3 * step + 1)]),
        why: `Each letter moves ${Math.abs(step)} places ${step > 0 ? 'forward' : 'back'} in the alphabet: ${seq[3]} (${pos(seq[3])}) ${step > 0 ? '+' : '−'} ${Math.abs(step)} = ${ans} (${pos(ans)}).` };
    },
    coding() {
      const words = ['CAT', 'DOG', 'SUN', 'PEN', 'BOOK', 'LAMP', 'FISH', 'MILK', 'ROSE', 'TREE', 'GOLD', 'RAIN', 'STAR', 'BIRD', 'CAKE'];
      const [w1, w2] = shuffle(words).slice(0, 2);
      const k = pick([1, 2, 3, -1, -2]);
      const enc = (w, s) => [...w].map((ch) => letterAt(pos(ch) + s)).join('');
      const ans = enc(w2, k);
      return { topic: 'Coding-decoding', q: `If ${w1} is coded as ${enc(w1, k)}, how is ${w2} coded?`, ans,
        opts: uniq4(ans, [enc(w2, k + 1), enc(w2, k - 1), enc(w2, -k), enc(w2, 2 * k), [...ans].reverse().join('')].filter((c) => c !== w2)),
        why: `Each letter moves ${Math.abs(k)} place${Math.abs(k) > 1 ? 's' : ''} ${k > 0 ? 'forward' : 'back'} (${w1[0]} → ${enc(w1, k)[0]}). So ${w2} becomes ${ans}.` };
    },
    bloodRelation() {
      // Each item says which names must be men (m) or women (f), so roles like "brother" always match.
      const m = shuffle(MEN), f = shuffle(WOMEN), any = shuffle(NAMES);
      const bank = [
        () => { const p1 = f[0];
          return { q: `Pointing to a man, ${p1} says, "He is the son of my father's father's only son." How is the man related to ${p1}?`, ans: 'Brother', wrong: ['Cousin', 'Uncle', 'Father'],
            why: `Her father's father's only son is her father. Her father's son is her brother.` }; },
        () => { const p1 = m[0], p2 = f[0], p3 = any.find((x) => x !== p1 && x !== p2);
          return { q: `${p1} is ${p2}'s brother. ${p2} is ${p3}'s daughter. How is ${p1} related to ${p3}?`, ans: 'Son', wrong: ['Brother', 'Nephew', 'Father'],
            why: `${p2} is ${p3}'s child, and ${p1} is ${p2}'s brother, so ${p1} is ${p3}'s son.` }; },
        () => { const p1 = m[0];
          return { q: `Pointing to a woman, ${p1} says, "Her mother is my mother's only daughter." How is the woman related to ${p1}?`, ans: 'Niece', wrong: ['Sister', 'Daughter', 'Cousin'],
            why: `${p1}'s mother's only daughter is ${p1}'s sister. The woman's mother is that sister, so the woman is ${p1}'s niece.` }; },
        () => { const p1 = m[0], p2 = f[0], p3 = f[1];
          return { q: `${p1} is ${p2}'s husband. ${p3} is ${p2}'s mother. How is ${p3} related to ${p1}?`, ans: 'Mother-in-law', wrong: ['Mother', 'Aunt', 'Sister-in-law'],
            why: `${p3} is the mother of ${p1}'s wife, which makes her ${p1}'s mother-in-law.` }; },
        () => { const p2 = m[0], p1 = any.find((x) => x !== p2);
          return { q: `${p1}'s father is the only son of ${p2}'s father. How is ${p2} related to ${p1}?`, ans: 'Father', wrong: ['Grandfather', 'Uncle', 'Brother'],
            why: `${p2} is a son of his father, and that father has only one son, so the only son is ${p2} himself. So ${p2} is ${p1}'s father.` }; },
        () => { const p1 = f[0], p2 = m[0], p3 = any.find((x) => x !== p1 && x !== p2);
          return { q: `${p1} is the sister of ${p2}. ${p2} is the father of ${p3}. How is ${p1} related to ${p3}?`, ans: 'Aunt', wrong: ['Mother', 'Grandmother', 'Cousin'],
            why: `${p1} is the sister of ${p3}'s father, so she is ${p3}'s aunt (father's sister).` }; },
      ];
      const it = pick(bank)();
      return { topic: 'Blood relations', q: it.q, ans: it.ans, opts: shuffle([it.ans, ...it.wrong]), why: it.why };
    },
    syllogism() {
      const O = ['Only I follows', 'Only II follows', 'Both follow', 'Neither follows'];
      const bank = [
        { s: 'All pens are tools. All tools are useful.', c: ['All pens are useful.', 'All useful things are pens.'], ans: 0,
          why: 'All A are B and all B are C give all A are C, so I follows. It cannot be reversed, so II does not.' },
        { s: 'Some books are red. All red things are cheap.', c: ['Some books are cheap.', 'All books are cheap.'], ans: 0,
          why: 'The red books are cheap, so some books are cheap (I). Nothing is said about the other books, so II does not follow.' },
        { s: 'All roses are flowers. Some flowers are red.', c: ['Some roses are red.', 'Some flowers are roses.'], ans: 1,
          why: 'The red flowers may not include any roses, so I does not follow. All roses are flowers, so some flowers are roses (II).' },
        { s: 'No cat is a dog. All dogs are pets.', c: ['Some pets are not cats.', 'No pet is a cat.'], ans: 0,
          why: 'The pets that are dogs are not cats, so I follows. Other pets could be cats, so II does not.' },
        { s: 'Some cups are plates. Some plates are spoons.', c: ['Some cups are spoons.', 'No cup is a spoon.'], ans: 3,
          why: 'Two "some" statements give no definite link between cups and spoons, so neither I nor II follows.' },
        { s: 'All bikes are cars. No car is a bus.', c: ['No bike is a bus.', 'Some cars are bikes.'], ans: 2,
          why: 'Bikes sit inside cars and no car is a bus, so no bike is a bus (I). All bikes are cars, so some cars are bikes (II).' },
      ];
      const it = pick(bank);
      return { topic: 'Syllogisms', q: `${it.s} Conclusions: I. ${it.c[0]} II. ${it.c[1]}`, ans: O[it.ans], opts: O.slice(), why: it.why };
    },
    seating() {
      // Five people in a row facing north. The clue pattern always has one answer:
      // P1 at the left end, P2, P3 in the middle, P4 immediately right of P3, P5 at the right end.
      const n = shuffle(NAMES).slice(0, 5);
      const row = n; // index 0 = left end
      const clues = `${row[2]} sits in the middle. ${row[3]} sits immediately to the right of ${row[2]}. ${row[0]} sits at an end but not next to ${row[3]}. ${row[1]} does not sit at an end.`;
      const asks = [
        { q: 'Who sits at the right end?', ans: row[4] },
        { q: `Who sits between ${row[0]} and ${row[2]}?`, ans: row[1] },
        { q: 'Who is second from the right end?', ans: row[3] },
        { q: `Who sits immediately to the left of ${row[2]}?`, ans: row[1] },
      ];
      const a = pick(asks);
      return { topic: 'Seating arrangement', q: `${n.slice().sort().join(', ')} sit in a row facing north. ${clues} ${a.q}`, ans: a.ans,
        opts: uniq4(a.ans, row.filter((x) => x !== a.ans && !a.q.includes(x)).concat(row.filter((x) => x !== a.ans))),
        why: `${row[2]} is in seat 3 and ${row[3]} in seat 4. ${row[0]} cannot take seat 5 next to ${row[3]}, so takes seat 1. ${row[1]} is not at an end, so takes seat 2, leaving seat 5 for ${row[4]}. Order from left: ${row.join(', ')}.` };
    },
  };

  return { gens, extra, shuffle };
}
