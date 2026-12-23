/* ══════════════════════════════════════════
   Tvara — Topics and exams used by progress tracking.
   Topic ids match the guide slugs under /practice/ where a guide exists.
   Keep EXAMS in sync with tvara_valid_exam() in supabase/migrations.
   ══════════════════════════════════════════ */

export const TOPICS = {
  'arithmetic':                 { name: 'Arithmetic',               guide: 'multiplication-tricks', game: 'speed-math' },
  'multiplication-tricks':      { name: 'Multiplication',           guide: 'multiplication-tricks', game: 'speed-math' },
  'squares-and-square-roots':   { name: 'Squares and roots',        guide: 'squares-and-square-roots' },
  'percentages':                { name: 'Percentages',              guide: 'percentages', game: 'percent-panic' },
  'profit-loss-discount':       { name: 'Profit and discount',      guide: 'profit-loss-discount' },
  'ratio-proportion':           { name: 'Ratios',                   guide: 'ratio-proportion' },
  'averages':                   { name: 'Averages',                 guide: 'averages' },
  'speed-time-distance':        { name: 'Speed and distance',       guide: 'speed-time-distance' },
  'number-series':              { name: 'Number series',            guide: 'number-series', game: 'pattern-pulse' },
  'prime-numbers-divisibility': { name: 'Primes and divisibility',  guide: 'prime-numbers-divisibility', game: 'prime-sprint' },
  'odd-one-out':                { name: 'Odd one out',              guide: 'odd-one-out' },
  'logical-deduction':          { name: 'Logical deduction',        game: 'logic-lock' },
  'data-interpretation':        { name: 'Data interpretation' },
  'logical-reasoning-sets':     { name: 'LR sets' },
  'vocabulary':                 { name: 'Vocabulary',               game: 'word-scramble' },
  'memory':                     { name: 'Working memory',           game: 'memory-grid' },
  'reaction':                   { name: 'Reaction speed',           game: 'reflex-rush' },
  'general':                    { name: 'Mixed' },
};

/* Exams and the topics that count towards each one.
   Topic lists follow the exam pages under /exams/. */
export const EXAMS = {
  'ssc-cgl':           { name: 'SSC CGL',            secondsPerQ: 36,
    topics: ['percentages','profit-loss-discount','ratio-proportion','averages','speed-time-distance','number-series','odd-one-out','prime-numbers-divisibility','squares-and-square-roots','arithmetic'] },
  'bank-exams':        { name: 'IBPS PO and bank',   secondsPerQ: 34,
    topics: ['percentages','profit-loss-discount','ratio-proportion','averages','speed-time-distance','number-series','arithmetic','multiplication-tricks','data-interpretation'] },
  'cat':               { name: 'CAT',                secondsPerQ: 109,
    topics: ['percentages','profit-loss-discount','ratio-proportion','averages','speed-time-distance','multiplication-tricks','squares-and-square-roots','data-interpretation','logical-reasoning-sets'] },
  'rrb-ntpc':          { name: 'RRB NTPC',           secondsPerQ: 54,
    topics: ['percentages','profit-loss-discount','averages','ratio-proportion','speed-time-distance','prime-numbers-divisibility','number-series','odd-one-out'] },
  'campus-placements': { name: 'Campus placements',  secondsPerQ: null,
    topics: ['percentages','profit-loss-discount','ratio-proportion','averages','speed-time-distance','number-series','odd-one-out','prime-numbers-divisibility'] },
  'gmat':              { name: 'GMAT',               secondsPerQ: null,
    topics: ['percentages','ratio-proportion','averages','speed-time-distance','multiplication-tricks','prime-numbers-divisibility'] },
};

/* Labels used by existing question banks → topic id */
const LABELS = {
  'speed maths': 'multiplication-tricks', 'multiplication': 'multiplication-tricks',
  'percentages': 'percentages', 'percentage': 'percentages',
  'number series': 'number-series', 'series': 'number-series',
  'number sense': 'prime-numbers-divisibility', 'primes': 'prime-numbers-divisibility',
  'profit and discount': 'profit-loss-discount', 'profit and loss': 'profit-loss-discount', 'discount': 'profit-loss-discount',
  'averages': 'averages', 'average': 'averages',
  'ratios': 'ratio-proportion', 'ratio': 'ratio-proportion',
  'speed and distance': 'speed-time-distance',
  'squares': 'squares-and-square-roots',
  'reasoning': 'odd-one-out', 'odd one out': 'odd-one-out',
  'arithmetic': 'arithmetic',
  'number theory': 'prime-numbers-divisibility',
  'logical reasoning': 'odd-one-out',
  'logical-deduction': 'logical-deduction', 'logic': 'logical-deduction',
  'memory': 'memory', 'reaction': 'reaction', 'vocabulary': 'vocabulary',
};

/* Question sub-types (e.g. from the drills) that belong to a more specific topic */
const KINDS = {
  'discount': 'profit-loss-discount', 'profit': 'profit-loss-discount', 'markup': 'profit-loss-discount',
  'average': 'averages', 'ratio': 'ratio-proportion', 'square': 'squares-and-square-roots',
  'square-root': 'squares-and-square-roots', 'speed': 'speed-time-distance',
};

const slug = (s) => String(s || '').trim().toLowerCase();

/* Resolve any label, slug or drill topic to a known topic id. */
export function topicId(label, kind) {
  const k = slug(kind);
  if (k && KINDS[k]) return KINDS[k];
  const l = slug(label);
  if (TOPICS[l]) return l;
  if (LABELS[l]) return LABELS[l];
  if (l === 'primes' || l === 'prime') return 'prime-numbers-divisibility';
  return 'general';
}

export function topicName(id) { return (TOPICS[id] && TOPICS[id].name) || 'Mixed'; }

export function topicLink(id) {
  const t = TOPICS[id];
  if (!t) return null;
  if (t.guide) return `/practice/${t.guide}/`;
  if (t.game) return `/games/${t.game}/`;
  return null;
}

export function isExam(id) { return Object.prototype.hasOwnProperty.call(EXAMS, id); }
