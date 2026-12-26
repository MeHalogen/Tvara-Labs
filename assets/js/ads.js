/* ══════════════════════════════════════════
   Tvara — Google AdSense in the reserved ad spaces
   The AdSense script itself is in every page's <head>.
   This file fills the .ad-slot boxes that the pages already reserve:
   - a box stays collapsed until Google actually fills it (no empty gaps
     while the site is in review or when there is no ad to show)
   - game and Daily pages: the box under the game is only filled and shown while no
     round is running (pre-play and result screens), never during play
   - ?ads=preview keeps the striped placeholders and loads no ads
   ══════════════════════════════════════════ */

const CLIENT = 'ca-pub-4547289987706622';
const SLOT_PAGES = '8719154039';  // "Tvara pages" display unit
const SLOT_GAMES = '3069719021';  // "Tvara game results" display unit
const FILLED_KEY = 'tv_ads_filled'; // set once ads have filled here, so later visits reserve space up front

const root = document.documentElement;
// The screens on game pages that hold a running round.
const PLAY_SCREENS = '#pz-play, #game-screen, #dt-play, [id$="-game"]';

function isVisible(el) {
  return !!(el && el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden';
}

function roundRunning() {
    return [...document.querySelectorAll(PLAY_SCREENS)].some(isVisible);
}

function rememberFilled() {
  try { localStorage.setItem(FILLED_KEY, '1'); } catch (e) {}
  root.classList.add('ads-on');
}

function fill(slot) {
  if (slot.dataset.adState) return;
  slot.dataset.adState = 'loading';
  const isGame = isHeld(slot);
  const ins = document.createElement('ins');
  ins.className = 'adsbygoogle';
  ins.dataset.adClient = CLIENT;
  ins.dataset.adSlot = isGame ? SLOT_GAMES : SLOT_PAGES;
  slot.appendChild(ins);

  // AdSense marks the <ins> with data-ad-status="filled" or "unfilled".
  new MutationObserver((_, obs) => {
    const status = ins.getAttribute('data-ad-status');
    if (!status) return;
    obs.disconnect();
    if (status === 'filled') {
      slot.dataset.adState = 'filled';
      rememberFilled();
    } else {
      slot.dataset.adState = 'empty';
    }
  }).observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });

  try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { slot.dataset.adState = 'empty'; }
}

const isHeld = (s) => /^(game|daily)-/.test(s.dataset.ad || '');
let io = null;
const heldSlots = [];

function syncHeld() {
  const running = roundRunning();
  heldSlots.forEach((s) => {
    if (s.classList.contains('ad-hold') !== running) s.classList.toggle('ad-hold', running);
    if (!running) fill(s);
  });
}

// Pick up ad spaces, including ones a page draws later (the Progress page builds its own).
function scan() {
  document.querySelectorAll('.ad-slot:not([data-ad-seen])').forEach((s) => {
    s.dataset.adSeen = '1';
    root.classList.add('ads-live');
    if (isHeld(s)) { heldSlots.push(s); return; }
    if (io) io.observe(s); else fill(s);
  });
  if (heldSlots.length) syncHeld();
}

function init() {
  if (root.classList.contains('ads-preview')) return;
  try { if (localStorage.getItem(FILLED_KEY)) root.classList.add('ads-on'); } catch (e) {}
  if ('IntersectionObserver' in window) {
    // Content pages: fill each box as it comes near the screen.
    io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); fill(e.target); } });
    }, { rootMargin: '300px 0px' });
  }
  scan();
  // Game pages: hold the box while a round runs; also catch boxes added later.
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; scan(); });
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
