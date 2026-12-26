/* ══════════════════════════════════════════
   Tvara — Common UI on every page
   footer, nav state (streak + avatar), scroll reveal,
   theme follow-system, focus mode, service worker
   ══════════════════════════════════════════ */

import { activeDays, streak, loadName, initials } from './stats.js';
import './ads.js';

function ensureFooter() {
  if (document.getElementById('tf-footer')) return;
  const footer = document.createElement('footer');
  footer.id = 'tf-footer';
  footer.className = 'tf-footer';
  footer.innerHTML = `
    <div class="tf-footer-inner">
      <div class="tf-footer-left">
        <span class="tf-footer-brand"><img src="/assets/logo-mark.webp" width="240" height="145" alt=""/>Tvara</span>
        <span class="tf-footer-mini">Your daily speed gym for aptitude. Free, no login.</span>
      </div>
      <nav class="tf-footer-links" aria-label="Footer">
        <a href="/daily/">Daily Tvara</a>
        <a href="/drills/">Drills</a>
        <a href="/practice/">Guides</a>
        <a href="/progress/">Progress</a>
        <a href="/about/">About</a>
        <a href="/legal/privacy.html">Privacy</a>
        <a href="/legal/terms.html">Terms</a>
        <a href="/legal/cookies.html">Cookies</a>
        <a href="mailto:hello@tvaralabs.in">Contact</a>
      </nav>
      <div class="tf-footer-copy">\u0924\u094d\u0935\u0930\u093e (tvara) means speed. Made in India by Tvara Labs.</div>
    </div>
  `;
  const tabs = document.querySelector('.tf-tabs');
  if (tabs) tabs.before(footer); else document.body.appendChild(footer);
}

function initNav() {
  const nav = document.querySelector('.tf-nav');
  if (nav) {
    const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 6);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }
  try {
    const s = streak(activeDays());
    const chip = document.getElementById('tf-streak');
    if (chip && s.days > 0) {
      document.getElementById('tf-streak-n').textContent = s.days;
      chip.title = s.today ? `${s.days} day streak` : `${s.days} day streak. Play today to keep it.`;
      chip.hidden = false;
    }
  } catch (_) {}
  const av = document.getElementById('tf-avatar');
  if (av) {
    const n = loadName();
    if (n) { av.textContent = initials(n); av.setAttribute('aria-label', `Your profile, ${n}`); }
  }
}

/* Blocks marked .tv-reveal fade up as they scroll into view */
function initReveal() {
  const els = document.querySelectorAll('.tv-reveal');
  if (!els.length) return;
  if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('tv-in')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('tv-in'); io.unobserve(en.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
  els.forEach((e) => io.observe(e));
}
export function revealNew(root = document) {
  root.querySelectorAll('.tv-reveal:not(.tv-in)').forEach((e) => {
    requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add('tv-in')));
  });
}

/* Theme: follow the phone's setting live when the person chose "System" */
function initTheme() {
  try {
    const s = JSON.parse(localStorage.getItem('tvara_settings') || '{}');
    if (s.theme === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const apply = () => { document.documentElement.dataset.theme = mq.matches ? 'dark' : 'light'; syncThemeColor(); };
      mq.addEventListener ? mq.addEventListener('change', apply) : mq.addListener(apply);
    }
  } catch (_) {}
  syncThemeColor();
}
export function syncThemeColor() {
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = document.documentElement.dataset.theme === 'dark' ? '#12172A' : '#F5F7FC';
}

/* Focus mode: games call window.tvFocus(true) while a round runs, to hide the tab bar */
window.tvFocus = (on) => document.body.classList.toggle('tf-focus', !!on);

function boot() {
  ensureFooter();
  initNav();
  initReveal();
  initTheme();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
