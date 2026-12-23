/* ══════════════════════════════════════════
   Tvara — Topic practice set
   Usage: <div class="tp-practice" data-gen="percent" data-count="5"></div>
   ══════════════════════════════════════════ */
import { mulberry32, makeGen } from './qgen.js';
import { startSession } from './progress/track.js';

function track(name, params) {
  try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (_) {}
}

function mount(root) {
  const genKey = root.dataset.gen;
  const count = Number(root.dataset.count || 5);
  let questions = [], answered = 0, correct = 0;
  let tracker = null, lastAt = 0;
  const topicSlug = (location.pathname.match(/\/practice\/([a-z0-9-]+)\//) || [])[1] || genKey;

  function newSet() {
    const { gens } = makeGen(mulberry32((Math.random() * 2 ** 32) >>> 0));
    if (!gens[genKey]) { root.textContent = ''; return; }
    questions = Array.from({ length: count }, () => gens[genKey]());
    if (tracker) tracker.end({ score: correct });
    answered = 0; correct = 0;
    tracker = startSession({ source: 'practice', activity: topicSlug });
    lastAt = performance.now();
    render();
  }

  function render() {
    root.innerHTML = '';
    const list = document.createElement('ol');
    list.className = 'tp-qlist';
    questions.forEach((q, i) => {
      const li = document.createElement('li');
      li.className = 'tp-q';
      const text = document.createElement('div');
      text.className = 'tp-qtext';
      text.textContent = q.q;
      const opts = document.createElement('div');
      opts.className = 'tp-opts';
      const why = document.createElement('p');
      why.className = 'tp-why';
      why.hidden = true;
      q.opts.forEach((o) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tp-opt';
        b.textContent = o;
        b.addEventListener('click', () => {
          const ok = o === q.ans;
          [...opts.children].forEach((c) => {
            c.disabled = true;
            if (Number(c.textContent) === q.ans) c.classList.add('tp-ok');
          });
          if (!ok) b.classList.add('tp-bad');
          why.textContent = (ok ? 'Correct. ' : `Answer: ${q.ans}. `) + q.why;
          why.hidden = false;
          answered++; if (ok) correct++;
          const now = performance.now();
          if (tracker) tracker.answer({ topic: q.topic, question: q.q, given: o, expected: q.ans, correct: ok, timeMs: now - lastAt });
          lastAt = now;
          if (answered === questions.length) done();
        });
        opts.appendChild(b);
      });
      li.append(text, opts, why);
      list.appendChild(li);
    });
    const foot = document.createElement('div');
    foot.className = 'tp-foot';
    foot.id = root.id ? root.id + '-foot' : '';
    const again = document.createElement('button');
    again.type = 'button';
    again.className = 'tp-again';
    again.textContent = 'New set of questions';
    again.addEventListener('click', newSet);
    const score = document.createElement('span');
    score.className = 'tp-score';
    foot.append(score, again);
    root.append(list, foot);
  }

  function done() {
    const score = root.querySelector('.tp-score');
    score.textContent = `You got ${correct} of ${questions.length}.`;
    if (tracker) { tracker.end({ score: correct }); tracker = null; }
    track('practice_complete', { topic: genKey, score: correct });
  }

  newSet();
}

document.querySelectorAll('.tp-practice').forEach(mount);
