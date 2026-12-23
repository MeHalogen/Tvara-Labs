/* ══════════════════════════════════════════
   Tvara — On-device store for progress (IndexedDB).
   Holds every session and answer locally, so progress works without an
   account and nothing is lost offline. Rows with synced = 0 are waiting
   to go to the cloud.
   Falls back to localStorage (capped) where IndexedDB is unavailable.
   ══════════════════════════════════════════ */

const DB_NAME = 'tvara-progress';
const DB_VERSION = 1;
const FALLBACK_KEY = 'tvara_progress_fallback';
const FALLBACK_MAX_ATTEMPTS = 3000;
export const MAX_LOCAL_ATTEMPTS = 50000;

let dbPromise = null;

function req(r) {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
function done(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = tx.onerror = () => reject(tx.error);
  });
}

function openIDB() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    let open;
    try { open = indexedDB.open(DB_NAME, DB_VERSION); } catch (_) { resolve(null); return; }
    open.onupgradeneeded = () => {
      const db = open.result;
      const s = db.createObjectStore('sessions', { keyPath: 'id' });
      s.createIndex('synced', 'synced');
      s.createIndex('started_at', 'started_at');
      const a = db.createObjectStore('attempts', { keyPath: 'id' });
      a.createIndex('synced', 'synced');
      a.createIndex('answered_at', 'answered_at');
      a.createIndex('session_id', 'session_id');
      db.createObjectStore('meta', { keyPath: 'key' });
    };
    open.onsuccess = () => {
      const db = open.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    open.onerror = () => resolve(null);
    open.onblocked = () => resolve(null);
  });
}

function db() {
  if (!dbPromise) dbPromise = openIDB();
  return dbPromise;
}

/* ── localStorage fallback ── */
function fbLoad() {
  try {
    const d = JSON.parse(localStorage.getItem(FALLBACK_KEY) || 'null');
    if (d && d.sessions && d.attempts && d.meta) return d;
  } catch (_) {}
  return { sessions: {}, attempts: {}, meta: {} };
}
function fbSave(d) {
  const ids = Object.keys(d.attempts);
  if (ids.length > FALLBACK_MAX_ATTEMPTS) {
    ids.sort((x, y) => String(d.attempts[x].answered_at).localeCompare(String(d.attempts[y].answered_at)));
    ids.slice(0, ids.length - FALLBACK_MAX_ATTEMPTS).forEach((id) => delete d.attempts[id]);
  }
  try { localStorage.setItem(FALLBACK_KEY, JSON.stringify(d)); } catch (_) {}
}

/* ── Public API ── */
export async function putSession(row) {
  const d = await db();
  if (!d) { const f = fbLoad(); f.sessions[row.id] = row; fbSave(f); return; }
  const tx = d.transaction('sessions', 'readwrite');
  tx.objectStore('sessions').put(row);
  await done(tx);
}

export async function getSession(id) {
  const d = await db();
  if (!d) return fbLoad().sessions[id] || null;
  return (await req(d.transaction('sessions').objectStore('sessions').get(id))) || null;
}

export async function putAttempts(rows) {
  if (!rows.length) return;
  const d = await db();
  if (!d) { const f = fbLoad(); rows.forEach((r) => { f.attempts[r.id] = r; }); fbSave(f); return; }
  const tx = d.transaction('attempts', 'readwrite');
  const st = tx.objectStore('attempts');
  rows.forEach((r) => st.put(r));
  await done(tx);
}

export async function allSessions() {
  const d = await db();
  if (!d) return Object.values(fbLoad().sessions);
  return req(d.transaction('sessions').objectStore('sessions').getAll());
}

export async function allAttempts() {
  const d = await db();
  if (!d) return Object.values(fbLoad().attempts);
  return req(d.transaction('attempts').objectStore('attempts').getAll());
}

export async function unsynced(limitAttempts = 1000) {
  const d = await db();
  if (!d) {
    const f = fbLoad();
    return {
      sessions: Object.values(f.sessions).filter((s) => !s.synced),
      attempts: Object.values(f.attempts).filter((a) => !a.synced).slice(0, limitAttempts),
    };
  }
  const tx = d.transaction(['sessions', 'attempts']);
  const sessions = await req(tx.objectStore('sessions').index('synced').getAll(0));
  const attempts = await req(tx.objectStore('attempts').index('synced').getAll(0, limitAttempts));
  return { sessions, attempts };
}

