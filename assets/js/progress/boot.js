/* ══════════════════════════════════════════
   Tvara — Progress boot (loaded on every page by common.js).
   - Stores every finished drill ('tvara:attempt' from drill-kit.js, plus any
     records in localStorage 'tvara_attempts' it hasn't seen).
   - Imports old Daily Tvara results once.
   - When the learner is signed in, uploads new answers shortly after they
     happen and whenever the device comes back online.
   Guests never load the sign-in library.
   ══════════════════════════════════════════ */

import { ingestDrillRecord, importDrillList, importLegacyDaily, closeStaleSessions } from './track.js';
import { cloudEnabled } from './config.js';

let timer = null;

async function syncSoon(delay = 1500) {
  if (!cloudEnabled()) return;
  const cloud = await import('./cloud.js');
  if (!cloud.hasStoredSession()) return;
  clearTimeout(timer);
  timer = setTimeout(() => { cloud.sync().catch(() => { /* retried on the next answer or when online */ }); }, delay);
}

document.addEventListener('tvara:attempt', (e) => { ingestDrillRecord(e.detail).catch(() => {}); });
document.addEventListener('tvara:progress', () => { syncSoon(); });
window.addEventListener('online', () => { syncSoon(0); });

(async () => {
  try {
    await importLegacyDaily();
    await importDrillList();
    await closeStaleSessions();
  } catch (_) { /* storage blocked: the site still works, just without tracking */ }
  syncSoon(500);
})();
