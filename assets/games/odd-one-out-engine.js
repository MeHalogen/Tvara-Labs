/* ══════════════════════════════════════════
   Tvara — Odd One Out engine (pure, no DOM)
   Classification questions: numbers, number
   pairs, letter groups and words. Number sets
   are checked so no other simple property
   points to a different answer.
   ══════════════════════════════════════════ */

const isPrime = (n) => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
const isSquare = (n) => Number.isInteger(Math.sqrt(n));
const isCube = (n) => Number.isInteger(Math.round(Math.cbrt(n))) && Math.round(Math.cbrt(n)) ** 3 === n;
const digitSum = (n) => String(n).split('').reduce((a, d) => a + +d, 0);

// Properties a solver might use to split a set of numbers
const PROPS = [
  ['even', (n) => n % 2 === 0], ['prime', isPrime], ['square', isSquare], ['cube', isCube],
  ['mult3', (n) => n % 3 === 0], ['mult4', (n) => n % 4 === 0], ['mult5', (n) => n % 5 === 0],
  ['mult7', (n) => n % 7 === 0], ['mult9', (n) => n % 9 === 0], ['mult11', (n) => n % 11 === 0], ['mult10', (n) => n % 10 === 0],
  ['oneDigit', (n) => n < 10], ['threeDigit', (n) => n >= 100],
];

function cleanNumberSet(items, oddIdx) {
  for (const [, f] of PROPS) {
    const hits = items.map(f);
    const t = hits.filter(Boolean).length;
    const lone = t === 1 ? hits.indexOf(true) : t === 3 ? hits.indexOf(false) : -1;
    if (lone !== -1 && lone !== oddIdx) return false;
  }
  return true;
}

const NUMBER_RULES = [
  { id: 'prime', make(rng) {
      const pr = []; for (let n = 11; n < 100; n++) if (isPrime(n)) pr.push(n);
      const comp = [21, 27, 33, 39, 49, 51, 57, 63, 69, 77, 81, 87, 91, 93];
      const three = rng.shuffle(pr).slice(0, 3), odd = rng.pick(comp);
      return { group: three, odd, why: `${three.join(', ')} are prime. ${odd} = ${factor(odd)}, so it is not.` };
  } },
  { id: 'square', make(rng) {
      const sq = [16, 25, 36, 49, 64, 81, 100, 121, 144, 169];
      const three = rng.shuffle(sq).slice(0, 3);
      const near = three[0] + rng.pick([-2, -1, 1, 2, 3]);
      return { group: three, odd: near, why: `${three.map((x) => `${x} = ${Math.sqrt(x)}²`).join(', ')}. ${near} is not a perfect square.` };
  } },
  { id: 'cube', make(rng) {
      const cb = [8, 27, 125, 216, 343, 512]; // 64 and 729 are also squares
      const three = rng.shuffle(cb).slice(0, 3);
      const odd = rng.pick([16, 36, 49, 81, 100, 144, 196, 256]);
      return { group: three, odd, why: `${three.map((x) => `${x} = ${Math.round(Math.cbrt(x))}³`).join(', ')}. ${odd} is a square, not a cube.` };
  } },
  { id: 'multiple', make(rng) {
      const k = rng.pick([6, 7, 8, 9, 11, 12, 13]);
      const ms = rng.shuffle(Array.from({ length: 12 }, (_, i) => k * (i + 2))).slice(0, 3);
      let odd; do { odd = rng.int(k * 2, k * 13); } while (odd % k === 0);
      return { group: ms, odd, why: `${ms.join(', ')} are all multiples of ${k}. ${odd} is not: ${odd} ÷ ${k} leaves ${odd % k}.` };
  } },
  { id: 'digitsum', make(rng) {
      const s = rng.int(8, 14);
      const pool = []; for (let n = 19; n < 100; n++) if (digitSum(n) === s) pool.push(n);
      if (pool.length < 3) return null;
      const three = rng.shuffle(pool).slice(0, 3);
      let odd; do { odd = rng.int(19, 99); } while (digitSum(odd) === s);
      return { group: three, odd, why: `The digits of ${three.join(', ')} each add up to ${s}. ${odd}'s digits add up to ${digitSum(odd)}.` };
  } },
];

function factor(n) { for (let i = 2; i * i <= n; i++) if (n % i === 0) return `${i} × ${n / i}`; return String(n); }

