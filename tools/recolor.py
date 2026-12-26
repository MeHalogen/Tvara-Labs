#!/usr/bin/env python3
"""One-off: move Tvara's old dark-theme stylesheets onto the new design tokens.

Rewrites hard-coded colours declaration by declaration, using the property
(text, background, border, shadow) to pick the right token. Run once, then
review each page by eye. Usage: python3 tools/recolor.py file.css [...]
"""
import re
import sys

def hx(c):
    c = c.lower().lstrip('#')
    if len(c) == 3:
        c = ''.join(ch * 2 for ch in c)
    return '#' + c[:6]

# Saturated brand / feedback colours -> (background token, text token)
SAT = {
    '#6366f1': ('var(--pri)', 'var(--pri-t)'), '#4f46e5': ('var(--pri)', 'var(--pri-t)'),
    '#8b5cf6': ('var(--pri)', 'var(--pri-t)'), '#7c3aed': ('var(--pri)', 'var(--pri-t)'),
    '#a78bfa': ('var(--pri)', 'var(--pri-t)'), '#818cf8': ('var(--pri)', 'var(--pri-t)'),
    '#3b82f6': ('var(--pri)', 'var(--pri-t)'), '#2563eb': ('var(--pri)', 'var(--pri-t)'),
    '#60a5fa': ('var(--pri)', 'var(--pri-t)'), '#0ea5e9': ('var(--pri)', 'var(--pri-t)'),
    '#38bdf8': ('var(--pri)', 'var(--pri-t)'), '#06b6d4': ('var(--pri)', 'var(--pri-t)'),
    '#22c55e': ('var(--go-bg)', 'var(--go)'), '#16a34a': ('var(--go-bg)', 'var(--go)'),
    '#10b981': ('var(--go-bg)', 'var(--go)'), '#15803d': ('var(--go-bg)', 'var(--go)'),
    '#4ade80': ('var(--go-bg)', 'var(--go)'), '#34d399': ('var(--go-bg)', 'var(--go)'),
    '#ef4444': ('var(--miss-bg)', 'var(--miss)'), '#dc2626': ('var(--miss-bg)', 'var(--miss)'),
    '#b91c1c': ('var(--miss-bg)', 'var(--miss)'), '#f87171': ('var(--miss-bg)', 'var(--miss)'),
    '#f43f5e': ('var(--miss-bg)', 'var(--miss)'), '#fb7185': ('var(--miss-bg)', 'var(--miss)'),
    '#f59e0b': ('var(--volt)', 'var(--volt-t)'), '#d97706': ('var(--volt)', 'var(--volt-t)'),
    '#fbbf24': ('var(--volt)', 'var(--volt-t)'), '#eab308': ('var(--volt)', 'var(--volt-t)'),
    '#f97316': ('var(--flare)', 'var(--c-peach-t)'), '#fb923c': ('var(--flare)', 'var(--c-peach-t)'),
    '#ec4899': ('var(--c-pink-t)', 'var(--c-pink-t)'), '#f472b6': ('var(--c-pink-t)', 'var(--c-pink-t)'),
}
# Pale tints that were text on dark -> text tokens
PALE_TEXT = {
    '#86efac': 'var(--go)', '#bbf7d0': 'var(--go)', '#6ee7b7': 'var(--go)', '#a7f3d0': 'var(--go)', '#dcfce7': 'var(--go)',
    '#fca5a5': 'var(--miss)', '#fecaca': 'var(--miss)', '#fda4af': 'var(--miss)', '#fee2e2': 'var(--miss)',
    '#fcd34d': 'var(--volt-t)', '#fde68a': 'var(--volt-t)', '#fef3c7': 'var(--volt-t)', '#fde047': 'var(--volt-t)',
    '#a5b4fc': 'var(--pri-t)', '#c4b5fd': 'var(--pri-t)', '#c7d2fe': 'var(--pri-t)', '#ddd6fe': 'var(--pri-t)',
    '#93c5fd': 'var(--pri-t)', '#bfdbfe': 'var(--pri-t)', '#7dd3fc': 'var(--pri-t)', '#e0e7ff': 'var(--pri-t)',
    '#fdba74': 'var(--c-peach-t)', '#f9a8d4': 'var(--c-pink-t)', '#67e8f9': 'var(--pri-t)',
}
PALE_BG = {
    '#86efac': 'var(--go-soft)', '#bbf7d0': 'var(--go-soft)', '#fca5a5': 'var(--miss-soft)', '#fecaca': 'var(--miss-soft)',
    '#fcd34d': 'var(--volt-soft)', '#fde68a': 'var(--volt-soft)', '#a5b4fc': 'var(--pri-soft)', '#c4b5fd': 'var(--pri-soft)',
}
# Neutral greys of the dark theme
NEUTRAL_TEXT = {
    '#ffffff': 'var(--ink)', '#f8fafc': 'var(--ink)', '#f1f5f9': 'var(--ink)', '#e2e8f0': 'var(--ink)',
    '#e5e7eb': 'var(--ink)', '#f3f4f6': 'var(--ink)',
    '#cbd5e1': 'var(--ink2)', '#d1d5db': 'var(--ink2)', '#94a3b8': 'var(--ink2)', '#9ca3af': 'var(--ink2)',
    '#64748b': 'var(--ink3)', '#6b7280': 'var(--ink3)', '#475569': 'var(--ink3)', '#334155': 'var(--ink3)',
    '#1e293b': 'var(--ink)', '#0f172a': 'var(--ink)', '#000000': 'var(--ink)',
}
NEUTRAL_BG = {
    '#0a0d1a': 'var(--bg)', '#070d09': 'var(--bg)', '#0a0a0a': 'var(--bg)', '#060c1a': 'var(--bg)',
    '#0f172a': 'var(--s1)', '#111827': 'var(--s1)', '#1e1b4b': 'var(--s1)', '#1e293b': 'var(--s1)',
    '#334155': 'var(--s3)', '#475569': 'var(--s3)', '#ffffff': 'var(--s1)', '#f8fafc': 'var(--s1)', '#f1f5f9': 'var(--s2)',
    '#e2e8f0': 'var(--s2)', '#64748b': 'var(--line-2)', '#94a3b8': 'var(--line-2)', '#000000': 'var(--ink)',
}
NEUTRAL_LINE = {
    '#1e293b': 'var(--line)', '#334155': 'var(--line-2)', '#475569': 'var(--line-2)', '#0f172a': 'var(--line)',
    '#64748b': 'var(--line-2)', '#94a3b8': 'var(--line-2)', '#e2e8f0': 'var(--line)', '#ffffff': 'var(--line)',
}
TINT_RGB = {
    (34, 197, 94): 'var(--go-bg)', (22, 163, 74): 'var(--go-bg)', (16, 185, 129): 'var(--go-bg)', (74, 222, 128): 'var(--go-bg)',
    (239, 68, 68): 'var(--miss-bg)', (220, 38, 38): 'var(--miss-bg)', (248, 113, 113): 'var(--miss-bg)', (244, 63, 94): 'var(--miss-bg)',
    (245, 158, 11): 'var(--volt)', (251, 191, 36): 'var(--volt)', (234, 179, 8): 'var(--volt)', (252, 211, 77): 'var(--volt)',
    (99, 102, 241): 'var(--pri)', (167, 139, 250): 'var(--pri)', (139, 92, 246): 'var(--pri)', (96, 165, 250): 'var(--pri)',
    (59, 130, 246): 'var(--pri)', (14, 165, 233): 'var(--pri)', (129, 140, 248): 'var(--pri)', (124, 58, 237): 'var(--pri)',
    (56, 189, 248): 'var(--pri)', (6, 182, 212): 'var(--pri)',
    (249, 115, 22): 'var(--flare)', (236, 72, 153): 'var(--c-pink-t)',
}

