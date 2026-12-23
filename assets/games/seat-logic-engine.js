/* ══════════════════════════════════════════
   Tvara — Seat Logic puzzle engine (pure, no DOM)
   Linear seating arrangement puzzles with exactly
   one solution, plus a step-by-step deduction.
   Seats are numbered 1..n from left to right as
   you look at them; "left" means a lower number.
   ══════════════════════════════════════════ */

export const NAMES = ['Asha', 'Bharat', 'Chitra', 'Dev', 'Esha', 'Farhan', 'Gauri'];

export function permutations(n) {
  const out = [];
  const a = [...Array(n).keys()];
  const rec = (k) => {
    if (k === n) { out.push([...a]); return; }
    for (let i = k; i < n; i++) { [a[k], a[i]] = [a[i], a[k]]; rec(k + 1); [a[k], a[i]] = [a[i], a[k]]; }
  };
  rec(0);
  return out; // each entry: pos[person] = seat index
}

const ORD = ['', 'second', 'third'];

// Clue factory. Each clue: { type, who:[persons], test(pos,n), text(names,n), abs:boolean }
function clue(type, who, extra = {}) { return { type, who, ...extra }; }

export function testClue(c, pos, n) {
  const [x, y, z] = c.who.map((p) => pos[p]);
  switch (c.type) {
    case 'end': return x === 0 || x === n - 1;
    case 'notEnd': return x !== 0 && x !== n - 1;
    case 'middle': return x === (n - 1) / 2;
    case 'fromLeft': return x === c.k;
    case 'fromRight': return x === n - 1 - c.k;
    case 'immLeft': return x === y - 1;
    case 'neighbours': return Math.abs(x - y) === 1;
    case 'notNeighbours': return Math.abs(x - y) !== 1;
    case 'gap': return Math.abs(x - y) === c.k + 1;
    case 'leftOf': return x < y;
    case 'between': return z > Math.min(x, y) && z < Math.max(x, y);
    default: return false;
  }
}

export function clueText(c, names, n) {
  const [X, Y, Z] = c.who.map((p) => names[p]);
  switch (c.type) {
    case 'end': return `${X} sits at one of the two ends.`;
    case 'notEnd': return `${X} does not sit at either end.`;
    case 'middle': return `${X} sits in the middle seat.`;
    case 'fromLeft': return c.k === 0 ? `${X} sits at the left end.` : `${X} sits ${ORD[c.k]} from the left end.`;
    case 'fromRight': return c.k === 0 ? `${X} sits at the right end.` : `${X} sits ${ORD[c.k]} from the right end.`;
    case 'immLeft': return `${X} sits immediately to the left of ${Y}.`;
    case 'neighbours': return `${X} and ${Y} sit next to each other.`;
    case 'notNeighbours': return `${X} does not sit next to ${Y}.`;
    case 'gap': return c.k === 1 ? `Exactly one person sits between ${X} and ${Y}.` : `Exactly ${c.k} people sit between ${X} and ${Y}.`;
    case 'leftOf': return `${X} sits somewhere to the left of ${Y}.`;
    case 'between': return `${Z} sits somewhere between ${X} and ${Y}.`;
    default: return '';
  }
}

const ABS = new Set(['middle', 'fromLeft', 'fromRight']);

// All clues that are true for the given arrangement
function trueClues(pos, n) {
  const P = [...Array(n).keys()];
  const all = [];
  for (const x of P) {
    all.push(clue('end', [x]), clue('notEnd', [x]));
    if (n % 2 === 1) all.push(clue('middle', [x]));
    for (let k = 0; k <= 2 && k < Math.floor(n / 2); k++) {
      all.push(clue('fromLeft', [x], { k }), clue('fromRight', [x], { k }));
    }
    for (const y of P) {
      if (y === x) continue;
      all.push(clue('immLeft', [x, y]), clue('leftOf', [x, y]));
      if (x < y) {
        all.push(clue('neighbours', [x, y]), clue('notNeighbours', [x, y]));
        for (let k = 1; k <= n - 2; k++) all.push(clue('gap', [x, y], { k }));
        for (const z of P) if (z !== x && z !== y) all.push(clue('between', [x, y, z]));
      }
    }
  }
  return all.filter((c) => testClue(c, pos, n));
}

// Weight: how much we like a clue type (relational clues make better puzzles)
const WEIGHT = { immLeft: 3, gap: 4, neighbours: 3, notNeighbours: 2, leftOf: 2, between: 3, end: 2, notEnd: 2, middle: 1, fromLeft: 1, fromRight: 1 };

function count(perms, clues, n) {
  let c = 0;
  for (const p of perms) if (clues.every((cl) => testClue(cl, p, n))) c++;
  return c;
}

