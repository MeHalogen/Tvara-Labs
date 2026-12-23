/* ══════════════════════════════════════════
   Tvara — Cipher Sprint engine (pure, no DOM)
   Coding-decoding questions as asked in SSC,
   bank and placement reasoning tests.
   ══════════════════════════════════════════ */

export const WORDS = [
  'CAT', 'DOG', 'SUN', 'PEN', 'CUP', 'BOX', 'MAP', 'KEY', 'BUS', 'HAT', 'JAM', 'LOG', 'NET', 'OWL', 'RUG', 'TOY',
  'BOOK', 'CAKE', 'DESK', 'FISH', 'GOLD', 'HILL', 'KITE', 'LAMP', 'MILK', 'NEST', 'PARK', 'RAIN', 'SHIP', 'TREE', 'WIND', 'YARD',
  'BRAIN', 'CHAIR', 'DREAM', 'EAGLE', 'FRUIT', 'GLOBE', 'HOUSE', 'JUICE', 'LIGHT', 'MONEY', 'NIGHT', 'PLANT', 'QUICK', 'RIVER', 'SMILE', 'TIGER', 'WATER', 'YOUNG',
];
export const MESSAGES = ['STREAK', 'GROWTH', 'SPRINT', 'PUZZLE', 'ROCKET', 'WINNER', 'CLEVER', 'GENIUS', 'NIMBLE', 'STEADY', 'BRIGHT', 'LEGEND', 'MASTER', 'FUTURE'];

const A = 'A'.charCodeAt(0);
const L = (c) => c.charCodeAt(0) - A;            // 0..25
const C = (n) => String.fromCharCode(A + ((n % 26) + 26) % 26);
export const shift = (w, k) => [...w].map((c) => C(L(c) + k)).join('');
export const mirror = (w) => [...w].map((c) => C(25 - L(c))).join('');
export const reverse = (w) => [...w].reverse().join('');
export const alt = (w, k) => [...w].map((c, i) => C(L(c) + (i % 2 ? -k : k))).join('');
export const positions = (w) => [...w].map((c) => L(c) + 1).join('-');

function sgn(k) { return k > 0 ? `${k} forward` : `${-k} back`; }
function mapping(from, to) {
  const a = [...from], b = to.includes('-') ? to.split('-') : [...to];
  return a.map((c, i) => `${c}→${b[i]}`).join(', ');
}

/* Rules. Each: name, encode(w), describe(clueWord,clueCode,target,answer), wrong: [alt encoders]. */
function rules(rng) {
  const k = rng.pick([1, 2, 3, -1, -2]);
  const k2 = rng.pick([1, 2]);
  return [
    { id: 'shift', lvl: 1, enc: (w) => shift(w, k),
      why: (cw, cc, t, a) => `Each letter moves ${sgn(k)} in the alphabet (${mapping(cw, cc)}). So ${t}: ${mapping(t, a)}, giving ${a}.`,
      wrong: [(w) => shift(w, -k), (w) => shift(w, k + (k > 0 ? 1 : -1)), (w) => shift(reverse(w), k), (w) => alt(w, Math.abs(k))] },
    { id: 'positions', lvl: 1, enc: positions,
      why: (cw, cc, t, a) => `Each letter becomes its place in the alphabet (${mapping(cw, cc)}). So ${t}: ${mapping(t, a)}, giving ${a}.`,
      wrong: [(w) => positions(shift(w, -1)), (w) => positions(shift(w, 1)), (w) => positions(reverse(w)), (w) => [...w].map((c) => 26 - L(c)).join('-')] },
    { id: 'mirror', lvl: 2, enc: mirror,
      why: (cw, cc, t, a) => `Each letter swaps with its mirror in the alphabet: A↔Z, B↔Y, C↔X and so on (${mapping(cw, cc)}). Tip: the two positions always add up to 27. So ${t}: ${mapping(t, a)}, giving ${a}.`,
      wrong: [(w) => shift(w, 1), (w) => reverse(mirror(w)), (w) => shift(mirror(w), 1), (w) => shift(mirror(w), -1)] },
    { id: 'reverse-shift', lvl: 2, enc: (w) => shift(reverse(w), k2),
      why: (cw, cc, t, a) => `Write the word backwards, then move each letter ${k2} forward: ${cw} → ${reverse(cw)} → ${cc}. So ${t} → ${reverse(t)} → ${a}.`,
      wrong: [(w) => shift(w, k2), (w) => reverse(w), (w) => shift(reverse(w), -k2), (w) => shift(reverse(w), k2 + 1)] },
    { id: 'alternate', lvl: 3, enc: (w) => alt(w, k2),
      why: (cw, cc, t, a) => `Letters move +${k2}, −${k2}, +${k2}… in turn (${mapping(cw, cc)}). So ${t}: ${mapping(t, a)}, giving ${a}.`,
      wrong: [(w) => alt(w, -k2), (w) => shift(w, k2), (w) => alt(w, k2 + 1), (w) => shift(w, -k2)] },
    { id: 'mirror-reverse', lvl: 3, enc: (w) => reverse(mirror(w)),
      why: (cw, cc, t, a) => `Swap each letter with its mirror (A↔Z, B↔Y…), then write the result backwards: ${cw} → ${mirror(cw)} → ${cc}. So ${t} → ${mirror(t)} → ${a}.`,
      wrong: [mirror, (w) => reverse(w), (w) => reverse(shift(w, 1)), (w) => shift(mirror(w), 1)] },
  ];
}

