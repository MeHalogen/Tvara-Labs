/* ══════════════════════════════════════════
   Tvara — Symbol Algebra engine (pure, no DOM)
   Emoji equations: find each symbol's value,
   then answer the final line (BODMAS applies).
   ══════════════════════════════════════════ */

export const SETS = [
  ['🍎', '🍌', '🍇'], ['🥭', '🍵', '🪔'], ['🐯', '🐘', '🦚'], ['🚗', '🚲', '🚀'],
  ['🍩', '🧁', '🍪'], ['⚽', '🏏', '🎾'], ['🌞', '🌙', '⭐'], ['🎸', '🥁', '🎺'],
];

// Expression tokens: numbers are symbol indexes {s:i}, operators are strings
function evalTokens(tokens, vals) {
  // standard precedence: × and ÷ before + and −
  const nums = [], ops = [];
  const prec = (o) => (o === '×' || o === '÷' ? 2 : 1);
  const apply = () => {
    const b = nums.pop(), a = nums.pop(), o = ops.pop();
    nums.push(o === '+' ? a + b : o === '−' ? a - b : o === '×' ? a * b : a / b);
  };
  for (const t of tokens) {
    if (typeof t === 'object') nums.push(vals[t.s]);
    else { while (ops.length && prec(ops[ops.length - 1]) >= prec(t)) apply(); ops.push(t); }
  }
  while (ops.length) apply();
  return nums[0];
}

export function tokensText(tokens, set) {
  return tokens.map((t) => (typeof t === 'object' ? set[t.s] : ` ${t} `)).join('');
}
function tokensWithValues(tokens, vals) {
  return tokens.map((t) => (typeof t === 'object' ? String(vals[t.s]) : ` ${t} `)).join('');
}

// Explain left-to-right with × first, e.g. "4 × 3 = 12 first, then 10 + 12 = 22"
export function explainEval(tokens, vals) {
  const items = tokens.map((t) => (typeof t === 'object' ? vals[t.s] : t));
  const parts = [];
  const step = (arr, opsSet) => {
    for (let i = 1; i < arr.length; i += 2) {
      if (opsSet.includes(arr[i])) {
        const a = arr[i - 1], o = arr[i], b = arr[i + 1];
        const v = o === '+' ? a + b : o === '−' ? a - b : o === '×' ? a * b : a / b;
        parts.push(`${a} ${o} ${b} = ${v}`);
        arr.splice(i - 1, 3, v);
        i -= 2;
      }
    }
  };
  const hasMul = items.some((x) => x === '×' || x === '÷');
  const hasAdd = items.some((x) => x === '+' || x === '−');
  step(items, ['×', '÷']);
  step(items, ['+', '−']);
  if (hasMul && hasAdd) return `Multiply first, then add or subtract: ${parts.join(', then ')}.`;
  return `${parts.join(', then ')}.`;
}

const S = (i) => ({ s: i });

/* level: 1 easy (one symbol per line, + and −), 2 medium (BODMAS in the
   final line), 3 hard (two symbols tied together, solve both at once). */
export function generate(rng, level = 2, setIndex = null) {
  const set = setIndex === null ? rng.pick(SETS) : SETS[setIndex % SETS.length];
  for (let tries = 0; tries < 200; tries++) {
    const a = rng.int(2, 12), b = rng.int(1, 10), c = rng.int(2, 6);
    if (a === b || b === c || a === c) continue;
    const vals = [a, b, c];
    const rows = [];
    const steps = [];
    if (level < 3) {
      const k = rng.int(2, 3);
      rows.push({ tokens: Array.from({ length: k }, () => S(0)).flatMap((t, i) => (i ? ['+', t] : [t])) });
      steps.push(`Row 1: ${k} × ${set[0]} = ${k * a}, so ${set[0]} = ${k * a} ÷ ${k} = ${a}.`);
      const m = rng.int(1, 2);
      const r2 = [S(0), ...Array.from({ length: m }, () => ['+', S(1)]).flat()];
      rows.push({ tokens: r2 });
      steps.push(`Row 2: ${a} + ${m === 1 ? set[1] : `2 × ${set[1]}`} = ${a + m * b}, so ${m === 1 ? set[1] : `2 × ${set[1]}`} = ${m * b}${m === 2 ? `, and ${set[1]} = ${b}` : ''}.`);
      const useMul = level === 2 && rng.next() < 0.5;
      if (useMul) {
        rows.push({ tokens: [S(1), '×', S(2)] });
        steps.push(`Row 3: ${b} × ${set[2]} = ${b * c}, so ${set[2]} = ${b * c} ÷ ${b} = ${c}.`);
      } else if (b > c) {
        rows.push({ tokens: [S(1), '−', S(2)] });
        steps.push(`Row 3: ${b} − ${set[2]} = ${b - c}, so ${set[2]} = ${b} − ${b - c} = ${c}.`);
      } else {
        rows.push({ tokens: [S(1), '+', S(2)] });
        steps.push(`Row 3: ${b} + ${set[2]} = ${b + c}, so ${set[2]} = ${b + c} − ${b} = ${c}.`);
      }
    } else {
      // A + B = s and A − B = d  →  A = (s + d) / 2
      if (a <= b) continue;
      rows.push({ tokens: [S(0), '+', S(1)] });
      rows.push({ tokens: [S(0), '−', S(1)] });
      steps.push(`Rows 1 and 2: add them and ${set[1]} cancels: 2 × ${set[0]} = ${a + b} + ${a - b} = ${2 * a}, so ${set[0]} = ${a}.`);
      steps.push(`Then from row 1: ${set[1]} = ${a + b} − ${a} = ${b}.`);
      rows.push({ tokens: [S(2), '×', S(2), '+', S(1)] });
      steps.push(`Row 3: ${set[2]} × ${set[2]} + ${b} = ${c * c + b}, so ${set[2]} × ${set[2]} = ${c * c} and ${set[2]} = ${c}.`);
    }
    rows.forEach((r) => { r.value = evalTokens(r.tokens, vals); });

    // final question
    const Q = level === 1
      ? rng.pick([[S(0), '+', S(1), '+', S(2)], [S(0), '−', S(1), '+', S(2)], [S(0), '+', S(2), '−', S(1)]])
      : rng.pick([[S(0), '+', S(1), '×', S(2)], [S(0), '×', S(2), '−', S(1)], [S(1), '+', S(0), '×', S(2)], [S(0), '−', S(1), '×', S(2)], [S(2), '×', S(1), '+', S(0)]]);
    const answer = evalTokens(Q, vals);
    if (!Number.isInteger(answer) || answer < 0 || answer > 200) continue;
    // the trap answer (working left to right) must differ, so BODMAS matters
    if (level > 1) {
      const leftToRight = Q.reduce((acc, t, i) => {
        if (i === 0) return vals[t.s];
        if (typeof t === 'object') return acc;
        const v = vals[Q[i + 1].s];
        return t === '+' ? acc + v : t === '−' ? acc - v : t === '×' ? acc * v : acc / v;
      }, 0);
      if (leftToRight === answer) continue;
    }
    steps.push(`Final line: ${tokensWithValues(Q, vals)}. ${explainEval(Q, vals)}`);
    return { level, set, vals, rows, question: Q, answer, steps };
  }
  throw new Error('could not generate');
}

export { evalTokens };
