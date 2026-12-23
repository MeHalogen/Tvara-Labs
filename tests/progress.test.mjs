// Tests for progress tracking: on-device store, tracking API, drill import and stats.
// Run: cd tests && npm install && npm test
import 'fake-indexeddb/auto';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Browser stand-ins
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};
globalThis.document = new EventTarget();
globalThis.CustomEvent = class extends Event { constructor(t, o = {}) { super(t); this.detail = o.detail; } };

const store = await import('../assets/js/progress/localdb.js');
const track = await import('../assets/js/progress/track.js');
const { computeStats, buildRollup, mergeRollups, istDay, streaks, examReadiness, addDays } = await import('../assets/js/progress/stats.js');
const { topicId } = await import('../assets/js/progress/topics.js');

beforeEach(async () => { await store.clearAll(); mem.clear(); });

test('topic labels from every question bank resolve to known topics', () => {
  assert.equal(topicId('Speed maths'), 'multiplication-tricks');
  assert.equal(topicId('Number Series'), 'number-series');
  assert.equal(topicId('Number Theory'), 'prime-numbers-divisibility');
  assert.equal(topicId('Profit and discount'), 'profit-loss-discount');
  assert.equal(topicId('arithmetic', 'discount'), 'profit-loss-discount');
  assert.equal(topicId('primes'), 'prime-numbers-divisibility');
  assert.equal(topicId('something new'), 'general');
});

test('a session stores every answer and its totals', async () => {
  const s = track.startSession({ source: 'practice', activity: 'percentages' });
  await s.answer({ topic: 'Percentages', question: '10% of 50', given: 5, expected: 5, correct: true, timeMs: 3200.4 });
  await s.answer({ topic: 'Percentages', question: '20% of 50', given: 12, expected: 10, correct: false, timeMs: 5000 });
  await s.end({ score: 1 });
  const [sess] = await store.allSessions();
  const atts = await store.allAttempts();
  assert.equal(sess.questions, 2);
  assert.equal(sess.correct, 1);
  assert.ok(sess.ended_at);
  assert.equal(atts.length, 2);
  assert.equal(atts[0].topic, 'percentages');
  assert.equal(atts.find((a) => !a.correct).given, '12');
  assert.equal(atts.find((a) => a.correct).time_ms, 3200);
  assert.equal(await store.countUnsynced(), 3);
});

test('a session with no answers leaves nothing behind', async () => {
  const s = track.startSession({ source: 'mock', activity: 'mock-set' });
  await s.end({ score: 0 });
  assert.equal((await store.allSessions()).length, 0);
});

test('only ended sessions are marked synced, so final totals still upload', async () => {
  const s = track.startSession({ source: 'drill', activity: 'speed-math' });
  await s.answer({ topic: 'arithmetic', correct: true, timeMs: 1000 });
  let u = await store.unsynced();
  await store.markSynced(u.sessions.map((x) => x.id), u.attempts.map((x) => x.id));
  u = await store.unsynced();
  assert.equal(u.sessions.length, 1, 'open session still pending');
  assert.equal(u.attempts.length, 0);
  await s.end({ score: 5 });
  u = await store.unsynced();
  await store.markSynced(u.sessions.map((x) => x.id), []);
  assert.equal(await store.countUnsynced(), 0);
});

test('drill records from drill-kit are imported once, with per-question rows', async () => {
  const rec = {
    v: 1, id: 'abc123', game: 'percent-panic', topic: 'percentages',
    startedAt: '2026-12-20T10:00:00.000Z', endedAt: '2026-12-20T10:01:00.000Z', durationMs: 60000,
    score: 30, answered: 3, correct: 2,
    items: [
      { q: '10% of 200', a: '20', given: '20', ok: true, ms: 2000, kind: 'percent' },
      { q: '₹500 less 20%', a: '400', given: '450', ok: false, ms: 6000, kind: 'discount' },
      { q: '25% of 80', a: '20', given: null, ok: false, ms: 9000 },
    ],
  };
  assert.equal(await track.ingestDrillRecord(rec), true);
  assert.equal(await track.ingestDrillRecord(rec), false, 'second time is a no-op');
  localStorage.setItem('tvara_attempts', JSON.stringify([rec]));
  assert.equal(await track.importDrillList(), 0);
  const atts = await store.allAttempts();
  assert.equal(atts.length, 3);
  assert.equal(atts.filter((a) => a.topic === 'profit-loss-discount').length, 1, 'discount kind goes to profit topic');
  assert.equal(atts.find((a) => a.given === null).correct, false);
  const [s] = await store.allSessions();
  assert.match(s.id, /^[0-9a-f-]{36}$/);
  assert.equal(s.correct, 1);
  assert.ok(atts.every((a) => a.answered_at <= rec.endedAt));
});

test('old Daily Tvara results are imported once as summaries', async () => {
  localStorage.setItem('tvara_daily', JSON.stringify({ history: { '2026-12-22': { score: 7, used: 80, grid: [1,1,1,1,1,1,1,0,0,-1] } } }));
  assert.equal(await track.importLegacyDaily(), 1);
  assert.equal(await track.importLegacyDaily(), 0);
  const [s] = await store.allSessions();
  assert.equal(s.source, 'daily');
  assert.equal(s.daily_date, '2026-12-22');
  assert.equal(s.legacy, true);
  assert.equal(s.correct, 7);
});