export async function countUnsynced() {
  const d = await db();
  if (!d) { const f = fbLoad(); return Object.values(f.attempts).filter((a) => !a.synced).length + Object.values(f.sessions).filter((s) => !s.synced).length; }
  const tx = d.transaction(['sessions', 'attempts']);
  const a = await req(tx.objectStore('attempts').index('synced').count(0));
  const s = await req(tx.objectStore('sessions').index('synced').count(0));
  return a + s;
}

/* Mark rows as stored in the cloud. A session is only marked once it has ended,
   so its final totals still go up after the last answer. */
export async function markSynced(sessionIds, attemptIds) {
  const d = await db();
  if (!d) {
    const f = fbLoad();
    sessionIds.forEach((id) => { if (f.sessions[id] && f.sessions[id].ended_at) f.sessions[id].synced = 1; });
    attemptIds.forEach((id) => { if (f.attempts[id]) f.attempts[id].synced = 1; });
    fbSave(f); return;
  }
  const tx = d.transaction(['sessions', 'attempts'], 'readwrite');
  const ss = tx.objectStore('sessions'), as = tx.objectStore('attempts');
  for (const id of sessionIds) {
    const r = await req(ss.get(id));
    if (r && r.ended_at) { r.synced = 1; ss.put(r); }
  }
  for (const id of attemptIds) {
    const r = await req(as.get(id));
    if (r) { r.synced = 1; as.put(r); }
  }
  await done(tx);
}

export async function getMeta(key, fallback = null) {
  const d = await db();
  if (!d) { const v = fbLoad().meta[key]; return v === undefined ? fallback : v; }
  const r = await req(d.transaction('meta').objectStore('meta').get(key));
  return r ? r.value : fallback;
}

export async function setMeta(key, value) {
  const d = await db();
  if (!d) { const f = fbLoad(); f.meta[key] = value; fbSave(f); return; }
  const tx = d.transaction('meta', 'readwrite');
  tx.objectStore('meta').put({ key, value });
  await done(tx);
}

/* Remove rows already in the cloud (on sign-out, so the next person on this
   device doesn't see them). Unsynced rows stay: they were made on this device. */
export async function clearSynced() {
  const d = await db();
  if (!d) {
    const f = fbLoad();
    Object.keys(f.sessions).forEach((id) => { if (f.sessions[id].synced) delete f.sessions[id]; });
    Object.keys(f.attempts).forEach((id) => { if (f.attempts[id].synced) delete f.attempts[id]; });
    fbSave(f); return;
  }
  const tx = d.transaction(['sessions', 'attempts'], 'readwrite');
  for (const name of ['sessions', 'attempts']) {
    const st = tx.objectStore(name);
    const keys = await req(st.index('synced').getAllKeys(1));
    keys.forEach((k) => st.delete(k));
  }
  await done(tx);
}

/* Wipe everything on this device (Profile → reset, or account deletion). */
export async function clearAll() {
  const d = await db();
  if (!d) { try { localStorage.removeItem(FALLBACK_KEY); } catch (_) {} return; }
  const tx = d.transaction(['sessions', 'attempts', 'meta'], 'readwrite');
  ['sessions', 'attempts', 'meta'].forEach((n) => tx.objectStore(n).clear());
  await done(tx);
}

/* Keep the device store bounded: drop the oldest answers that are already in the cloud. */
export async function prune() {
  const d = await db();
  if (!d) return;
  const tx = d.transaction('attempts', 'readwrite');
  const st = tx.objectStore('attempts');
  const total = await req(st.count());
  if (total <= MAX_LOCAL_ATTEMPTS) { await done(tx); return; }
  let extra = total - MAX_LOCAL_ATTEMPTS;
  await new Promise((resolve) => {
    const cur = st.index('answered_at').openCursor();
    cur.onsuccess = () => {
      const c = cur.result;
      if (!c || extra <= 0) { resolve(); return; }
      if (c.value.synced) { c.delete(); extra--; }
      c.continue();
    };
    cur.onerror = () => resolve();
  });
  await done(tx);
}

/* For tests */
export function _reset() { dbPromise = null; }
