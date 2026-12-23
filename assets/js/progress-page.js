/* ══════════════════════════════════════════
   Tvara — Progress page
   Guests: everything comes from this device.
   Signed in: the cloud copy plus anything not yet uploaded.
   ══════════════════════════════════════════ */

import * as store from './progress/localdb.js';
import { computeStats, buildRollup, mergeRollups, istDay } from './progress/stats.js';
import { EXAMS, isExam } from './progress/topics.js';
import { cloudEnabled, AUTH_METHODS } from './progress/config.js';
import { importDrillList, importLegacyDaily, closeStaleSessions } from './progress/track.js';

const $ = (id) => document.getElementById(id);
let cloud = null;      // cloud.js module, loaded only when accounts are on
let user = null;
let emailForCode = '';

/* ── Small DOM helper (text only, never HTML from data) ── */
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v);
  }
  kids.flat().forEach((c) => { if (c !== null && c !== undefined && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c))); });
  return n;
}
const pct = (x) => (x === null || x === undefined ? '–' : Math.round(x * 100) + '%');
const sec = (x) => (x === null || x === undefined ? '–' : x.toFixed(1) + 's');
const nf = new Intl.NumberFormat('en-IN');

function track(name, params) {
  try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (_) {}
}

function settings() { try { return JSON.parse(localStorage.getItem('tvara_settings') || '{}'); } catch (_) { return {}; } }
function saveSetting(k, v) { const s = settings(); s[k] = v; try { localStorage.setItem('tvara_settings', JSON.stringify(s)); } catch (_) {} }

function msg(id, text, isErr = false) { const m = $(id); m.textContent = text || ''; m.classList.toggle('err', isErr); }

/* ── Data ── */
async function loadData() {
  const [sessions, attempts] = await Promise.all([store.allSessions(), store.allAttempts()]);
  if (!user) return { rollup: buildRollup(attempts), sessions, attempts };
  const remote = await cloud.fetchProgress();
  const known = new Set(remote.sessions.map((s) => s.id));
  const knownA = new Set(remote.attempts.map((a) => a.id));
  // Answers not yet in the cloud (offline, or just made) are added on top.
  const pendingA = attempts.filter((a) => !a.synced && !knownA.has(a.id));
  return {
    rollup: mergeRollups(remote.rollup, buildRollup(pendingA)),
    sessions: [...remote.sessions, ...sessions.filter((s) => !known.has(s.id) && !s.synced)],
    attempts: [...pendingA, ...remote.attempts],
  };
}

/* ── Rendering ── */
function delta(now, before, { invert = false, unit = '' } = {}) {
  if (now === null || before === null || now === undefined || before === undefined) return { text: '', cls: '' };
  const d = now - before;
  if (Math.abs(d) < 1e-9) return { text: 'same as last week', cls: '' };
  const better = invert ? d < 0 : d > 0;
  const mag = unit === '%' ? Math.round(Math.abs(d) * 100) + ' pts' : unit === 's' ? Math.abs(d).toFixed(1) + 's' : nf.format(Math.abs(d));
  const word = unit === 's' ? (d < 0 ? 'faster' : 'slower') : (d > 0 ? 'up' : 'down');
  return { text: `${mag} ${word} vs last week`, cls: better ? 'pg-up' : 'pg-down' };
}

function setStat(id, value, d) {
  $(id).textContent = value;
  const dn = $(id + '-d');
  if (dn && d) { dn.textContent = d.text; dn.className = 'pg-stat-d ' + d.cls; }
}