/* One question. kind: 'encode' (find the code of a word) or 'decode'
   (find the word for a code). level 1..3 picks the rule family. */
export function makeQuestion(rng, level, kind = 'encode') {
  const pool = rules(rng).filter((r) => r.lvl === level);
  const rule = rng.pick(pool);
  const len = level === 1 ? rng.pick([3, 4]) : rng.pick([4, 5]);
  const words = WORDS.filter((w) => w.length === len);
  const [clue, target] = rng.shuffle(words);
  const clueCode = rule.enc(clue);
  const targetCode = rule.enc(target);
  if (kind === 'decode' && rule.id !== 'positions') {
    // options are real words; exactly one encodes to the shown code
    const others = rng.shuffle(words.filter((w) => w !== target && w !== clue && rule.enc(w) !== targetCode)).slice(0, 3);
    return {
      rule: rule.id, kind, level,
      prompt: `If ${clue} is written as ${clueCode}, which word is written as ${targetCode}?`,
      answer: target,
      options: rng.shuffle([target, ...others]),
      why: rule.why(clue, clueCode, target, targetCode).replace(/giving \w+\.$/, `so ${targetCode} is ${target}.`),
    };
  }
  const opts = new Set([targetCode]);
  for (const f of rng.shuffle(rule.wrong)) { if (opts.size >= 4) break; const v = f(target); if (v !== targetCode) opts.add(v); }
  // fill: tweak one letter or number of the answer
  let guard = 0;
  while (opts.size < 4 && guard++ < 50) {
    if (targetCode.includes('-')) {
      const parts = targetCode.split('-'); const i = rng.int(0, parts.length - 1);
      parts[i] = String(Math.max(1, Math.min(26, +parts[i] + rng.pick([-1, 1, 2]))));
      opts.add(parts.join('-'));
    } else {
      const i = rng.int(0, targetCode.length - 1);
      opts.add(targetCode.slice(0, i) + C(L(targetCode[i]) + rng.pick([-1, 1])) + targetCode.slice(i + 1));
    }
  }
  return {
    rule: rule.id, kind: 'encode', level,
    prompt: `If ${clue} is written as ${clueCode}, how is ${target} written?`,
    answer: targetCode,
    options: rng.shuffle([...opts]),
    why: rule.why(clue, clueCode, target, targetCode),
  };
}

/* A daily set: six questions rising in difficulty, plus the hidden word. */
export function makeSet(rng, count = 6) {
  const plan = [[1, 'encode'], [1, 'encode'], [2, 'encode'], [2, 'decode'], [3, 'encode'], [3, 'decode']].slice(0, count);
  const qs = plan.map(([lvl, kind]) => makeQuestion(rng, lvl, kind));
  const message = rng.pick(MESSAGES);
  return { questions: qs, message };
}
