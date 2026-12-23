/* ══════════════════════════════════════════
   Tvara — Accounts and cloud sync (Supabase).
   The Supabase library (~57 KB gzipped) is served from our own domain and
   loaded only when someone signs in or is already signed in, so guests
   download nothing extra.
   ══════════════════════════════════════════ */

import { SUPABASE_URL, SUPABASE_ANON_KEY, cloudEnabled } from './config.js';
import * as store from './localdb.js';
import { isExam } from './topics.js';

const LIB = '/assets/vendor/supabase-js-2.121.0.js';
const STORAGE_KEY = 'tvara-auth';
const SESSION_BATCH = 100;
const ATTEMPT_BATCH = 1500;
const LEGACY_BEST_KEYS = ['tf_pp_best', 'tf_rr_best', 'tf_ll_best', 'tf_mg_best', 'tf_sm_best', 'tf_ws_best', 'tf_ps_best', 'tf_pc_best'];

let clientPromise = null;
let syncing = null;

export { cloudEnabled };

/* True if this browser holds a sign-in, without loading the library. */
export function hasStoredSession() {
  try { return cloudEnabled() && !!localStorage.getItem(STORAGE_KEY); } catch (_) { return false; }
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (window.supabase && window.supabase.createClient) { resolve(); return; }
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load sign-in library'));
    document.head.appendChild(s);
  });
}

export function client() {
  if (!cloudEnabled()) return Promise.resolve(null);
  if (!clientPromise) {
    clientPromise = loadScript(LIB).then(() => window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: STORAGE_KEY },
    })).catch((e) => { clientPromise = null; throw e; });
  }
  return clientPromise;
}

export async function currentUser() {
  const c = await client();
  if (!c) return null;
  const { data } = await c.auth.getSession();
  return data && data.session ? data.session.user : null;
}

export async function onAuthChange(cb) {
  const c = await client();
  if (!c) return () => {};
  const { data } = c.auth.onAuthStateChange((event, session) => cb(event, session ? session.user : null));
  return () => data.subscription.unsubscribe();
}

export async function signInWithGoogle(returnTo = '/progress/') {
  const c = await client();
  const { error } = await c.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: location.origin + returnTo },
  });
  if (error) throw error;
}

export async function sendEmailCode(email) {
  const c = await client();
  const { error } = await c.auth.signInWithOtp({ email: String(email).trim(), options: { shouldCreateUser: true } });
  if (error) throw error;
}

export async function verifyEmailCode(email, code) {
  const c = await client();
  const { data, error } = await c.auth.verifyOtp({ email: String(email).trim(), token: String(code).trim(), type: 'email' });
  if (error) throw error;
  return data.user;
}

export async function signOut() {
  const c = await client();
  if (c) await c.auth.signOut();
  await store.clearSynced();          // the next person on this device sees none of it
  await store.setMeta('syncOwner', null);
}

/* ── Who owns the answers on this device ──
   Answers made before sign-in are added to an account only after the learner
   agrees (see progress page). After that, new answers sync automatically. */
export async function syncOwner() { return store.getMeta('syncOwner'); }
export async function setSyncOwner(uid) { await store.setMeta('syncOwner', uid); }

/* Upload everything not yet in the cloud. Safe to call often. */
export function sync() {
  if (!syncing) syncing = doSync().finally(() => { syncing = null; });
  return syncing;
}

async function doSync() {
  if (!cloudEnabled() || !hasStoredSession()) return { skipped: true };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { skipped: true };
  const user = await currentUser();
  if (!user) return { skipped: true };
  if ((await syncOwner()) !== user.id) return { needsConsent: true };
  const c = await client();
  let stored = { sessions: 0, attempts: 0 };
  for (let round = 0; round < 50; round++) {
    const { sessions, attempts } = await store.unsynced(100000);
    if (!sessions.length && !attempts.length) break;
    // Send sessions first, with their answers, in bounded batches.
    const batchSessions = sessions.slice(0, SESSION_BATCH);
    const ids = new Set(batchSessions.map((s) => s.id));
    const pending = new Set(sessions.map((s) => s.id));
    const batchAttempts = attempts
      .filter((a) => ids.has(a.session_id) || !pending.has(a.session_id))
      .slice(0, ATTEMPT_BATCH);
    const strip = (r) => { const { synced, ...rest } = r; return rest; };
    const { data, error } = await c.rpc('sync_progress', {
      p_sessions: batchSessions.map(strip),
      p_attempts: batchAttempts.map(strip),
    });
    if (error) throw error;
    stored.sessions += data.sessions; stored.attempts += data.attempts;
    await store.markSynced(batchSessions.map((s) => s.id), batchAttempts.map((a) => a.id));
    const progress = batchAttempts.length + batchSessions.filter((s) => s.ended_at).length;
    if (!progress) break;  // only open sessions left; they go up again when they end
  }
  await store.prune();
  return stored;
}

