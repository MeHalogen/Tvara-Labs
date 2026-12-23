/* ══════════════════════════════════════════
   Tvara — Number Bridge engine (pure, no DOM)
   Combine number tiles with + − × ÷ to reach a
   target. Whole numbers only, no negatives.
   ══════════════════════════════════════════ */

export const OPS = ['+', '−', '×', '÷'];

export function apply(a, op, b) {
  switch (op) {
    case '+': return a + b;
    case '−': return a - b >= 0 ? a - b : null;
    case '×': return a * b;
    case '÷': return b !== 0 && a % b === 0 ? a / b : null;
    default: return null;
  }
}

/* Shortest way to reach target from nums (multiset), up to maxSteps.
   Returns array of steps [{a, op, b, r}] or null. */
export function solve(nums, target, maxSteps = 4) {
  if (nums.includes(target)) return [];
  const seen = new Map(); // key -> remaining depth already explored
  let best = null;
  const rec = (arr, path, depth) => {
    if (best && path.length >= best.length) return;
    if (depth === 0 || arr.length < 2) return;
    const key = [...arr].sort((x, y) => x - y).join(',');
    if ((seen.get(key) || -1) >= depth) return;
    seen.set(key, depth);
    for (let i = 0; i < arr.length; i++) {
      for (let j = 0; j < arr.length; j++) {
        if (i === j) continue;
        for (const op of OPS) {
          if ((op === '+' || op === '×') && j < i) continue; // commutative
          const r = apply(arr[i], op, arr[j]);
          if (r === null || r === arr[i] && (op === '×' || op === '÷') && arr[j] === 1) continue;
          if (op === '−' && r === 0) continue;
          const step = { a: arr[i], op, b: arr[j], r };
          if (r === target) {
            if (!best || path.length + 1 < best.length) best = [...path, step];
            continue;
          }
          const rest = arr.filter((_, k) => k !== i && k !== j);
          rest.push(r);
          rec(rest, [...path, step], depth - 1);
        }
      }
    }
  };
  // iterative deepening keeps the first found solution the shortest
  for (let d = 1; d <= maxSteps; d++) {
    seen.clear();
    rec(nums, [], d);
    if (best) return best;
  }
  return null;
}

/* Puzzle: 5 tiles and a target whose shortest solution needs `par` steps. */
export function generate(rng, par = 3) {
  for (let tries = 0; tries < 400; tries++) {
    const smalls = Array.from({ length: 4 }, () => rng.int(1, 10));
    const big = rng.pick([12, 15, 20, 25, 50]);
    const tiles = rng.shuffle([...smalls, big]);
    // build a random target by actually combining `par` times
    let pool = [...tiles];
    for (let s = 0; s < par; s++) {
      const i = rng.int(0, pool.length - 1);
      let j = rng.int(0, pool.length - 2); if (j >= i) j++;
      const op = rng.pick(OPS);
      const r = apply(pool[i], op, pool[j]);
      if (r === null || r === 0) { pool = null; break; }
      const rest = pool.filter((_, k) => k !== i && k !== j);
      rest.push(r);
      pool = rest;
    }
    if (!pool) continue;
    const target = pool[pool.length - 1];
    const lo = par === 2 ? 10 : par === 3 ? 30 : 60;
    if (target < lo || target > 400 || tiles.includes(target)) continue;
    const sol = solve(tiles, target, par);
    if (!sol || sol.length !== par) continue; // must not be reachable faster
    return { tiles, target, par, solution: sol };
  }
  return null;
}

export function stepText(s) { return `${s.a} ${s.op} ${s.b} = ${s.r}`; }
