/* ══════════════════════════════════════════
   Tvara — Topic practice set
   Usage: <div class="tp-practice" data-gen="percent" data-count="5"></div>
   ══════════════════════════════════════════ */
import { mulberry32, makeGen } from './qgen.js';

function track(name, params) {
  try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (_) {}
}

function mount(root) {
  const genKey = root.dataset.gen;
  const count = Number(root.dataset.count || 5);
  let questions = [], answered = 0, correct = 0;

  function newSet() {
    const { gens, extra } = makeGen(mulberry32((Math.random() * 2 ** 32) >>> 0));
    const make = gens[genKey] || extra[genKey];
    if (!make) { root.textContent = ''; return; }
    questions = Array.from({ length: count }, () => make());
    answered = 0; correct = 0;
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
      const longest = Math.max(...q.opts.map((o) => String(o).length));
      opts.className = 'tp-opts' + (longest > 14 ? ' tp-opts-1' : longest > 6 ? ' tp-opts-2' : '');
      const why = document.createElement('p');
      why.className = 'tp-why';
      why.hidden = true;
      q.opts.forEach((o, oi) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tp-opt';
        b.textContent = o;
        b.addEventListener('click', () => {
          const ok = o === q.ans;
          [...opts.children].forEach((c, ci) => {
            c.disabled = true;
            if (q.opts[ci] === q.ans) c.classList.add('tp-ok');
          });
          if (!ok) b.classList.add('tp-bad');
          why.textContent = (ok ? 'Correct. ' : `Answer: ${q.ans}. `) + q.why;
          why.hidden = false;
          answered++; if (ok) correct++;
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
    track('practice_complete', { topic: genKey, score: correct });
  }

  newSet();
}

document.querySelectorAll('.tp-practice').forEach(mount);
