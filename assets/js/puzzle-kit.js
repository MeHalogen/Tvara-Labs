/* ══════════════════════════════════════════════════════
   Tvara — Puzzle kit
   Shared by the daily puzzle games (Seat Logic, Symbol
   Algebra, Cipher Sprint …): IST dates, seeded random
   numbers, a per-game daily record with streaks, and
   sharing.
   ══════════════════════════════════════════════════════ */

export function istDate(offsetDays = 0) {
  const ms = Date.now() + 5.5 * 3600 * 1000 + offsetDays * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

export function dayNumber(dateStr, launch) {
  const a = Date.parse(launch + 'T00:00:00Z');
  const b = Date.parse(dateStr + 'T00:00:00Z');
  return Math.floor((b - a) / 86400000) + 1;
}

export function msToNextIST() {
  const nowIst = Date.now() + 5.5 * 3600 * 1000;
  return Math.floor(nowIst / 86400000 + 1) * 86400000 - nowIst;
}

export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Small random helper bound to one generator
export function makeRng(seed) {
  const r = typeof seed === 'number' ? mulberry32(seed) : mulberry32(hashStr(String(seed)));
  const api = {
    next: r,
    int: (a, b) => Math.floor(r() * (b - a + 1)) + a,
    pick: (arr) => arr[Math.floor(r() * arr.length)],
    shuffle: (arr) => {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    },
  };
  return api;
}

/* ── Daily record per game ── */
export function dailyStore(game) {
  const key = 'tvara_g_' + game;
  const load = () => { try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch (_) { return {}; } };
  const save = (d) => { try { localStorage.setItem(key, JSON.stringify(d)); } catch (_) {} };
  return {
    load,
    today() { const d = load(); return d.history ? d.history[istDate()] || null : null; },
    streak() {
      const d = load();
      if (!d.lastDate) return 0;
      return d.lastDate === istDate() || d.lastDate === istDate(-1) ? d.streak || 0 : 0;
    },
    record(entry) {
      const d = load();
      const today = istDate();
      d.history = d.history || {};
      if (d.history[today]) return d; // first finish of the day counts
      d.history[today] = entry;
      d.streak = d.lastDate === istDate(-1) ? (d.streak || 0) + 1 : (d.lastDate === today ? d.streak || 1 : 1);
      d.lastDate = today;
      const keys = Object.keys(d.history).sort();
      while (keys.length > 60) delete d.history[keys.shift()];
      save(d);
      return d;
    },
  };
}

export function track(name, params) {
  try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (_) {}
}

export function toast(msg, dur = 2000) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('show'), dur);
}

export async function shareText(text, title, game) {
  track('puzzle_share', { game, method: navigator.share ? 'native' : 'copy' });
  if (navigator.share) {
    try { await navigator.share({ title, text }); return; } catch (_) { /* cancelled */ }
    return;
  }
  try { await navigator.clipboard.writeText(text); toast('Copied. Paste it in your group!'); }
  catch (_) { toast('Could not copy. Try again.'); }
}

export function whatsappLink(text) {
  return 'https://wa.me/?text=' + encodeURIComponent(text);
}

export function fmtClock(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
