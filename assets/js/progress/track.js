/* ══════════════════════════════════════════
   Tvara — Record every answer.
   Usage:
     import { startSession } from '/assets/js/progress/track.js';
     const s = startSession({ source: 'practice', activity: 'percentages' });
     s.answer({ topic: 'percentages', question: '10% of 50', given: '5', expected: '5', correct: true, timeMs: 3200 });
     s.end({ score: 4 });
   Everything is stored on the device first (localdb.js). When the learner is
   signed in, cloud.js uploads it. A 'tvara:progress' event fires after every
   write so the sync can pick it up.
   ══════════════════════════════════════════ */

import * as store from './localdb.js';
import { topicId, isExam } from './topics.js';

const SOURCES = ['drill', 'daily', 'mock', 'practice', 'home'];

export function uuid() {
  try { if (crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (_) {}
  const b = new Uint8Array(16);
  try { crypto.getRandomValues(b); } catch (_) { for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256); }
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s) => UUID_RE.test(String(s || ''));

/* A stable UUID derived from any string id (for drill records that predate UUIDs). */
export function uuidFrom(text) {
  let h1 = 0x811c9dc5, h2 = 0x01000193, h3 = 0x9e3779b9, h4 = 0x85ebca6b;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 2246822519);
    h3 = Math.imul(h3 ^ c, 3266489917); h4 = Math.imul(h4 ^ c, 668265263);
  }
  const hex = [h1, h2, h3, h4].map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
  const v = hex.slice(0, 12) + '4' + hex.slice(13, 16) + ((parseInt(hex[16], 16) & 3) | 8).toString(16) + hex.slice(17, 32);
  return `${v.slice(0, 8)}-${v.slice(8, 12)}-${v.slice(12, 16)}-${v.slice(16, 20)}-${v.slice(20)}`;
}

const clip = (v, n) => (v === null || v === undefined ? null : String(v).slice(0, n));
const toMs = (v) => Math.max(0, Math.min(3600000, Math.round(Number(v) || 0)));
const slugOk = (s) => /^[a-z0-9][a-z0-9-]{0,47}$/.test(String(s || ''));

function notify() {
  try { document.dispatchEvent(new CustomEvent('tvara:progress')); } catch (_) {}
}

function targetExam() {
  try {
    const s = JSON.parse(localStorage.getItem('tvara_settings') || '{}');
    return isExam(s.targetExam) ? s.targetExam : null;
  } catch (_) { return null; }
}

/* Build a clean attempt row from loose input. */
export function makeAttempt(sessionId, a, defaults = {}) {
  const topic = topicId(a.topic || defaults.topic, a.kind);
  const kind = a.kind && slugOk(String(a.kind).toLowerCase()) ? String(a.kind).toLowerCase() : null;
  const exam = isExam(a.exam) ? a.exam : (isExam(defaults.exam) ? defaults.exam : null);
  const diff = Number(a.difficulty);
  return {
    id: isUuid(a.id) ? a.id : uuid(),
    session_id: sessionId,
    answered_at: a.answeredAt || new Date().toISOString(),
    topic,
    kind,
    exam,
    set_id: clip(a.setId, 64),
    question: clip(a.question, 200),
    given: a.given === null || a.given === undefined || a.given === '' ? null : clip(a.given, 80),
    expected: clip(a.expected, 80),
    correct: !!a.correct,
    time_ms: toMs(a.timeMs),
    difficulty: diff >= 1 && diff <= 5 ? Math.round(diff) : null,
    synced: 0,
  };
}

/* Start a practice session. Nothing is stored until the first answer. */
export function startSession({ source, activity, exam = null, dailyDate = null, id = null } = {}) {
  if (!SOURCES.includes(source)) throw new Error('bad source');
  const act = String(activity || source).toLowerCase();
  const row = {
    id: isUuid(id) ? id : uuid(),
    source,
    activity: slugOk(act) ? act : source,
    exam: isExam(exam) ? exam : targetExam(),
    daily_date: source === 'daily' ? dailyDate : null,
    started_at: new Date().toISOString(),
    ended_at: null,
    questions: 0, correct: 0, score: null, duration_ms: null,
    legacy: false,
    synced: 0,
  };
  let saved = false;
  let chain = Promise.resolve();
  const queue = (fn) => { chain = chain.then(fn).catch(() => {}); return chain; };

  return {
    id: row.id,
    answer(a) {
      const att = makeAttempt(row.id, a, { exam: row.exam });
      row.questions += 1;
      if (att.correct) row.correct += 1;
      row.synced = 0;
      return queue(async () => {
        await store.putSession({ ...row });
        saved = true;
        await store.putAttempts([att]);
        notify();
      });
    },
    end({ score = null, durationMs = null } = {}) {
      row.ended_at = new Date().toISOString();
      if (row.ended_at < row.started_at) row.ended_at = row.started_at;
      row.score = score === null ? null : Math.round(Number(score) || 0);
      row.duration_ms = durationMs === null
        ? Math.min(86400000, Date.parse(row.ended_at) - Date.parse(row.started_at))
        : toMs(durationMs);
      row.synced = 0;
      return queue(async () => {
        if (!saved && row.questions === 0) return; // nothing answered: keep no empty session
        await store.putSession({ ...row });
        notify();
      });
    },
  };
}