/* Generate a puzzle with a unique solution.
   rng: makeRng() object. n: 4..6 seats. */
export function generate(rng, n = 5, tries = 40) {
  const perms = permutations(n);
  for (let t = 0; t < tries; t++) {
    const solution = perms[Math.floor(rng.next() * perms.length)];
    // weighted shuffle
    const pool = trueClues(solution, n)
      .map((c) => ({ c, key: -Math.log(1 - rng.next() * 0.999999) / WEIGHT[c.type] }))
      .sort((a, b) => a.key - b.key)
      .map((o) => o.c);
    const chosen = [];
    let remaining = perms.length;
    let absUsed = 0;
    for (const c of pool) {
      if (remaining === 1) break;
      if (ABS.has(c.type) && absUsed >= 1) continue;
      const next = count(perms, [...chosen, c], n);
      if (next < remaining) { chosen.push(c); remaining = next; if (ABS.has(c.type)) absUsed++; }
    }
    if (remaining !== 1) continue;
    // prune redundant clues, trying weak ones first
    for (const c of rng.shuffle([...chosen])) {
      const without = chosen.filter((x) => x !== c);
      if (count(perms, without, n) === 1) chosen.splice(chosen.indexOf(c), 1);
    }
    const minClues = n - 1;
    if (chosen.length < minClues) continue;
    // at least one clue must involve two people, and not all clues can be about ends
    if (!chosen.some((c) => c.who.length >= 2)) continue;
    return { n, solution, clues: rng.shuffle(chosen) };
  }
  return null;
}

/* Explain: apply clues in the order that narrows things fastest, the way
   you would on paper, and say what each clue tells you. */
function listSeats(arr) {
  const s = arr.map((x) => x + 1);
  return s.length === 1 ? `seat ${s[0]}` : `seats ${s.slice(0, -1).join(', ')} or ${s[s.length - 1]}`;
}
function rowText(perm, names) {
  const row = [];
  perm.forEach((seat, person) => { row[seat] = names[person]; });
  return row.join(', ');
}

export function deduce(puzzle, names) {
  const { n, clues } = puzzle;
  let live = permutations(n);
  const used = new Set();
  const seatSets = () => [...Array(n).keys()].map((p) => [...new Set(live.map((q) => q[p]))].sort((a, b) => a - b));
  let before = seatSets();
  const known = new Set();
  const steps = [];
  while (used.size < clues.length && live.length > 1) {
    let best = -1, bestLive = null;
    clues.forEach((c, i) => {
      if (used.has(i)) return;
      const nl = live.filter((q) => testClue(c, q, n));
      if (bestLive === null || nl.length < bestLive.length) { best = i; bestLive = nl; }
    });
    used.add(best);
    live = bestLive;
    const after = seatSets();
    const fixed = [];
    for (let person = 0; person < n; person++) {
      if (!known.has(person) && after[person].length === 1) { known.add(person); fixed.push(person); }
    }
    let result;
    if (live.length === 1) {
      result = `Only one seating fits: ${rowText(live[0], names)}.`;
    } else if (fixed.length) {
      result = fixed.map((p) => `${names[p]} must be in seat ${after[p][0] + 1}`).join(', ') + '.';
    } else if (live.length <= 3) {
      result = `That leaves ${live.length} possible rows: ${live.map((q) => rowText(q, names)).join(' or ')}.`;
    } else {
      const narrowed = [...Array(n).keys()]
        .filter((p) => after[p].length < before[p].length)
        .sort((x, y) => after[x].length - after[y].length)
        .slice(0, 2);
      result = narrowed.length
        ? narrowed.map((p) => `${names[p]} can only be in ${listSeats(after[p])}`).join('; ') + '.'
        : 'Keep this in mind for later.';
    }
    steps.push({ clue: best, text: `Clue ${best + 1}: ${clueText(clues[best], names, n)}`, result, fixed });
    before = after;
  }
  // people only pinned down by the final step, in seat order
  const order = steps.flatMap((s) => s.fixed);
  if (live.length === 1) {
    const rest = [...Array(n).keys()].filter((p) => !order.includes(p)).sort((x, y) => live[0][x] - live[0][y]);
    order.push(...rest);
  }
  steps.order = order;
  return steps;
}

// Which clues are satisfied / broken by a partial placement (seat -> person|null)
export function clueStatus(c, seats, n) {
  const pos = [];
  seats.forEach((p, s) => { if (p !== null && p !== undefined) pos[p] = s; });
  if (c.who.some((p) => pos[p] === undefined)) return 'open';
  return testClue(c, pos, n) ? 'ok' : 'bad';
}
