#!/usr/bin/env python3
"""Game pages: swap emoji start icons for SVG tiles, tidy start buttons, load play.css."""
import os, re, glob, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONS = dict(re.findall(r"^\s+'?([a-z]+)'?: '(<[^']+)',", open(os.path.join(ROOT, 'assets/js/stats.js')).read(), re.M))
MAP = {'pattern-pulse': ('hash', 'sky'), 'speed-math': ('plus', 'mint'), 'percent-panic': ('percent', 'coral'), 'prime-sprint': ('prime', 'lilac'),
       'logic-lock': ('logic', 'lilac'), 'memory-grid': ('grid', 'mint'), 'reflex-rush': ('target', 'coral'), 'word-scramble': ('type', 'pink')}
EMOJI = re.compile('[\u2190-\u21ff\u2300-\u23ff\u2460-\u27bf\u2b00-\u2bff\U0001F000-\U0001FAFF\uFE0F]+\\s*')
for path in glob.glob(os.path.join(ROOT, 'games/*/index.html')):
    slug = path.split(os.sep)[-2]
    s = open(path, encoding='utf-8').read(); o = s
    if slug in MAP:
        ic, tone = MAP[slug]
        svg = f'<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICONS[ic]}</svg>'
        s = re.sub(r'<span class="([a-z]+-game-icon)[^"]*">[^<]*</span>', lambda m: f'<span class="{m.group(1)} tv-ico {tone}">{svg}</span>', s, count=1)
    s = re.sub(r'(<button class="[^"]*cta-btn[^"]*"[^>]*>)([^<]*)(</button>)', lambda m: m.group(1) + EMOJI.sub('', m.group(2)).strip() + m.group(3), s)
    rel = '../../assets/css/play.css'
    if 'play.css' not in s:
        last = [m.end() for m in re.finditer(r'<link rel="stylesheet"[^>]*>', s)][-1]
        s = s[:last] + f'\n  <link rel="stylesheet" href="{rel}"/>' + s[last:]
    if s != o:
        open(path, 'w', encoding='utf-8').write(s); print('polished', slug)