/* Carry old per-game bests and the chosen name into the profile, once. */
export async function ensureProfile(user) {
  const c = await client();
  const { data } = await c.from('profiles').select('id, display_name, target_exam').eq('id', user.id).maybeSingle();
  if (data) return data;
  const legacy = {};
  LEGACY_BEST_KEYS.forEach((k) => { const v = Number(localStorage.getItem(k) || 0); if (v > 0) legacy[k] = v; });
  let name = null, exam = null;
  try { const u = JSON.parse(localStorage.getItem('tvara_data') || '{}'); if (/^[A-Za-z0-9 _-]{1,24}$/.test(u.username || '')) name = u.username; } catch (_) {}
  try { const s = JSON.parse(localStorage.getItem('tvara_settings') || '{}'); exam = isExam(s.targetExam) ? s.targetExam : null; } catch (_) {}
  const row = { id: user.id, display_name: name, target_exam: exam, legacy };
  const { data: created, error } = await c.from('profiles').insert(row).select('id, display_name, target_exam').single();
  if (error && error.code !== '23505') throw error;
  return created || row;
}

export async function saveProfile(user, fields) {
  const c = await client();
  const { error } = await c.from('profiles').update(fields).eq('id', user.id);
  if (error) throw error;
}

async function pageAll(query, size = 1000, max = 20000) {
  const out = [];
  for (let from = 0; from < max; from += size) {
    const { data, error } = await query().range(from, from + size - 1);
    if (error) throw error;
    out.push(...data);
    if (data.length < size) break;
  }
  return out;
}

/* Everything the progress view needs from the cloud. */
export async function fetchProgress() {
  const c = await client();
  const since = new Date(Date.now() - 400 * 86400000).toISOString();
  const [rollup, sessions, attempts] = await Promise.all([
    pageAll(() => c.from('topic_daily').select('day, topic, attempts, correct, time_ms, correct_time_ms').order('day')),
    pageAll(() => c.from('practice_sessions').select('id, source, activity, exam, daily_date, started_at, ended_at, questions, correct, score, duration_ms, legacy').gte('started_at', since).order('started_at', { ascending: false })),
    pageAll(() => c.from('attempts').select('id, session_id, answered_at, topic, kind, set_id, question, given, expected, correct, time_ms').order('answered_at', { ascending: false }), 1000, 2000),
  ]);
  return {
    rollup: rollup.map((r) => ({ ...r, time_ms: Number(r.time_ms), correct_time_ms: Number(r.correct_time_ms) })),
    sessions, attempts,
  };
}

export async function dailyStanding(date) {
  const c = await client();
  const { data, error } = await c.rpc('daily_standing', { p_date: date });
  if (error) throw error;
  return data;
}

/* A full copy of the learner's data as JSON (Profile → Export). */
export async function exportAll(user) {
  const c = await client();
  const [profile, sessions, attempts] = await Promise.all([
    c.from('profiles').select('*').eq('id', user.id).maybeSingle().then((r) => r.data),
    pageAll(() => c.from('practice_sessions').select('*').order('started_at'), 1000, 1e7),
    pageAll(() => c.from('attempts').select('*').order('answered_at'), 1000, 1e7),
  ]);
  return { v: 2, exportedAt: new Date().toISOString(), account: { id: user.id, email: user.email }, profile, sessions, attempts };
}

export async function deleteAccount() {
  const c = await client();
  const { error } = await c.rpc('delete_my_account');
  if (error) throw error;
  await c.auth.signOut().catch(() => {});
  await store.clearAll();
  try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
}