function renderChart(weekly) {
  const W = 640, H = 220, L = 36, R = 40, T = 12, B = 28;
  const iw = W - L - R, ih = H - T - B, n = weekly.length, bw = iw / n;
  const maxSec = Math.max(5, ...weekly.map((w) => w.avgSec || 0));
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const add = (tag, attrs, text) => { const e = document.createElementNS(ns, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); if (text !== undefined) e.textContent = text; svg.appendChild(e); return e; };
  [0, 0.5, 1].forEach((f) => {
    const y = T + ih * (1 - f);
    add('line', { x1: L, x2: W - R, y1: y, y2: y, class: 'grid' });
    add('text', { x: L - 6, y: y + 4, 'text-anchor': 'end', class: 'ax' }, Math.round(f * 100) + '%');
    add('text', { x: W - R + 6, y: y + 4, class: 'ax' }, Math.round(f * maxSec) + 's');
  });
  weekly.forEach((w, i) => {
    if (w.avgSec) {
      const h = (w.avgSec / maxSec) * ih;
      add('rect', { x: L + i * bw + bw * 0.22, y: T + ih - h, width: bw * 0.56, height: h, rx: 3, fill: 'rgba(245,158,11,0.45)' })
        .appendChild(Object.assign(document.createElementNS(ns, 'title'), { textContent: `Week of ${w.weekStart}: ${w.avgSec}s per correct answer` }));
    }
    if (i % 2 === 0 || i === n - 1) {
      const d = new Date(w.weekStart + 'T00:00:00Z');
      add('text', { x: L + i * bw + bw / 2, y: H - 8, 'text-anchor': 'middle', class: 'ax' }, d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }));
    }
  });
  const pts = weekly.map((w, i) => (w.accuracy === null ? null : [L + i * bw + bw / 2, T + ih * (1 - w.accuracy)]));
  let path = '', pen = false;
  pts.forEach((p) => { if (!p) { pen = false; return; } path += (pen ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); pen = true; });
  if (path) add('path', { d: path, fill: 'none', stroke: 'var(--purple)', 'stroke-width': 2.5, 'stroke-linejoin': 'round' });
  pts.forEach((p, i) => { if (p) add('circle', { cx: p[0], cy: p[1], r: 3.5, fill: 'var(--purple)' }).appendChild(Object.assign(document.createElementNS(ns, 'title'), { textContent: `Week of ${weekly[i].weekStart}: ${pct(weekly[i].accuracy)} accuracy, ${weekly[i].answers} answers` })); });
  $('pg-chart').replaceChildren(svg);
}

function renderReadiness(stats, examId) {
  const box = $('pg-ready');
  if (!examId) {
    box.replaceChildren(el('p', { class: 'pg-muted pg-small', text: 'Pick the exam you are preparing for to see how much of it you have under control.' }));
    return;
  }
  const r = stats.readiness;
  const pace = r.secondsPerQ ? el('p', { class: 'pg-muted pg-small', text: `${r.name} gives you about ${r.secondsPerQ} seconds per question.` }) : null;
  box.replaceChildren(
    el('div', { class: 'pg-ready-score' }, el('b', { text: String(r.score) }), el('span', { class: 'pg-muted', text: `/ 100 · ${r.covered} of ${r.total} topics practised` })),
    el('p', { class: 'pg-muted pg-small', text: 'Each topic counts your accuracy over the last 30 days, with full credit from 30 answers. Topics you have not practised count as zero.' }),
    pace,
    el('ul', { class: 'pg-bars' }, r.parts.map((p) => el('li', {},
      p.link ? el('a', { class: 'pg-link', href: p.link, text: p.name }) : el('span', { text: p.name }),
      el('div', { class: 'pg-bar', title: p.answers ? `${p.answers} answers, ${pct(p.accuracy)} accuracy` : 'Not practised yet' }, el('i', { style: `width:${Math.round(p.mastery * 100)}%` })),
      el('span', { class: 'v', text: p.answers ? pct(p.accuracy) : '–' })))),
  );
}

function renderTopics(stats) {
  $('pg-topics').replaceChildren(...stats.topics.map((t) => el('tr', {},
    el('td', { text: t.name }),
    el('td', { text: nf.format(t.answers) }),
    el('td', { text: pct(t.accuracy) }),
    el('td', { text: t.recentAnswers ? pct(t.recentAccuracy) : '–' }),
    el('td', { text: sec(t.avgSec) }),
    el('td', { class: t.fasterPct > 0 ? 'pg-up' : t.fasterPct < 0 ? 'pg-down' : '', text: t.fasterPct === null ? '–' : (t.fasterPct > 0 ? `${t.fasterPct}% faster` : t.fasterPct < 0 ? `${-t.fasterPct}% slower` : 'same') }),
    el('td', {}, t.link ? el('a', { class: 'pg-link', href: t.link, text: 'Practise' }) : ''),
  )));
}

function renderWeak(stats) {
  const ul = $('pg-weak');
  if (!stats.weakSpots.length) {
    ul.replaceChildren(el('li', {}, el('span', { class: 'm', text: stats.topics.some((t) => t.answers >= 8) ? 'No weak spots right now. Keep the streak going.' : 'Answer at least 8 questions in a topic to see how it is going.' })));
    return;
  }
  ul.replaceChildren(...stats.weakSpots.map((w) => el('li', {},
    el('div', {}, el('div', { class: 'n', text: w.name }), el('div', { class: 'm', text: w.reason === 'accuracy' ? `${pct(w.accuracy)} accuracy lately` : `Slower lately, ${sec(w.avgSec)} per correct answer` })),
    w.link ? el('a', { class: 'pg-link', href: w.link, text: 'Practise now →' }) : '')));
}

