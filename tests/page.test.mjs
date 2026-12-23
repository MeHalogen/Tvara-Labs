// Renders /progress/ in jsdom (guest mode) with sample practice data and checks every section.
// Run: cd tests && npm install && npm i --no-save esbuild && node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

let esbuild;
try { esbuild = await import('esbuild'); } catch (_) { esbuild = null; }

const root = fileURLToPath(new URL('..', import.meta.url));

test('progress page renders guest progress', { skip: !esbuild && 'esbuild not installed' }, async () => {
  const bundle = await esbuild.build({ entryPoints: [root + 'assets/js/progress-page.js'], bundle: true, format: 'iife', write: false });
  const seed = await esbuild.build({
    stdin: { contents: `
      import * as track from './assets/js/progress/track.js';
      window.__seed = async () => {
        for (let d = 0; d < 6; d++) {
          const s = track.startSession({ source: 'practice', activity: 'percentages' });
          for (let i = 0; i < 10; i++) await s.answer({ topic: d % 2 ? 'Percentages' : 'Averages', question: 'Q' + i, given: '1', expected: i < 6 + d ? '1' : '2', correct: i < 6 + d, timeMs: 9000 - d * 800 });
          await s.end({ score: 6 + d });
        }
      };`, resolveDir: root },
    bundle: true, format: 'iife', write: false,
  });
  const html = readFileSync(root + 'progress/index.html', 'utf8').replace(/<script[^>]*src=[^>]*><\/script>/g, '');
  const dom = new JSDOM(html, { url: 'https://tvaralabs.in/progress/', runScripts: 'outside-only', pretendToBeVisual: true });
  const { window } = dom;
  const { indexedDB, IDBKeyRange } = await import('fake-indexeddb');
  window.indexedDB = indexedDB; window.IDBKeyRange = IDBKeyRange;
  window.crypto.randomUUID ??= () => crypto.randomUUID();
  window.eval(seed.outputFiles[0].text);
  await window.__seed();
  window.eval(bundle.outputFiles[0].text);
  window.document.dispatchEvent(new window.Event('DOMContentLoaded'));
  const $ = (id) => window.document.getElementById(id);
  for (let i = 0; i < 50 && $('pg-body').hidden; i++) await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 200));
  assert.equal($('pg-body').hidden, false, 'progress shown');
  assert.equal($('pg-empty').hidden, true);
  assert.equal($('pg-signin').hidden, true, 'no sign-in while accounts are off');
  assert.equal($('pg-week-n').textContent, '60');
  assert.match($('pg-week-acc').textContent, /%$/);
  assert.ok($('pg-chart').querySelector('svg path'), 'trend line drawn');
  assert.equal($('pg-topics').children.length, 2);
  assert.ok($('pg-weak').textContent.length > 0);
  assert.equal($('pg-mistakes-card').hidden, false);
  assert.equal($('pg-cal').children.length >= 84, true);
  // Choosing an exam shows readiness
  $('pg-exam').value = 'ssc-cgl';
  $('pg-exam').dispatchEvent(new window.Event('change'));
  await new Promise((r) => setTimeout(r, 300));
  assert.match($('pg-ready').textContent, /topics practised/);
  assert.equal(JSON.parse(window.localStorage.getItem('tvara_settings')).targetExam, 'ssc-cgl');
  window.close();
});