BRANDISH = re.compile(r'linear-gradient|radial-gradient|var\(--(pri|go-bg|miss-bg|volt|flare|indigo|purple|blue|green|red|amber)\)|#(6366f1|8b5cf6|a78bfa|22c55e|16a34a|10b981|ef4444|dc2626|f59e0b|0ea5e9|3b82f6|4f46e5|7c3aed)', re.I)


def mix(tok, alpha):
    pct = max(1, min(100, round(float(alpha) * 100)))
    return f'color-mix(in srgb, {tok} {pct}%, transparent)'


def kind(prop):
    p = prop.strip().lower()
    if p in ('color', '-webkit-text-fill-color', 'caret-color', 'fill', 'stroke', 'text-decoration-color', 'accent-color'):
        return 'text'
    if p.startswith('border') or p.startswith('outline') or p in ('column-rule',):
        return 'line'
    if 'shadow' in p:
        return 'shadow'
    if p.startswith('background') or p in ('--bg',):
        return 'bg'
    if p.startswith('--'):
        return 'var'
    return 'other'


def conv_color(tok, k, white_text_ok):
    tl = tok.lower().replace(' ', '')
    m = re.match(r'rgba?\((\d+),(\d+),(\d+)(?:,([\d.]+))?\)', tl)
    if m:
        r, g, b = int(m.group(1)), int(m.group(2)), int(m.group(3))
        a = float(m.group(4)) if m.group(4) is not None else 1.0
        if (r, g, b) == (255, 255, 255):
            if k == 'text':
                return 'var(--on-pri)' if white_text_ok else ('var(--ink)' if a > .7 else 'var(--ink2)' if a > .45 else 'var(--ink3)')
            if k == 'line':
                return 'var(--line-2)' if a >= .15 else 'var(--line)'
            if k == 'shadow':
                return 'rgb(255 255 255 / 0)'
            if k in ('bg', 'other', 'var'):
                return 'var(--s1)' if a <= .065 else 'var(--s2)' if a <= .14 else 'var(--s3)'
        if (r, g, b) in ((0, 0, 0), (10, 13, 26), (15, 23, 42), (2, 6, 23), (7, 10, 20), (5, 8, 18)):
            if k == 'shadow':
                return f'rgb(15 23 42 / {round(min(a, .5) * .35, 3)})'
            if k == 'bg':
                return f'rgb(15 23 42 / {round(a * .55, 3)})' if a < 1 else 'var(--bg)'
            if k == 'text':
                return 'var(--ink)'
            return f'rgb(15 23 42 / {round(a * .4, 3)})'
        if (r, g, b) in TINT_RGB:
            base = TINT_RGB[(r, g, b)]
            if k == 'shadow':
                return mix(base, a * .6)
            if k == 'text':
                return base if a > .8 else mix(base, a)
            return mix(base, a) if a < 1 else base
        return tok
    if tl.startswith('#'):
        h = hx(tl)
        if h == '#ffffff' and k == 'text' and white_text_ok:
            return 'var(--on-pri)'
        if h in SAT:
            bg, tx = SAT[h]
            return tx if k == 'text' else bg
        if k == 'text':
            return PALE_TEXT.get(h) or NEUTRAL_TEXT.get(h) or tok
        if k == 'line':
            return NEUTRAL_LINE.get(h) or PALE_TEXT.get(h) or tok
        if k in ('bg', 'other', 'var'):
            return PALE_BG.get(h) or NEUTRAL_BG.get(h) or tok
        if k == 'shadow':
            return tok
    return tok


COLOR_RE = re.compile(r'#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)')


def conv_block(body):
    decls = body.split(';')
    has_brand_bg = any(kind(d.split(':', 1)[0]) == 'bg' and BRANDISH.search(d.split(':', 1)[1] if ':' in d else '') for d in decls if ':' in d)
    out = []
    for d in decls:
        if ':' not in d:
            out.append(d)
            continue
        prop, val = d.split(':', 1)
        k = kind(prop)
        val2 = COLOR_RE.sub(lambda m: conv_color(m.group(0), k, has_brand_bg), val)
        out.append(prop + ':' + val2)
    return ';'.join(out)


def convert(css):
    # handle innermost { ... } blocks with no nested braces
    return re.sub(r'\{([^{}]*)\}', lambda m: '{' + conv_block(m.group(1)) + '}', css)


if __name__ == '__main__':
    for p in sys.argv[1:]:
        s = open(p, encoding='utf-8').read()
        t = convert(s)
        if t != s:
            open(p, 'w', encoding='utf-8').write(t)
            print('recolored', p)