const PAIR_RULES = [
  { name: 'square', f: (x) => x * x, desc: (x) => `${x}² = ${x * x}` },
  { name: 'cube', f: (x) => x * x * x, desc: (x) => `${x}³ = ${x ** 3}` },
  { name: 'x(x+1)', f: (x) => x * (x + 1), desc: (x) => `${x} × ${x + 1} = ${x * (x + 1)}` },
  { name: 'square+1', f: (x) => x * x + 1, desc: (x) => `${x}² + 1 = ${x * x + 1}` },
  { name: 'triple+1', f: (x) => 3 * x + 1, desc: (x) => `3 × ${x} + 1 = ${3 * x + 1}` },
];

function makePairs(rng) {
  const rule = rng.pick(PAIR_RULES.filter((r) => r.name !== 'cube'));
  const xs = rng.shuffle([2, 3, 4, 5, 6, 7, 8, 9, 11, 12]).slice(0, 4);
  const oddIdx = rng.int(0, 3);
  const items = xs.map((x, i) => {
    if (i !== oddIdx) return `${x} : ${rule.f(x)}`;
    let y; do { y = rule.f(x) + rng.pick([-2, -1, 1, 2, 3]); } while (y <= 0);
    return `${x} : ${y}`;
  });
  const good = xs.filter((_, i) => i !== oddIdx);
  const x = xs[oddIdx];
  return { type: 'pairs', items, answer: oddIdx, why: `In each pair the second number is ${rule.name === 'square' ? 'the square of the first' : rule.name === 'x(x+1)' ? 'the first times the next number' : rule.name === 'square+1' ? 'the square of the first, plus 1' : 'three times the first, plus 1'}: ${good.map(rule.desc).join(', ')}. For ${x} it should be ${rule.f(x)}, not ${items[oddIdx].split(' : ')[1]}.` };
}

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function makeLetters(rng) {
  const k = rng.pick([1, 2, 3]);
  const starts = rng.shuffle([...Array(26 - 2 * k - 1).keys()]).slice(0, 4);
  const oddIdx = rng.int(0, 3);
  const items = starts.map((s, i) => {
    const a = ABC[s], b = ABC[s + k];
    const c = i === oddIdx ? ABC[s + 2 * k + (s + 2 * k + 1 < 26 ? 1 : -1)] : ABC[s + 2 * k];
    return a + b + c;
  });
  const sample = items[(oddIdx + 1) % 4];
  const odd = items[oddIdx];
  const gap = (x, y) => ABC.indexOf(y) - ABC.indexOf(x);
  return { type: 'letters', items, answer: oddIdx, why: `Each group moves ${k} letter${k > 1 ? 's' : ''} at a time: ${sample[0]} → ${sample[1]} → ${sample[2]}. In ${odd} the steps are ${gap(odd[0], odd[1])} and ${gap(odd[1], odd[2])}.` };
}