function renderDaily(stats, standing) {
  const d = stats.daily;
  const rows = [
    ['Days played', nf.format(d.played)],
    ['Best score', d.played ? `${d.best}/10` : '–'],
    ['Average score', d.avg === null ? '–' : `${d.avg}/10`],
    ['Daily streak', `${d.streak.current} (best ${d.streak.best})`],
  ];
  if (standing && standing.played && standing.players > 1) {
    const top = Math.max(1, Math.round(((standing.better + 1) / standing.players) * 100));
    rows.push(["Today's rank", `${nf.format(standing.better + 1)} of ${nf.format(standing.players)} (top ${top}%)`]);
  }
  $('pg-daily').replaceChildren(...rows.flatMap(([k, v]) => [el('div', { class: 'k', text: k }), el('div', { class: 'v', text: v })]));
  const color = (c) => (c >= 8 ? '#4ade80' : c >= 5 ? '#facc15' : '#f87171');
  $('pg-daily-strip').replaceChildren(...d.recent.slice().reverse().map((r) =>
    el('span', { style: `background:${color(r.correct)}`, title: `${r.date}: ${r.correct}/${r.questions}${r.sec ? ` in ${r.sec}s` : ''}`, text: String(r.correct) })));
}

function renderCalendar(stats) {
  const max = Math.max(1, ...stats.activity.map((a) => a.answers));
  const first = new Date(stats.activity[0].day + 'T00:00:00Z');
  const pad = (first.getUTCDay() + 6) % 7; // start columns on Monday
  const cells = [];
  for (let i = 0; i < pad; i++) cells.push(el('span', { style: 'visibility:hidden' }));
  stats.activity.forEach((a) => {
    const l = a.answers === 0 ? 0 : Math.min(4, Math.ceil((a.answers / max) * 4));
    cells.push(el('span', { 'data-l': String(l), title: `${a.day}: ${a.answers} answers` }));
  });
  const cal = $('pg-cal');
  cal.setAttribute('aria-label', `${stats.activity.filter((a) => a.answers).length} practice days in the last 12 weeks`);
  cal.replaceChildren(...cells);
}

function renderMistakes(stats) {
  $('pg-mistakes-card').hidden = !stats.mistakes.length;
  $('pg-mistakes').replaceChildren(...stats.mistakes.map((m) => el('li', {},
    el('div', { class: 'q', text: m.question }),
    el('div', { class: 'm' }, `${m.name} · You: `, el('span', { class: 'bad', text: m.given === null ? 'no answer' : m.given }), ' · Answer: ', el('span', { class: 'good', text: m.expected ?? '–' })))));
}

function renderSets(stats) {
  $('pg-sets-card').hidden = !stats.sets.length;
  $('pg-sets').replaceChildren(...stats.sets.map((s) => el('li', {},
    el('div', { class: 'q', text: `${s.name}: ${s.correct}/${s.questions} correct` }),
    el('div', { class: 'm', text: `${s.minutes} minutes · ${istDay(s.last)}` }))));
}

function renderAll(stats, standing) {
  $('pg-empty').hidden = !stats.empty;
  $('pg-body').hidden = stats.empty;
  if (stats.empty) return;

  setStat('pg-streak', String(stats.streak.current), null);
  $('pg-streak-best').textContent = `best ${stats.streak.best} day${stats.streak.best === 1 ? '' : 's'}`;
  setStat('pg-week-n', nf.format(stats.thisWeek.answers), delta(stats.thisWeek.answers, stats.lastWeek.answers ?? null));
  setStat('pg-week-acc', pct(stats.thisWeek.accuracy), delta(stats.thisWeek.accuracy, stats.lastWeek.accuracy, { unit: '%' }));
  setStat('pg-week-sec', sec(stats.thisWeek.avgSec), delta(stats.thisWeek.avgSec, stats.lastWeek.avgSec, { unit: 's', invert: true }));

  const imp = stats.improvement;
  const box = $('pg-improve');
  if (imp && (imp.fasterPct || imp.accuracyTo !== imp.accuracyFrom)) {
    const parts = [];
    if (imp.fasterPct > 0) parts.push(el('strong', { text: `${imp.fasterPct}% faster` }), ` per correct answer (${sec(imp.secFrom)} → ${sec(imp.secTo)})`);
    else if (imp.fasterPct < 0) parts.push(`${-imp.fasterPct}% slower per correct answer (${sec(imp.secFrom)} → ${sec(imp.secTo)})`);
    if (imp.accuracyFrom !== null && imp.accuracyTo !== null) {
      if (parts.length) parts.push(', and accuracy ');
      else parts.push('Accuracy ');
      parts.push(el('strong', { text: `${pct(imp.accuracyFrom)} → ${pct(imp.accuracyTo)}` }));
    }
    box.replaceChildren('Since your first practice days: ', ...parts, '.');
    box.hidden = false;
  } else box.hidden = true;

  renderChart(stats.weekly);
  renderWeak(stats);
  renderReadiness(stats, settings().targetExam);
  renderTopics(stats);
  renderDaily(stats, standing);
  renderCalendar(stats);
  renderSets(stats);
  renderMistakes(stats);
}

