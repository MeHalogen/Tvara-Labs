/* ══════════════════════════════════════════
   Tvara — Progress maths (pure functions, no DOM, no storage).
   The same code runs for guests (rollup built from on-device answers) and
   for signed-in learners (rollup read from the cloud), so both see the
   same numbers.
   ══════════════════════════════════════════ */

import { TOPICS, EXAMS, topicName, topicLink } from './topics.js';

const DAY = 86400000;
const IST = 5.5 * 3600000;

/* IST calendar date (YYYY-MM-DD) of an ISO time or Date */
export function istDay(t) {
  const ms = typeof t === 'number' ? t : Date.parse(t);
  return new Date(ms + IST).toISOString().slice(0, 10);
}
export function addDays(day, n) {
  return new Date(Date.parse(day + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
}
function daysBetween(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY); }
/* Monday of the IST week containing `day` */
export function weekStart(day) {
  const d = new Date(day + 'T00:00:00Z');
  const dow = (d.getUTCDay() + 6) % 7;
  return addDays(day, -dow);
}

const ratio = (a, b) => (b > 0 ? a / b : null);
const round1 = (x) => (x === null ? null : Math.round(x * 10) / 10);

/* Same shape as the cloud's topic_daily table */
export function buildRollup(attempts) {
  const map = new Map();
  for (const a of attempts) {
    const day = istDay(a.answered_at);
    const k = day + '|' + a.topic;
    let r = map.get(k);
    if (!r) { r = { day, topic: a.topic, attempts: 0, correct: 0, time_ms: 0, correct_time_ms: 0 }; map.set(k, r); }
    r.attempts += 1;
    r.time_ms += a.time_ms || 0;
    if (a.correct) { r.correct += 1; r.correct_time_ms += a.time_ms || 0; }
  }
  return [...map.values()];
}

/* Merge two rollups (cloud + not-yet-synced local) */
export function mergeRollups(a, b) {
  const map = new Map();
  for (const r of [...a, ...b]) {
    const k = r.day + '|' + r.topic;
    const m = map.get(k);
    if (!m) map.set(k, { ...r });
    else { m.attempts += r.attempts; m.correct += r.correct; m.time_ms += Number(r.time_ms); m.correct_time_ms += Number(r.correct_time_ms); }
  }
  return [...map.values()];
}

function sum(rows) {
  const s = { attempts: 0, correct: 0, time_ms: 0, correct_time_ms: 0 };
  for (const r of rows) { s.attempts += r.attempts; s.correct += r.correct; s.time_ms += Number(r.time_ms); s.correct_time_ms += Number(r.correct_time_ms); }
  return s;
}
function metrics(s) {
  return {
    answers: s.attempts,
    correct: s.correct,
    accuracy: ratio(s.correct, s.attempts),               // 0..1
    avgSec: round1(ratio(s.correct_time_ms, s.correct) === null ? null : ratio(s.correct_time_ms, s.correct) / 1000), // seconds per correct answer
  };
}

/* Streak of consecutive IST days with any practice, ending today or yesterday */
export function streaks(days, today) {
  const set = new Set(days);
  const sorted = [...set].sort();
  let best = 0, run = 0, prev = null;
  for (const d of sorted) {
    run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  let current = 0;
  let d = set.has(today) ? today : addDays(today, -1);
  while (set.has(d)) { current++; d = addDays(d, -1); }
  return { current, best };
}

/* How much of an exam's topic list the learner has under control (0..100).
   Each topic counts accuracy over the last 30 days, scaled by how much
   evidence there is (full credit from 30 answers). Untouched topics count 0. */
export function examReadiness(examId, rollup, today) {
  const ex = EXAMS[examId];
  if (!ex) return null;
  const since = addDays(today, -29);
  const parts = ex.topics.map((t) => {
    const rows = rollup.filter((r) => r.topic === t && r.day >= since);
    const s = sum(rows);
    const acc = ratio(s.correct, s.attempts) || 0;
    const evidence = Math.min(1, s.attempts / 30);
    return { topic: t, name: topicName(t), answers: s.attempts, accuracy: s.attempts ? acc : null, mastery: acc * evidence, link: topicLink(t) };
  });
  const score = Math.round((parts.reduce((x, p) => x + p.mastery, 0) / parts.length) * 100);
  const covered = parts.filter((p) => p.answers > 0).length;
  return { exam: examId, name: ex.name, score, covered, total: parts.length, parts, secondsPerQ: ex.secondsPerQ };
}

/* Main entry. rollup: [{day, topic, attempts, correct, time_ms, correct_time_ms}]
   sessions: session rows; attempts: recent attempt rows (for mistakes and sets). */
export function computeStats({ rollup = [], sessions = [], attempts = [], exam = null, today = istDay(Date.now()) } = {}) {
  const total = metrics(sum(rollup));
  const practiceDays = new Set(rollup.map((r) => r.day));
  sessions.forEach((s) => practiceDays.add(s.daily_date || istDay(s.started_at)));
  const streak = streaks([...practiceDays], today);

  // This week vs last week (7-day windows)
  const w1 = metrics(sum(rollup.filter((r) => r.day > addDays(today, -7))));
  const w0 = metrics(sum(rollup.filter((r) => r.day <= addDays(today, -7) && r.day > addDays(today, -14))));

  // Improvement since the start: first 3 practice days vs the latest 3
  const days = [...new Set(rollup.map((r) => r.day))].sort();
  let improvement = null;
  if (days.length >= 4) {
    // Compare like with like: only topics practised in both windows, weighted
    // by how many answers each window has, so a change in topic mix can't fake progress.
    const k = Math.min(3, Math.floor(days.length / 2));
    const firstDays = days.slice(0, k), lastDays = days.slice(-k);
    let w = 0, accFrom = 0, accTo = 0, secFrom = 0, secTo = 0, wSec = 0;
    for (const t of new Set(rollup.map((r) => r.topic))) {
      const a = metrics(sum(rollup.filter((r) => r.topic === t && firstDays.includes(r.day))));
      const b = metrics(sum(rollup.filter((r) => r.topic === t && lastDays.includes(r.day))));
      if (!a.answers || !b.answers) continue;
      const weight = Math.min(a.answers, b.answers);
      w += weight; accFrom += a.accuracy * weight; accTo += b.accuracy * weight;
      if (a.avgSec && b.avgSec) { wSec += weight; secFrom += a.avgSec * weight; secTo += b.avgSec * weight; }
    }
    if (w > 0) {
      const sf = wSec ? secFrom / wSec : null, st = wSec ? secTo / wSec : null;
      improvement = {
        firstDays, lastDays,
        accuracyFrom: accFrom / w, accuracyTo: accTo / w,
        secFrom: round1(sf), secTo: round1(st),
        fasterPct: sf && st ? Math.round((1 - st / sf) * 100) : null,
      };
    }
  }

  // Weekly trend, last 12 weeks
  const thisWeek = weekStart(today);
  const weekly = [];
  for (let i = 11; i >= 0; i--) {
    const ws = addDays(thisWeek, -7 * i), we = addDays(ws, 6);
    const m = metrics(sum(rollup.filter((r) => r.day >= ws && r.day <= we)));
    weekly.push({ weekStart: ws, ...m });
  }

  // Activity for the last 84 days (calendar)
  const activity = [];
  for (let i = 83; i >= 0; i--) {
    const d = addDays(today, -i);
    activity.push({ day: d, answers: sum(rollup.filter((r) => r.day === d)).attempts });
  }

  // Per topic
  const recentSince = addDays(today, -13);
  const topicIds = [...new Set(rollup.map((r) => r.topic))];
  const topics = topicIds.map((id) => {
    const rows = rollup.filter((r) => r.topic === id);
    const all = metrics(sum(rows));
    const recentRows = rows.filter((r) => r.day >= recentSince);
    const recent = metrics(sum(recentRows));
    const tdays = [...new Set(rows.map((r) => r.day))].sort();
    let fasterPct = null;
    if (tdays.length >= 2) {
      const half = Math.floor(tdays.length / 2);
      const a = metrics(sum(rows.filter((r) => tdays.slice(0, half).includes(r.day))));
      const b = metrics(sum(rows.filter((r) => tdays.slice(half).includes(r.day))));
      if (a.avgSec && b.avgSec) fasterPct = Math.round((1 - b.avgSec / a.avgSec) * 100);
    }
    return {
      id, name: topicName(id), link: topicLink(id), skill: !TOPICS[id] || !TOPICS[id].guide ? 'skill' : 'topic',
      ...all,
      recentAnswers: recent.answers, recentAccuracy: recent.accuracy, recentSec: recent.avgSec,
      fasterPct, lastDay: tdays[tdays.length - 1] || null,
    };
  }).sort((a, b) => b.answers - a.answers);

  // Weak spots: enough answers, ranked by recent (else overall) accuracy, then by slow-down
  const weakSpots = topics
    .filter((t) => t.answers >= 8 && !['memory', 'reaction', 'general'].includes(t.id))
    .map((t) => ({ ...t, focusAccuracy: t.recentAnswers >= 5 ? t.recentAccuracy : t.accuracy }))
    .filter((t) => t.focusAccuracy !== null && (t.focusAccuracy < 0.8 || (t.fasterPct !== null && t.fasterPct < -10)))
    .sort((a, b) => a.focusAccuracy - b.focusAccuracy || (a.fasterPct || 0) - (b.fasterPct || 0))
    .slice(0, 3)
    .map((t) => ({ id: t.id, name: t.name, link: t.link, accuracy: t.focusAccuracy, avgSec: t.recentSec || t.avgSec,
      reason: t.focusAccuracy < 0.8 ? 'accuracy' : 'speed' }));

  // Daily Tvara history
  const dailies = sessions.filter((s) => s.source === 'daily')
    .sort((a, b) => String(b.daily_date).localeCompare(String(a.daily_date)));
  const daily = {
    played: dailies.length,
    best: dailies.reduce((m, s) => Math.max(m, s.correct || 0), 0),
    avg: dailies.length ? round1(dailies.reduce((x, s) => x + (s.correct || 0), 0) / dailies.length) : null,
    streak: streaks(dailies.map((s) => s.daily_date), today),
    recent: dailies.slice(0, 14).map((s) => ({ date: s.daily_date, correct: s.correct, questions: s.questions, sec: s.duration_ms ? Math.round(s.duration_ms / 1000) : null })),
  };

  // Recent mistakes to review
  const mistakes = attempts.filter((a) => !a.correct && a.question)
    .sort((a, b) => String(b.answered_at).localeCompare(String(a.answered_at)))
    .slice(0, 15)
    .map((a) => ({ question: a.question, given: a.given, expected: a.expected, topic: a.topic, name: topicName(a.topic), at: a.answered_at }));

  // Question sets (e.g. LR sets): time and accuracy per set
  const setMap = new Map();
  for (const a of attempts) {
    if (!a.set_id) continue;
    let s = setMap.get(a.set_id);
    if (!s) { s = { setId: a.set_id, topic: a.topic, name: topicName(a.topic), questions: 0, correct: 0, time_ms: 0, last: a.answered_at }; setMap.set(a.set_id, s); }
    s.questions++; if (a.correct) s.correct++; s.time_ms += a.time_ms || 0;
    if (a.answered_at > s.last) s.last = a.answered_at;
  }
  const sets = [...setMap.values()].sort((a, b) => String(b.last).localeCompare(String(a.last))).slice(0, 10)
    .map((s) => ({ ...s, accuracy: ratio(s.correct, s.questions), minutes: round1(s.time_ms / 60000) }));

  return {
    today, total, streak,
    thisWeek: w1, lastWeek: w0,
    improvement, weekly, activity, topics, weakSpots,
    readiness: exam ? examReadiness(exam, rollup, today) : null,
    daily, mistakes, sets,
    sessions: sessions.length,
    empty: total.answers === 0 && sessions.length === 0,
  };
}