// Curated word sets: [three that belong, the odd one, explanation]
export const WORD_SETS = [
  [['Mercury', 'Venus', 'Mars'], 'Moon', 'Mercury, Venus and Mars are planets. The Moon is a satellite of Earth.'],
  [['Iron', 'Copper', 'Silver'], 'Oxygen', 'Iron, copper and silver are metals. Oxygen is a gas.'],
  [['Square', 'Rectangle', 'Rhombus'], 'Triangle', 'A square, a rectangle and a rhombus have four sides. A triangle has three.'],
  [['Violin', 'Sitar', 'Guitar'], 'Flute', 'The violin, sitar and guitar are string instruments. The flute is a wind instrument.'],
  [['Lion', 'Tiger', 'Leopard'], 'Wolf', 'Lions, tigers and leopards are big cats. A wolf belongs to the dog family.'],
  [['Rose', 'Lotus', 'Lily'], 'Neem', 'Rose, lotus and lily are flowers. Neem is a tree.'],
  [['Kilogram', 'Gram', 'Tonne'], 'Litre', 'Kilogram, gram and tonne measure mass. A litre measures volume.'],
  [['Metre', 'Kilometre', 'Centimetre'], 'Kilowatt', 'Metre, kilometre and centimetre measure length. A kilowatt measures power.'],
  [['Mumbai', 'Chennai', 'Kochi'], 'Bhopal', 'Mumbai, Chennai and Kochi are on the coast. Bhopal is inland.'],
  [['Penguin', 'Ostrich', 'Emu'], 'Eagle', 'Penguins, ostriches and emus are birds that cannot fly. Eagles fly.'],
  [['Whale', 'Dolphin', 'Seal'], 'Shark', 'Whales, dolphins and seals are mammals. A shark is a fish.'],
  [['Hockey', 'Football', 'Cricket'], 'Chess', 'Hockey, football and cricket are outdoor field sports. Chess is a board game.'],
  [['Ganga', 'Yamuna', 'Godavari'], 'Chilika', 'The Ganga, Yamuna and Godavari are rivers. Chilika is a lake.'],
  [['Monday', 'Friday', 'Sunday'], 'March', 'Monday, Friday and Sunday are days of the week. March is a month.'],
  [['Femur', 'Tibia', 'Skull'], 'Heart', 'The femur, tibia and skull are bones. The heart is a muscle.'],
  [['Hindi', 'Tamil', 'Bengali'], 'Rupee', 'Hindi, Tamil and Bengali are languages. The rupee is a currency.'],
  [['Saturn', 'Jupiter', 'Neptune'], 'Sirius', 'Saturn, Jupiter and Neptune are planets. Sirius is a star.'],
  [['Cow', 'Goat', 'Deer'], 'Lion', 'Cows, goats and deer eat plants. A lion eats meat.'],
  [['Biology', 'Physics', 'Chemistry'], 'Algebra', 'Biology, physics and chemistry are sciences. Algebra is a branch of mathematics.'],
  [['Hexagon', 'Pentagon', 'Octagon'], 'Circle', 'Hexagons, pentagons and octagons are polygons with straight sides. A circle has none.'],
  [['Ant', 'Bee', 'Butterfly'], 'Spider', 'Ants, bees and butterflies are insects with six legs. A spider has eight legs.'],
  [['Wheat', 'Rice', 'Barley'], 'Mustard', 'Wheat, rice and barley are cereal grains. Mustard is an oilseed.'],
  [['Tennis', 'Badminton', 'Squash'], 'Kabaddi', 'Tennis, badminton and squash are played with a racket. Kabaddi is not.'],
  [['Novel', 'Poem', 'Essay'], 'Painting', 'A novel, poem and essay are written works. A painting is visual art.'],
  [['Doctor', 'Nurse', 'Surgeon'], 'Lawyer', 'Doctors, nurses and surgeons work in health care. A lawyer works in law.'],
  [['Asia', 'Africa', 'Europe'], 'India', 'Asia, Africa and Europe are continents. India is a country.'],
  [['Inch', 'Foot', 'Yard'], 'Ounce', 'Inches, feet and yards measure length. An ounce measures weight.'],
  [['Seven', 'Eleven', 'Thirteen'], 'Fifteen', 'Seven, eleven and thirteen are prime numbers. Fifteen is 3 × 5.'],
];

export function makeQuestion(rng, type) {
  let firstRule = null;
  for (let t = 0; t < 100; t++) {
    if (type === 'pairs') return makePairs(rng);
    if (type === 'letters') return makeLetters(rng);
    if (type === 'words') {
      const [three, odd, why] = rng.pick(WORD_SETS);
      const items = rng.shuffle([...three, odd]);
      return { type, items, answer: items.indexOf(odd), why };
    }
    const rule = NUMBER_RULES[(firstRule ??= rng.int(0, NUMBER_RULES.length - 1)) % NUMBER_RULES.length];
    if (t % 20 === 19) firstRule++; // after 20 misses try the next rule
    const q = rule.make(rng);
    if (!q) continue;
    const items = rng.shuffle([...q.group, q.odd]);
    const answer = items.indexOf(q.odd);
    if (new Set(items).size !== 4) continue;
    if (!cleanNumberSet(items, answer)) continue;
    return { type: 'numbers', rule: rule.id, items: items.map(String), answer, why: q.why };
  }
  return makePairs(rng);
}

export function makeRound(rng, n = 10) {
  const types = ['numbers', 'words', 'pairs', 'letters'];
  const order = [];
  while (order.length < n) order.push(...rng.shuffle(types));
  return order.slice(0, n).map((t) => makeQuestion(rng, t));
}

export { isPrime, isSquare, isCube, cleanNumberSet };