test('sessions left open are closed at their last answer', async () => {
  const s = track.startSession({ source: 'drill', activity: 'speed-math' });
  await s.answer({ topic: 'arithmetic', correct: true, timeMs: 1000 });
  const [row] = await store.allSessions();
  await store.putSession({ ...row, started_at: new Date(Date.now() - 5 * 3600000).toISOString() });
  assert.equal(await track.closeStaleSessions(), 1);
  const [closed] = await store.allSessions();
  assert.ok(closed.ended_at);
});

test('sign-out keeps only answers not yet in the cloud', async () => {
  const s = track.startSession({ source: 'drill', activity: 'speed-math' });
  await s.answer({ topic: 'arithmetic', correct: true, timeMs: 1000 });
  await s.end({});
  const u = await store.unsynced();
  await store.markSynced(u.sessions.map((x) => x.id), u.attempts.map((x) => x.id));
  const s2 = track.startSession({ source: 'drill', activity: 'speed-math' });
  await s2.answer({ topic: 'arithmetic', correct: false, timeMs: 1000 });
  await store.clearSynced();
  assert.equal((await store.allAttempts()).length, 1);
  assert.equal((await store.allSessions()).length, 1);
});

/* ── Stats ── */
function att(day, topic, correct, ms, extra = {}) {
  return { id: Math.random().toString(36), answered_at: day + 'T06:00:00Z', topic, correct, time_ms: ms, ...extra };
}

test('IST day boundaries', () => {
  assert.equal(istDay('2026-12-20T18:29:00Z'), '2026-12-20');
  assert.equal(istDay('2026-12-20T18:31:00Z'), '2026-12-21');
});

test('streaks count consecutive practice days', () => {
  assert.deepEqual(streaks(['2026-12-20', '2026-12-21', '2026-12-22'], '2026-12-22'), { current: 3, best: 3 });
  assert.deepEqual(streaks(['2026-12-18', '2026-12-20', '2026-12-21'], '2026-12-22'), { current: 2, best: 2 });
  assert.deepEqual(streaks(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-20'], '2026-12-23'), { current: 0, best: 3 });
});

test('stats show improvement, weak spots and readiness', () => {
  const today = '2026-12-23';
  const attempts = [];
  // Early days: slow and shaky in percentages
  for (const d of ['2026-12-01', '2026-12-02', '2026-12-03']) for (let i = 0; i < 10; i++) attempts.push(att(d, 'percentages', i < 6, 8000));
  // Recent days: faster and more accurate
  for (const d of ['2026-12-21', '2026-12-22', '2026-12-23']) for (let i = 0; i < 10; i++) attempts.push(att(d, 'percentages', i < 9, 4000));
  // A weak topic
  for (let i = 0; i < 10; i++) attempts.push(att('2026-12-22', 'averages', i < 4, 7000, { question: `q${i}`, given: '1', expected: '2' }));
  const rollup = buildRollup(attempts);
  const s = computeStats({ rollup, attempts, sessions: [], exam: 'ssc-cgl', today });
  assert.equal(s.total.answers, 70);
  assert.equal(s.improvement.fasterPct, 50);
  assert.equal(s.streak.current, 3);
  assert.equal(s.weakSpots[0].id, 'averages');
  assert.equal(s.weakSpots.length, 1, 'percentages at 90% is not weak');
  const pctTopic = s.topics.find((t) => t.id === 'percentages');
  assert.equal(pctTopic.fasterPct, 50);
  assert.ok(s.readiness.score > 0 && s.readiness.score < 100);
  assert.equal(s.readiness.covered, 2);
  assert.equal(s.weekly.length, 12);
  assert.equal(s.activity.length, 84);
  assert.equal(s.mistakes.length, 6);
});

test('readiness rewards coverage and evidence', () => {
  const today = '2026-12-23';
  const rollup = [{ day: today, topic: 'percentages', attempts: 30, correct: 30, time_ms: 1, correct_time_ms: 1 }];
  const r = examReadiness('gmat', rollup, today);
  assert.equal(r.total, 6);
  assert.equal(r.score, Math.round(100 / 6));
});

test('cloud and local rollups merge', () => {
  const a = [{ day: '2026-12-20', topic: 'averages', attempts: 2, correct: 1, time_ms: 100, correct_time_ms: 50 }];
  const b = [{ day: '2026-12-20', topic: 'averages', attempts: 1, correct: 1, time_ms: 10, correct_time_ms: 10 }];
  const m = mergeRollups(a, b);
  assert.equal(m.length, 1);
  assert.equal(m[0].attempts, 3);
  assert.equal(m[0].correct_time_ms, 60);
});

test('question sets report time per set', () => {
  const attempts = [
    att('2026-12-22', 'logical-reasoning-sets', true, 60000, { set_id: 'lr-1' }),
    att('2026-12-22', 'logical-reasoning-sets', false, 90000, { set_id: 'lr-1' }),
  ];
  const s = computeStats({ rollup: buildRollup(attempts), attempts, today: '2026-12-23' });
  assert.equal(s.sets.length, 1);
  assert.equal(s.sets[0].minutes, 2.5);
  assert.equal(s.sets[0].accuracy, 0.5);
});

test('empty state', () => {
  const s = computeStats({ today: addDays('2026-12-23', 0) });
  assert.equal(s.empty, true);
});
