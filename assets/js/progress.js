/* ══════════════════════════════════════════
   Tvara — Progress page
   Built only from this device's own practice:
   drill attempts ('tvara_attempts') + Daily history.
   ══════════════════════════════════════════ */

import {
  GAMES, loadAttempts, loadDaily, activeDays, streak, summary, byGame, dailySeries,
  istDate, istOf, icon, esc, fmtSec, fmtPct, attemptIndex,
} from './stats.js';
import { revealNew } from './common.js';

const GUIDE = {
  'pattern-pulse': ['number-series', 'Number series'], 'speed-math': ['multiplication-tricks', 'Mental multiplication tricks'],
  'percent-panic': ['percentages', 'Percentages'], 'prime-sprint': ['prime-numbers-divisibility', 'Prime numbers and divisibility'],
  'odd-one-out': ['odd-one-out', 'Odd one out'], 'cipher-sprint': ['coding-decoding', 'Coding-decoding'],
  'seat-logic': ['seating-arrangement', 'Seating arrangement'], 'number-bridge': ['simplification', 'Simplification'],
  'symbol-algebra': ['simplification', 'Simplification'],
};
const $ = (id) => document.getElementById(id);
let range = 30;

function relDay(iso) {
  const d = istOf(iso);
  if (d === istDate()) return 'Today';
  if (d === istDate(-1)) return 'Yesterday';
  const n = Math.round((Date.parse(istDate() + 'T00:00:00Z') - Date.parse(d + 'T00:00:00Z')) / 86400000);
  return n < 7 ? `${n} days ago` : new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/* ── Line chart of daily Speed Index ── */
function lineChart(series) {
  const W = 640, H = 200, L = 34, R = 10, T = 14, B = 26;
  const pts = series.map((p, i) => [i, p.index]).filter((p) => p[1] != null);
  if (pts.length < 2) return `<p class="pg-chart-empty">Play on two or more days to see your trend line.</p>`;
  const vals = pts.map((p) => p[1]);
  const lo = Math.max(0, Math.floor((Math.min(...vals) - 40) / 50) * 50);
  const hi = Math.min(1000, Math.ceil((Math.max(...vals) + 40) / 50) * 50);
  const x = (i) => L + (i / (series.length - 1)) * (W - L - R);
  const y = (v) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const ticks = [lo, Math.round((lo + hi) / 2), hi];
  const grid = ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" class="g"/><text x="${L - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join('');
  const line = pts.map((p, k) => `${k ? 'L' : 'M'}${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join(' ');
  const area = `${line} L${x(pts[pts.length - 1][0]).toFixed(1)} ${H - B} L${x(pts[0][0]).toFixed(1)} ${H - B} Z`;
  // least-squares trend
  const n = pts.length, sx = pts.reduce((a, p) => a + p[0], 0), sy = vals.reduce((a, v) => a + v, 0);
  const sxy = pts.reduce((a, p) => a + p[0] * p[1], 0), sxx = pts.reduce((a, p) => a + p[0] * p[0], 0);
  const m = (n * sxy - sx * sy) / (n * sxx - sx * sx || 1), c = (sy - m * sx) / n;
  const i0 = pts[0][0], i1 = pts[n - 1][0];
  const trend = `<line class="trend" x1="${x(i0)}" y1="${y(m * i0 + c)}" x2="${x(i1)}" y2="${y(m * i1 + c)}"/>`;
  const dots = pts.map((p, k) => `<circle cx="${x(p[0]).toFixed(1)}" cy="${y(p[1]).toFixed(1)}" r="${k === n - 1 ? 5 : 3}" class="${k === n - 1 ? 'last' : ''}"><title>${series[p[0]].date}: ${p[1]}</title></circle>`).join('');
  const lab = (i) => new Date(series[i].date + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const xl = `<text x="${L}" y="${H - 6}">${lab(0)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${lab(series.length - 1)}</text>`;
  return `<svg class="pg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Speed Index by day, from ${vals[0]} to ${vals[n - 1]}">${grid}<path class="area" d="${area}"/>${trend}<path class="line" d="${line}"/>${dots}${xl}</svg>`;
}

/* ── 12-week activity heatmap ── */
function heatmap(attempts, daily) {
  const counts = {};
  attempts.forEach((r) => { const d = istOf(r.endedAt); counts[d] = (counts[d] || 0) + 1; });
  Object.keys(daily.history || {}).forEach((d) => { counts[d] = (counts[d] || 0) + 1; });
  const todayDow = new Date(istDate() + 'T00:00:00Z').getUTCDay();
  const totalDays = 7 * 11 + todayDow + 1;
  let cells = '';
  for (let i = totalDays - 1; i >= 0; i--) {
    const d = istDate(-i);
    const c = counts[d] || 0;
    const lv = c === 0 ? 0 : c === 1 ? 1 : c <= 3 ? 2 : 3;
    cells += `<i class="l${lv}" title="${d}: ${c} ${c === 1 ? 'session' : 'sessions'}"></i>`;
  }
  const active = Object.keys(counts).filter((d) => d >= istDate(-(totalDays - 1))).length;
  return `<div class="pg-heat" aria-label="${active} active days in the last 12 weeks">${cells}</div>
    <div class="pg-heat-key"><span>${active} active days in 12 weeks</span><span class="k">Less <i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i> More</span></div>`;
}

function topicRows(games) {
  const timed = Object.values(games).filter((g) => GAMES[g.game] && GAMES[g.game].timed && g.answered);
  timed.forEach((g) => {
    const meta = GAMES[g.game];
    g.pace = g.avgMs ? Math.min(1, meta.target / g.avgMs) : 0;
    g.score = 0.55 * (g.accuracy || 0) + 0.45 * g.pace;
    g.trend = null;
    if (g.first && g.recent && g.first.index != null && g.recent.index != null) g.trend = g.recent.index - g.first.index;
  });
  return timed.sort((a, b) => a.score - b.score);
}

function trendBadge(t) {
  if (t == null) return '<span class="pg-trend">New</span>';
  if (t >= 25) return `<span class="pg-trend up">${icon('chart', 14)} +${t}</span>`;
  if (t <= -25) return `<span class="pg-trend down">${t}</span>`;
  return '<span class="pg-trend">Steady</span>';
}

function render() {
  const attempts = loadAttempts();
  const daily = loadDaily();
  const days = activeDays(attempts, daily);
  const body = $('pg-body');
  const hasDaily = Object.keys(daily.history || {}).length > 0;

  if (!attempts.length && !hasDaily) {
    body.innerHTML = `
      <div class="empty tv-reveal">
        <span class="tv-ico" style="margin:0 auto 12px">${icon('chart', 24)}</span>
        <h2>Your progress starts with one game</h2>
        <p>Play the Daily or any drill. You\u2019ll then see your Speed Index, accuracy and time per question for each topic, and how they change week by week.</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <a class="tv-btn sun" href="/daily/">${icon('sun')} Play today\u2019s Daily</a>
          <a class="tv-btn line" href="/drills/">Browse drills</a>
        </div>
      </div>`;
    revealNew(body);
    return;
  }

  const st = streak(days);
  const s = summary(attempts, range === 0 ? 0 : range);
  const games = byGame(attempts);
  const rows = topicRows(games);
  const series = dailySeries(attempts, range === 0 ? Math.min(90, Math.max(14, days.size ? 90 : 30)) : Math.max(range, 7));
  const delta = s.prev && s.prev.index != null && s.index != null ? s.index - s.prev.index : null;
  const rangeLbl = range === 0 ? 'all time' : `last ${range} days`;

  const kpi = (label, val, note) => `<div class="kpi"><span>${label}</span><b>${val}</b>${note ? `<span class="kpi-note">${note}</span>` : ''}</div>`;

  // insights
  const ins = [];
  if (rows.length) {
    const weak = rows[0];
    const g = GUIDE[weak.game];
    ins.push({ ic: 'target', tone: 'coral', t: `Work on ${GAMES[weak.game].topic.toLowerCase()}`, d: `${fmtPct(weak.accuracy)} right at ${fmtSec(weak.avgMs)} a question, against Tvara\u2019s target of ${fmtSec(GAMES[weak.game].target)}.`, a: g ? `<a href="/practice/${g[0]}/">Read the ${esc(g[1].toLowerCase())} guide</a> · <a href="${GAMES[weak.game].href}?play=1">Drill it</a>` : `<a href="${GAMES[weak.game].href}?play=1">Drill it</a>` });
    const strong = rows[rows.length - 1];
    if (rows.length > 1) ins.push({ ic: 'trophy', tone: 'sun', t: `Strongest: ${GAMES[strong.game].topic.toLowerCase()}`, d: `${fmtPct(strong.accuracy)} right at ${fmtSec(strong.avgMs)} a question.` });
    const up = rows.filter((r) => r.trend != null).sort((a, b) => b.trend - a.trend)[0];
    if (up && up.trend > 0) ins.push({ ic: 'chart', tone: 'mint', t: `Biggest jump: ${GAMES[up.game].topic.toLowerCase()}`, d: `Your Speed Index there rose by ${up.trend} from your first runs to your latest.` });
  }
  const fast = s.avgMs != null && s.accuracy != null;
  if (fast && s.accuracy < 0.7 && rows.some((r) => r.pace >= 0.95)) ins.push({ ic: 'clock', tone: 'lilac', t: 'Slow down a little', d: 'You often beat the target time but miss questions. A second more per question may lift your score.' });

  const others = Object.values(games).filter((g) => !(GAMES[g.game] && GAMES[g.game].timed));
  const recent = attempts.slice(-8).reverse();
  const dHist = [];
  for (let i = 13; i >= 0; i--) { const d = istDate(-i); dHist.push({ d, e: (daily.history || {})[d] }); }

  body.innerHTML = `
    <div class="pg-range chips" role="group" aria-label="Time range">
      ${[[7, '7 days'], [30, '30 days'], [0, 'All time']].map(([v, l]) => `<button class="chip" type="button" data-r="${v}" aria-pressed="${v === range}">${l}</button>`).join('')}
    </div>

    <section class="bento" aria-label="Summary">
      <div class="tile pg-si tv-reveal">
        <div class="tile-lbl">${icon('bolt')} Speed Index, ${rangeLbl}</div>
        <div class="pg-si-row"><span class="tile-num">${s.index ?? '—'}</span>${delta != null ? `<span class="tile-delta${delta < 0 ? ' down' : ''}">${delta > 0 ? '+' : ''}${delta} vs the ${range ? `${range} days before` : 'start'}</span>` : ''}</div>
        <p class="pg-si-note">Out of 1000. It mixes how many you get right (60%) with how close you are to Tvara\u2019s target time for each drill (40%).</p>
        ${lineChart(series)}
      </div>
      <div class="kpis pg-kpis tv-reveal">
        ${kpi('Accuracy', fmtPct(s.accuracy), s.prev && s.prev.accuracy != null && s.accuracy != null ? `${Math.round((s.accuracy - s.prev.accuracy) * 100) >= 0 ? '+' : ''}${Math.round((s.accuracy - s.prev.accuracy) * 100)} pts` : '')}
        ${kpi('Per question', fmtSec(s.avgMs), s.prev && s.prev.avgMs && s.avgMs ? `${s.avgMs <= s.prev.avgMs ? 'faster' : 'slower'} by ${fmtSec(Math.abs(s.avgMs - s.prev.avgMs))}` : '')}
        ${kpi('Answers', s.answered.toLocaleString('en-IN'), `${s.runs} ${s.runs === 1 ? 'run' : 'runs'}`)}
        ${kpi('Streak', `${st.days} ${st.days === 1 ? 'day' : 'days'}`, st.today ? 'played today' : st.days ? 'play today to keep it' : 'play today to start one')}
      </div>
    </section>

    ${ins.length ? `<section class="sec" aria-labelledby="pg-ins"><div class="sec-h"><h2 id="pg-ins">What to do next</h2></div>
      <div class="pg-ins">${ins.map((x) => `<div class="tile tv-reveal"><span class="tv-ico ${x.tone}">${icon(x.ic, 24)}</span><h3>${esc(x.t)}</h3><p>${esc(x.d)}</p>${x.a ? `<p class="pg-ins-a">${x.a}</p>` : ''}</div>`).join('')}</div></section>` : ''}

    ${rows.length ? `<section class="sec" aria-labelledby="pg-top"><div class="sec-h"><div><h2 id="pg-top">By topic</h2><p>Weakest first. Target time is Tvara\u2019s own benchmark for each drill.</p></div></div>
      <div class="pg-table tv-reveal" role="table" aria-label="Accuracy and time by topic">
        <div class="pg-tr pg-th" role="row"><span role="columnheader">Topic</span><span role="columnheader">Right</span><span role="columnheader">Per question</span><span role="columnheader">Trend</span></div>
        ${rows.map((g) => { const m = GAMES[g.game]; return `<a class="pg-tr" role="row" href="${m.href}?play=1">
          <span role="cell" class="pg-topic"><span class="tv-ico ${m.tone}">${icon(m.icon, 20)}</span><span><b>${esc(m.topic)}</b><small>${esc(m.name)} · ${g.runs} ${g.runs === 1 ? 'run' : 'runs'}</small></span></span>
          <span role="cell"><b>${fmtPct(g.accuracy)}</b><i class="pg-bar"><i style="width:${Math.round((g.accuracy || 0) * 100)}%"></i></i></span>
          <span role="cell"><b>${fmtSec(g.avgMs)}</b><small>target ${fmtSec(m.target)}</small></span>
          <span role="cell">${trendBadge(g.trend)}</span></a>`; }).join('')}
      </div></section>` : ''}

    <div class="ad-slot" data-ad="progress-1" data-size="banner" aria-hidden="true"></div>

    <section class="sec bento" aria-label="Habits">
      <div class="tile tv-reveal"><div class="tile-lbl">${icon('calendar')} Last 12 weeks</div>${heatmap(attempts, daily)}</div>
      <div class="tile tv-reveal"><div class="tile-lbl">${icon('sun')} Daily Tvara, last 14 days</div>
        <div class="pg-dbars">${dHist.map(({ d, e }) => `<span title="${d}: ${e ? e.score + '/10' : 'not played'}"><i style="height:${e ? Math.max(8, e.score * 10) : 4}%" class="${e ? '' : 'none'}"></i></span>`).join('')}</div>
        <div class="tile-note">Best ${daily.best ? daily.best + '/10' : '—'} · ${Object.keys(daily.history || {}).length} played · <a href="/daily/">Play today\u2019s</a></div>
      </div>
    </section>

    ${others.length ? `<section class="sec" aria-labelledby="pg-oth"><div class="sec-h"><h2 id="pg-oth">Other games</h2></div>
      <div class="drills compact">${others.map((g) => { const m = GAMES[g.game] || { name: g.game, icon: 'bolt', tone: 'sky', href: '/drills/' }; return `<a class="drill tv-reveal" href="${m.href}"><div class="drill-top"><span class="tv-ico ${m.tone}">${icon(m.icon, 24)}</span></div><div class="drill-name">${esc(m.name)}</div><div class="drill-foot"><span>${g.runs} ${g.runs === 1 ? 'play' : 'plays'}</span>${g.bestLabel ? `<span class="drill-best">${icon('trophy', 14)}Best ${esc(g.bestLabel)}</span>` : ''}</div></a>`; }).join('')}</div></section>` : ''}

    ${recent.length ? `<section class="sec" aria-labelledby="pg-rec"><div class="sec-h"><h2 id="pg-rec">Recent runs</h2></div>
      <div class="pg-list tv-reveal">${recent.map((r) => { const m = GAMES[r.game] || { name: r.game, icon: 'bolt', tone: 'sky' }; const si = attemptIndex(r); return `<div class="pg-li"><span class="tv-ico ${m.tone}">${icon(m.icon, 20)}</span><span class="pg-li-main"><b>${esc(m.name)}</b><small>${relDay(r.endedAt)} · ${r.correct}/${r.answered} right${r.avgMs ? ' · ' + fmtSec(r.avgMs) + ' each' : ''}</small></span>${si != null ? `<span class="pg-li-si">${si}</span>` : ''}</div>`; }).join('')}</div></section>` : ''}

    <p class="pg-foot">Your practice is saved in this browser only. You can export or clear it on your <a href="/profile/">profile</a>.</p>
  `;
  body.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', () => { range = +b.dataset.r; render(); }));
  revealNew(body);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render);
else render();
