/* ══════════════════════════════════════════
   Tvara — Home page
   Greeting, Daily tile, week strip, progress tile,
   personal bests and the hero mini question.
   Everything comes from this device's own practice.
   ══════════════════════════════════════════ */

import { loadUser } from './user.js';
import {
  loadAttempts, loadDaily, activeDays, streak, summary, dailySeries, byGame,
  istDate, icon, fmtPct,
} from './stats.js';

const LAUNCH = '2026-12-24';
const $ = (id) => document.getElementById(id);

function dayNumber(d) {
  return Math.floor((Date.parse(d + 'T00:00:00Z') - Date.parse(LAUNCH + 'T00:00:00Z')) / 86400000) + 1;
}
function msToNextIST() {
  const now = Date.now() + 5.5 * 3600 * 1000;
  return Math.floor(now / 86400000 + 1) * 86400000 - now;
}
function hhmmss(ms) {
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
function istHour() { return new Date(Date.now() + 5.5 * 3600 * 1000).getUTCHours(); }

/* ── Greeting ── */
function initHello(days, st) {
  const el = $('hub-hello');
  if (!el) return;
  const user = loadUser();
  const h = istHour();
  const part = h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  if (days.size === 0) { el.textContent = `${part}! Welcome to Tvara.`; return; }
  const tail = st.today ? (st.days > 1 ? ` Day ${st.days} of your streak is done.` : ' You practised today.')
    : st.days > 0 ? ` Play today to keep your ${st.days}-day streak.` : '';
  el.textContent = `${part}, ${user.username}.${tail}`;
}

/* ── Daily tile ── */
function initDaily(daily) {
  const today = istDate();
  const num = dayNumber(today);
  const entry = daily.history && daily.history[today];
  $('dt-label').textContent = `Daily Tvara #${num}`;
  if (!entry) return;
  const tile = $('daily-tile');
  $('dt-title').innerHTML = `<span class="daily-score">${entry.score}/10<small>in ${entry.used}s</small></span>`;
  const grid = (entry.grid || []).map((r) => `<i class="${r === 1 ? 'ok' : r === 0 ? 'no' : ''}"></i>`).join('');
  $('dt-sub').outerHTML = `<div class="daily-grid" aria-label="${entry.score} of 10 right">${grid}</div><div class="daily-next" id="dt-next">Next Daily in ${hhmmss(msToNextIST())}</div>`;
  const dstreak = (daily.lastDate === today || daily.lastDate === istDate(-1)) ? (daily.streak || 0) : 0;
  $('dt-next').insertAdjacentHTML('afterend', `<div class="daily-meta"><span>Daily streak ${dstreak}</span><span>Best ${daily.best || entry.score}/10</span></div>`);
  $('dt-cta').innerHTML = `${icon('share', 18)} See answers and share`;
  tile.setAttribute('aria-label', `Daily Tvara number ${num} done: ${entry.score} of 10. See answers and share.`);
  setInterval(() => { const n = $('dt-next'); if (n) n.textContent = `Next Daily in ${hhmmss(msToNextIST())}`; }, 1000);
}

/* ── Week strip ── */
function initWeek(days, st) {
  const strip = $('week-strip');
  if (!strip) return;
  const names = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  let html = '';
  for (let i = 6; i >= 0; i--) {
    const d = istDate(-i);
    const wd = new Date(d + 'T00:00:00Z').getUTCDay();
    const on = days.has(d);
    html += `<div class="week-day${on ? ' on' : ''}${i === 0 ? ' today' : ''}"><span class="week-dot">${icon('check', 18)}</span>${names[wd]}</div>`;
  }
  strip.innerHTML = html;
  const chip = $('week-streak');
  if (st.days > 0) {
    chip.querySelector('span').textContent = `${st.days} ${st.days === 1 ? 'day' : 'days'}`;
    chip.hidden = false;
  }
  const played = [...Array(7)].filter((_, i) => days.has(istDate(-i))).length;
  $('week-note').textContent = days.size === 0 ? 'Play any drill today to start a streak.'
    : st.today ? `${played} of the last 7 days. Nice going.`
    : st.days > 0 ? 'Play once today to keep your streak.' : `${played} of the last 7 days. Play today to start a new streak.`;
}

/* ── Progress tile ── */
function sparkPath(vals, w = 200, h = 48) {
  const pts = vals.map((v, i) => [i, v]).filter((p) => p[1] != null);
  if (pts.length < 2) return null;
  const lo = Math.min(...pts.map((p) => p[1])) - 20, hi = Math.max(...pts.map((p) => p[1])) + 20;
  const x = (i) => (i / (vals.length - 1)) * (w - 8) + 4;
  const y = (v) => h - 4 - ((v - lo) / (hi - lo || 1)) * (h - 8);
  const line = pts.map((p, k) => `${k ? 'L' : 'M'}${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  const area = `${line} L${x(last[0]).toFixed(1)} ${h} L${x(pts[0][0]).toFixed(1)} ${h} Z`;
  return { line, area, cx: x(last[0]), cy: y(last[1]) };
}
function initProgress(attempts) {
  const s7 = summary(attempts, 7);
  const all = summary(attempts, 0);
  if (all.index == null) return;
  $('progress-tile').querySelector('.tile-lbl').innerHTML = `${icon('chart')} Speed Index`;
  const cur = s7.index != null ? s7.index : all.index;
  $('pt-num').textContent = cur;
  $('pt-num').classList.remove('word');
  const prev = s7.prev && s7.prev.index;
  const d = $('pt-delta');
  if (prev != null && s7.index != null) {
    const diff = s7.index - prev;
    d.textContent = diff === 0 ? 'Same as last week' : `${diff > 0 ? '+' : ''}${diff} vs last week`;
    d.classList.toggle('down', diff < 0);
  }
  $('pt-note').textContent = `${fmtPct(all.accuracy)} right across ${all.answered} answers`;
  const sp = sparkPath(dailySeries(attempts, 14).map((p) => p.index));
  if (sp) {
    const svg = $('pt-spark');
    svg.innerHTML = `<path class="area" d="${sp.area}"/><path class="line" d="${sp.line}"/><circle cx="${sp.cx}" cy="${sp.cy}" r="4"/>`;
    svg.removeAttribute('hidden');
  }
}

/* ── Personal bests and play counts on drill cards ── */
const LEGACY = { 'pattern-pulse': 'tf_pp_best', 'speed-math': 'tf_sm_best', 'percent-panic': 'tf_pc_best', 'prime-sprint': 'tf_ps_best' };
function initCards(attempts) {
  const games = byGame(attempts);
  document.querySelectorAll('.drill[data-game]').forEach((card) => {
    const slug = card.dataset.game;
    const g = games[slug];
    const foot = card.querySelector('.drill-foot > span:first-child');
    if (foot) foot.textContent = g ? `${g.runs} ${g.runs === 1 ? 'play' : 'plays'}` : 'New';
    const legacy = LEGACY[slug] ? parseInt(localStorage.getItem(LEGACY[slug]) || '0', 10) : 0;
    const best = Math.max(legacy, g ? g.best : 0);
    const el = document.getElementById('best-' + slug);
    if (el && best > 0) { el.querySelector('span').textContent = `Best ${best}`; el.hidden = false; }
  });
}

/* ── Hero mini question ── */
function initHeroQuiz() {
  const widget = $('hq-widget');
  if (!widget) return;
  const opts = widget.querySelectorAll('.hq-opt');
  const feedback = $('hq-feedback');
  const blank = widget.querySelector('.hq-blank');
  opts.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      if (widget.dataset.answered) return;
      widget.dataset.answered = '1';
      const rect = btn.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height);
      const rpl = document.createElement('span');
      rpl.className = 'hq-ripple';
      rpl.style.cssText = `width:${size}px;height:${size}px;left:${(e.clientX || rect.left + rect.width / 2) - rect.left - size / 2}px;top:${(e.clientY || rect.top + rect.height / 2) - rect.top - size / 2}px`;
      btn.appendChild(rpl);
      setTimeout(() => rpl.remove(), 400);
      const ok = btn.dataset.correct === 'true';
      opts.forEach((o) => {
        o.disabled = true;
        if (o.dataset.correct === 'true') o.classList.add('correct');
        else if (o === btn) o.classList.add('wrong');
        else o.classList.add('dimmed');
      });
      if (blank) { blank.textContent = '49'; blank.classList.add('revealed'); }
      feedback.className = 'hq-feedback ' + (ok ? 'fb-correct' : 'fb-wrong');
      feedback.textContent = ok ? 'Correct! They are squares: 4², 5², 6², then 7² = 49.'
        : 'Close. It\u2019s 49: the numbers are 4², 5², 6², so next is 7².';
      requestAnimationFrame(() => requestAnimationFrame(() => feedback.classList.add('show')));
      try { if (typeof window.gtag === 'function') window.gtag('event', 'hero_quiz', { correct: ok }); } catch (_) {}
    });
  });
}

function init() {
  const attempts = loadAttempts();
  const daily = loadDaily();
  const days = activeDays(attempts, daily);
  const st = streak(days);
  initHello(days, st);
  initDaily(daily);
  initWeek(days, st);
  initProgress(attempts);
  initCards(attempts);
  initHeroQuiz();

  const heroBtn = $('hero-play-btn');
  if (heroBtn) heroBtn.addEventListener('click', () => document.dispatchEvent(new CustomEvent('tvara:start-session')));
  const mockBtn = $('mock-set-btn');
  if (mockBtn) mockBtn.addEventListener('click', () => document.dispatchEvent(new CustomEvent('tvara:start-mock')));
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
