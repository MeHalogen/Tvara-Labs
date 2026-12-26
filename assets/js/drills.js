/* Tvara — Drills page: filter chips, personal bests, play counts */
import { loadAttempts, byGame } from './stats.js';

const LEGACY = {
  'pattern-pulse': 'tf_pp_best', 'speed-math': 'tf_sm_best', 'percent-panic': 'tf_pc_best', 'prime-sprint': 'tf_ps_best',
  'reflex-rush': 'tf_rr_best', 'logic-lock': 'tf_ll_best', 'memory-grid': 'tf_mg_best', 'word-scramble': 'tf_ws_best',
};

function init() {
  const games = byGame(loadAttempts());
  const cards = [...document.querySelectorAll('.drill[data-game]')];
  cards.forEach((card) => {
    const slug = card.dataset.game;
    const g = games[slug];
    const legacy = LEGACY[slug] ? parseInt(localStorage.getItem(LEGACY[slug]) || '0', 10) : 0;
    const el = document.getElementById('best-' + slug);
    const label = g && g.bestLabel && !legacy ? g.bestLabel : String(Math.max(legacy, g ? g.best : 0));
    if (el && label !== '0') { el.querySelector('span').textContent = `Best ${label}`; el.hidden = false; }
  });

  const chips = [...document.querySelectorAll('.chip[data-f]')];
  const none = document.getElementById('drill-none');
  const apply = (f) => {
    let shown = 0;
    chips.forEach((c) => c.setAttribute('aria-pressed', c.dataset.f === f ? 'true' : 'false'));
    cards.forEach((card) => {
      const isDaily = !!card.querySelector('.drill-tag');
      const ok = f === 'all' || (f === 'daily' ? isDaily : card.dataset.track === f);
      card.hidden = !ok;
      if (ok) { shown++; card.classList.add('tv-in'); }
    });
    none.hidden = shown > 0;
    try { history.replaceState(null, '', f === 'all' ? location.pathname : `#${f}`); } catch (_) {}
  };
  chips.forEach((c) => c.addEventListener('click', () => apply(c.dataset.f)));
  const start = location.hash.slice(1);
  if (chips.some((c) => c.dataset.f === start)) apply(start);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
