#!/usr/bin/env python3
"""Place reserved ad spaces on content and game pages (idempotent).
The boxes stay hidden until <html> has .ads-on (real AdSense) or .ads-preview (?ads=preview)."""
import os, re, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def slot(name, size='banner'):
    return f'<div class="ad-slot" data-ad="{name}" data-size="{size}" aria-hidden="true"></div>'
def put(s, before, name, size='banner'):
    if f'data-ad="{name}"' in s or before not in s:
        return s
    return s.replace(before, slot(name, size) + '\n    ' + before, 1)
RULES = [
    ('practice/*/index.html', [('<h2 id="practice">', 'guide-1'), ('<h2>More guides</h2>', 'guide-2')]),
    ('exams/*/index.html', [('<h2>A 10-minute daily routine</h2>', 'exam-1'), ('<h2>Other exams</h2>', 'exam-2')]),
    ('practice/index.html', [('<h2 id="exams">', 'guides-hub-1')]),
    ('games/*/index.html', [('<div class="toast" id="toast"></div>', 'game-1')]),
    ('daily/index.html', [('<div class="toast" id="toast"></div>', 'daily-1')]),
]
for pat, rules in RULES:
    for p in glob.glob(os.path.join(ROOT, pat)):
        s = open(p, encoding='utf-8').read(); o = s
        for before, name in rules:
            s = put(s, before, name)
        if s != o:
            open(p, 'w', encoding='utf-8').write(s)
# keep the generators in step so rebuilt guides keep their ad spaces
gp = os.path.join(ROOT, 'tools/build_guides.py')
g = open(gp, encoding='utf-8').read(); go = g
for before, name in [('<h2 id="practice">', 'guide-1'), ('<h2>More guides</h2>', 'guide-2'), ('<h2>A 10-minute daily routine</h2>', 'exam-1'), ('<h2>Other exams</h2>', 'exam-2'), ('<h2 id="exams">', 'guides-hub-1')]:
    g = put(g, before, name)
if g != go:
    open(gp, 'w', encoding='utf-8').write(g)
print('ads placed')