async function refresh() {
  try {
    const data = await loadData();
    const exam = isExam(settings().targetExam) ? settings().targetExam : null;
    const stats = computeStats({ ...data, exam });
    let standing = null;
    if (user && stats.daily.recent[0] && stats.daily.recent[0].date === istDay(Date.now())) {
      standing = await cloud.dailyStanding(stats.daily.recent[0].date).catch(() => null);
    }
    renderAll(stats, standing);
  } catch (e) {
    msg('pg-data-msg', 'Could not load your progress just now. Please refresh the page.', true);
  }
}

/* ── Account UI ── */
function renderAccount() {
  const box = $('pg-account');
  $('pg-signout').hidden = !user;
  if (user) {
    const label = user.email || 'Signed in';
    box.replaceChildren(el('div', { class: 'pg-avatar', 'aria-hidden': 'true', text: label[0].toUpperCase() }), el('span', { text: label }));
    $('pg-where').textContent = 'Every answer is saved to your account and synced across your devices.';
    $('pg-data-text').textContent = 'Download a copy of everything saved in your account, or delete your account and all of its data.';
    $('pg-delete').textContent = 'Delete my account';
    $('pg-signin').hidden = true;
  } else {
    box.replaceChildren();
    $('pg-where').textContent = cloudEnabled() ? 'Saved on this device only. Sign in to keep it everywhere.' : 'Every answer you give is saved on this device.';
    $('pg-data-text').textContent = 'Download a copy of everything Tvara has saved on this device, or delete it.';
    $('pg-delete').textContent = 'Delete my progress';
    $('pg-signin').hidden = !cloudEnabled();
  }
}

async function maybeAskConsent() {
  const owner = await cloud.syncOwner();
  if (owner === user.id) return true;
  const n = await store.countUnsynced();
  if (!n) { await cloud.setSyncOwner(user.id); return true; }
  const local = await store.allAttempts();
  const answers = local.filter((a) => !a.synced).length;
  $('pg-consent-text').textContent = `This device has ${nf.format(answers)} answer${answers === 1 ? '' : 's'} saved from before you signed in. Add them to ${user.email || 'your account'}, or start your account fresh and remove them from this device.`;
  $('pg-consent').hidden = false;
  return false;
}

async function afterSignIn() {
  renderAccount();
  try { await cloud.ensureProfile(user); } catch (_) {}
  if (await maybeAskConsent()) {
    try { await cloud.sync(); } catch (_) { msg('pg-data-msg', 'Some answers are still waiting to upload. They will go up automatically.'); }
  }
  await refresh();
}

function initSignIn() {
  if (AUTH_METHODS.google) $('pg-google').hidden = false;
  if (AUTH_METHODS.emailCode) $('pg-email-form').hidden = false;
  $('pg-google').addEventListener('click', async () => {
    track('sign_in_start', { method: 'google' });
    $('pg-google').disabled = true;
    try { await cloud.signInWithGoogle('/progress/'); }
    catch (e) { $('pg-google').disabled = false; msg('pg-signin-msg', 'Google sign-in did not start. Please try again.', true); }
  });
  $('pg-email-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    emailForCode = $('pg-email').value.trim();
    if (!emailForCode) return;
    track('sign_in_start', { method: 'email' });
    $('pg-email-send').disabled = true;
    try {
      await cloud.sendEmailCode(emailForCode);
      $('pg-code-form').hidden = false;
      $('pg-code').focus();
      msg('pg-signin-msg', `We emailed a code to ${emailForCode}. It can take a minute to arrive.`);
    } catch (err) {
      msg('pg-signin-msg', /rate|limit/i.test(err.message || '') ? 'Too many codes asked for. Please wait a few minutes and try again.' : 'Could not send the code. Check the address and try again.', true);
    } finally { $('pg-email-send').disabled = false; }
  });
  $('pg-code-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      user = await cloud.verifyEmailCode(emailForCode, $('pg-code').value);
      track('sign_in_done', { method: 'email' });
      msg('pg-signin-msg', '');
      await afterSignIn();
    } catch (_) { msg('pg-signin-msg', 'That code did not work. Check it, or ask for a new one.', true); }
  });
  $('pg-consent-yes').addEventListener('click', async () => {
    await cloud.setSyncOwner(user.id);
    $('pg-consent').hidden = true;
    track('progress_migrate', { choice: 'add' });
    try { await cloud.sync(); } catch (_) {}
    await refresh();
  });
  $('pg-consent-no').addEventListener('click', async () => {
    await store.clearAll();
    await store.setMeta('legacyDailyImported', true);
    try { localStorage.removeItem('tvara_attempts'); } catch (_) {}
    await cloud.setSyncOwner(user.id);
    $('pg-consent').hidden = true;
    track('progress_migrate', { choice: 'fresh' });
    await refresh();
  });
  $('pg-signout').addEventListener('click', async () => {
    await cloud.signOut();
    user = null;
    renderAccount();
    await refresh();
  });
}