/* Store a finished drill record (from drill-kit.js: 'tvara:attempt' event or
   the tvara_attempts list). Safe to call more than once for the same record. */
export async function ingestDrillRecord(rec) {
  if (!rec || typeof rec !== 'object' || !rec.game || !rec.startedAt) return false;
  const id = isUuid(rec.id) ? rec.id : uuidFrom('drill:' + (rec.id || rec.startedAt + rec.game));
  if (await store.getSession(id)) return false;
  const items = Array.isArray(rec.items) ? rec.items.slice(0, 200) : [];
  const started = new Date(rec.startedAt);
  if (isNaN(started)) return false;
  const ended = rec.endedAt && !isNaN(new Date(rec.endedAt)) ? new Date(rec.endedAt) : started;
  let t = started.getTime();
  const attempts = items.map((it, i) => {
    t += toMs(it.ms);
    return makeAttempt(id, {
      id: isUuid(it.id) ? it.id : uuidFrom(id + ':' + i),
      topic: rec.topic, kind: it.kind, question: it.q, given: it.given, expected: it.a,
      correct: !!it.ok, timeMs: it.ms, difficulty: it.difficulty,
      answeredAt: new Date(Math.min(t, ended.getTime() || t)).toISOString(),
    }, { exam: targetExam() });
  });
  const act = String(rec.game).toLowerCase();
  const session = {
    id, source: 'drill', activity: slugOk(act) ? act : 'drill', exam: targetExam(), daily_date: null,
    started_at: started.toISOString(),
    ended_at: (ended >= started ? ended : started).toISOString(),
    questions: Math.max(attempts.length, Math.min(1000, Number(rec.answered) || 0)),
    correct: 0, score: Number.isFinite(Number(rec.score)) ? Math.round(Number(rec.score)) : null,
    duration_ms: toMs(rec.durationMs), legacy: attempts.length === 0, synced: 0,
  };
  session.correct = attempts.length ? attempts.filter((a) => a.correct).length : Math.min(session.questions, Number(rec.correct) || 0);
  await store.putSession(session);
  await store.putAttempts(attempts);
  notify();
  return true;
}

/* Pull in drill records the drills kept on this device. */
export async function importDrillList() {
  let list = [];
  try { list = JSON.parse(localStorage.getItem('tvara_attempts') || '[]'); } catch (_) {}
  if (!Array.isArray(list)) return 0;
  let n = 0;
  for (const rec of list) { if (await ingestDrillRecord(rec)) n++; }
  return n;
}

/* One-time import of Daily Tvara results kept before tracking existed
   (score and time only, no per-question rows). */
export async function importLegacyDaily() {
  if (await store.getMeta('legacyDailyImported')) return 0;
  let d = {};
  try { d = JSON.parse(localStorage.getItem('tvara_daily') || '{}'); } catch (_) {}
  const history = d && d.history && typeof d.history === 'object' ? d.history : {};
  const have = new Set((await store.allSessions()).filter((s) => s.source === 'daily').map((s) => s.daily_date));
  let n = 0;
  for (const [date, e] of Object.entries(history)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !e || have.has(date)) continue;
    const id = uuidFrom('daily:' + date);
    const grid = Array.isArray(e.grid) ? e.grid : [];
    const start = new Date(date + 'T00:00:00+05:30');
    await store.putSession({
      id, source: 'daily', activity: 'daily', exam: null, daily_date: date,
      started_at: start.toISOString(),
      ended_at: new Date(start.getTime() + toMs((e.used || 0) * 1000)).toISOString(),
      questions: grid.length || 10, correct: Math.min(grid.length || 10, Number(e.score) || 0),
      score: Number(e.score) || 0, duration_ms: toMs((e.used || 0) * 1000), legacy: true, synced: 0,
    });
    n++;
  }
  await store.setMeta('legacyDailyImported', true);
  if (n) notify();
  return n;
}

/* Sessions left open (tab closed mid-drill) are closed at their last answer,
   so their totals are final and they stop being re-sent. */
export async function closeStaleSessions(maxOpenMs = 3 * 3600000) {
  const now = Date.now();
  const open = (await store.allSessions()).filter((s) => !s.ended_at && now - Date.parse(s.started_at) > maxOpenMs);
  if (!open.length) return 0;
  const attempts = await store.allAttempts();
  for (const s of open) {
    const mine = attempts.filter((a) => a.session_id === s.id);
    const last = mine.reduce((m, a) => (a.answered_at > m ? a.answered_at : m), s.started_at);
    await store.putSession({ ...s, ended_at: last, duration_ms: Math.min(86400000, Date.parse(last) - Date.parse(s.started_at)), synced: 0 });
  }
  notify();
  return open.length;
}