/* ── Exam picker ── */
function initExam() {
  const sel = $('pg-exam');
  sel.replaceChildren(el('option', { value: '', text: 'Choose exam' }), ...Object.entries(EXAMS).map(([id, e]) => el('option', { value: id, text: e.name })));
  sel.value = isExam(settings().targetExam) ? settings().targetExam : '';
  sel.addEventListener('change', async () => {
    const v = isExam(sel.value) ? sel.value : null;
    saveSetting('targetExam', v);
    track('target_exam_set', { exam: v || 'none' });
    if (user) cloud.saveProfile(user, { target_exam: v }).catch(() => {});
    await refresh();
  });
}

/* ── Export and delete ── */
function download(name, obj) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function initData() {
  $('pg-export').addEventListener('click', async () => {
    try {
      const local = { sessions: await store.allSessions(), attempts: await store.allAttempts() };
      const data = user ? { ...(await cloud.exportAll(user)), notYetUploaded: { sessions: local.sessions.filter((s) => !s.synced), attempts: local.attempts.filter((a) => !a.synced) } }
        : { v: 2, exportedAt: new Date().toISOString(), device: local };
      download(`tvara-progress-${istDay(Date.now())}.json`, data);
      msg('pg-data-msg', 'Your download has started.');
    } catch (_) { msg('pg-data-msg', 'Could not prepare the download. Please try again.', true); }
  });
  $('pg-delete').addEventListener('click', async () => {
    if (user) {
      if (!window.confirm('Delete your Tvara account and every answer saved in it? This cannot be undone.')) return;
      try {
        await cloud.deleteAccount();
        user = null;
        track('account_deleted');
        renderAccount();
        msg('pg-data-msg', 'Your account and all of its data have been deleted.');
      } catch (_) { msg('pg-data-msg', 'Could not delete the account just now. Please try again or email hello@tvaralabs.in.', true); return; }
    } else {
      if (!window.confirm('Delete all practice history saved on this device? This cannot be undone.')) return;
      await store.clearAll();
      await store.setMeta('legacyDailyImported', true);
      try { localStorage.removeItem('tvara_attempts'); } catch (_) {}
      msg('pg-data-msg', 'Your practice history on this device has been deleted.');
    }
    await refresh();
  });
}

/* ── Start ── */
document.addEventListener('DOMContentLoaded', async () => {
  initExam();
  initData();
  try { await importLegacyDaily(); await importDrillList(); await closeStaleSessions(); } catch (_) {}
  document.addEventListener('tvara:progress', () => { clearTimeout(window.__pgT); window.__pgT = setTimeout(refresh, 800); });
  if (cloudEnabled()) {
    cloud = await import('./progress/cloud.js');
    initSignIn();
    renderAccount();
    // Coming back from Google, or already signed in on this browser
    if (cloud.hasStoredSession() || /[?&]code=/.test(location.search)) {
      try {
        user = await cloud.currentUser();
        if (/[?&]code=/.test(location.search)) history.replaceState(null, '', location.pathname);
        if (user) {
          if (/[?&]code=/.test(location.search) || document.referrer.includes('accounts.google')) track('sign_in_done', { method: 'google' });
          await afterSignIn();
        }
      } catch (_) {
        msg('pg-signin-msg', 'Sign-in did not finish. Please try again.', true);
      }
    }
  } else {
    renderAccount();
  }
  if (!user) await refresh();
});
