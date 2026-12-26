#!/usr/bin/env python3
"""Write Tvara's shared shell into every HTML page.

Idempotent. For each page it:
  * replaces the <nav class="tf-nav"> block with the new top bar
  * adds the phone tab bar before </body>
  * swaps the old Inter font link for Baloo 2 + Plus Jakarta Sans
  * sets theme-color and the early theme/ads script
  * makes sure common.js is loaded
  * marks drill/puzzle/Daily pages with body class tf-game

Run from the repo root:  python3 tools/shell.py
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP_DIRS = {'.git', 'prototype', 'node_modules', 'tools', '.vscode', 'design-system'}

ICON = {
    'home': '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    'bolt': '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    'chart': '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    'book': '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    'user': '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    'flame': '<path fill="currentColor" stroke="none" d="M12 22c4.2 0 7-2.9 7-6.8 0-3.6-2.3-5.6-3.6-9.2-1.7 1.6-2 3.4-2 3.4S10.6 7.5 10.8 3C7.4 5 5 9.2 5 15.2 5 19.1 7.8 22 12 22z"/>',
}


def svg(name, size=24):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
            f'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICON[name]}</svg>')


FONT_LINK = ('<link rel="preconnect" href="https://fonts.googleapis.com"/>\n'
             '  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>\n'
             '  <link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800'
             '&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet"/>')

THEME_SCRIPT = ('<script>(function(){var d=document.documentElement;try{var s=JSON.parse(localStorage.getItem("tvara_settings")||"{}"),t=s.theme;'
                'if(t==="system")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";'
                'd.dataset.theme=t==="dark"?"dark":"light";if(s.reducedMotion)d.classList.add("tv-calm");'
                'if(/[?&]ads=preview/.test(location.search)||sessionStorage.getItem("tv_ads_preview"))'
                '{d.classList.add("ads-preview");sessionStorage.setItem("tv_ads_preview","1")}}catch(e){}})()</script>')

# (key, label, href, icon) — desktop links
LINKS = [
    ('home', 'Home', '/', 'home'),
    ('daily', 'Daily', '/daily/', 'sun'),
    ('drills', 'Drills', '/drills/', 'bolt'),
    ('guides', 'Guides', '/practice/', 'book'),
    ('progress', 'Progress', '/progress/', 'chart'),
]
# phone tab bar
TABS = [
    ('home', 'Home', '/', 'home'),
    ('drills', 'Drills', '/drills/', 'bolt'),
    ('progress', 'Progress', '/progress/', 'chart'),
    ('guides', 'Guides', '/practice/', 'book'),
    ('you', 'You', '/profile/', 'user'),
]


def section(rel):
    """rel like 'games/speed-math/index.html' -> (desktop key, tab key, crumb label, crumb href, is_game)"""
    p = rel.replace('\\', '/')
    if p == 'index.html':
        return 'home', 'home', None, None, False
    if p.startswith('daily/'):
        return 'daily', 'home', 'Daily Tvara', None, True
    if p.startswith('games/'):
        return 'drills', 'drills', 'Drills', '/drills/', True
    if p.startswith('drills/'):
        return 'drills', 'drills', 'Drills', None, False
    if p.startswith('progress/'):
        return 'progress', 'progress', 'Progress', None, False
    if p == 'practice/index.html':
        return 'guides', 'guides', 'Guides', None, False
    if p.startswith('practice/'):
        return 'guides', 'guides', 'Guides', '/practice/', False
    if p.startswith('exams/'):
        return 'guides', 'guides', 'Exams', '/practice/#exams', False
    if p.startswith('profile/'):
        return None, 'you', 'You', None, False
    if p.startswith('about/'):
        return None, None, 'About', None, False
    if p.startswith('legal/'):
        return None, None, 'Legal', None, False
    return None, None, None, None, False


def prefix_for(rel):
    depth = rel.count('/')
    return '../' * depth if depth else ''


def nav_html(rel):
    key, tab, crumb, crumb_href, _ = section(rel)
    pre = prefix_for(rel)
    links = []
    for k, label, href, ic in LINKS:
        cur = ' aria-current="page"' if k == key else ''
        links.append(f'<a class="nav-link" href="{href}"{cur}>{svg(ic, 18)}<span>{label}</span></a>')
    crumb_html = ''
    if crumb:
        if crumb_href:
            inner = f'<a class="nav-breadcrumb-page" href="{crumb_href}">{crumb}</a>'
        else:
            inner = f'<span class="nav-breadcrumb-page">{crumb}</span>'
        crumb_html = f'\n      <div class="nav-breadcrumb"><span class="nav-breadcrumb-sep">/</span>{inner}</div>'
    return f'''<!--shell-nav-->
  <nav class="tf-nav" aria-label="Main">
    <div class="tf-nav-inner">
      <a class="nav-brand" href="/" aria-label="Tvara home">
        <span class="nav-logo"><img src="{pre}assets/logo-mark.webp" width="240" height="145" alt="" class="nav-logo-img"/></span>
        <span class="nav-name">Tvara</span>
      </a>{crumb_html}
      <div class="nav-links">
        {(chr(10) + '        ').join(links)}
      </div>
      <div class="nav-right">
        <a class="nav-streak" id="tf-streak" href="/progress/" hidden>{svg('flame', 17)}<span id="tf-streak-n">0</span><span class="sr-only"> day streak</span></a>
        <a class="nav-avatar" id="tf-avatar" href="/profile/" aria-label="Your profile">TV</a>
      </div>
    </div>
  </nav>
<!--/shell-nav-->'''


def tabs_html(rel):
    _, tab, _, _, _ = section(rel)
    items = []
    for k, label, href, ic in TABS:
        cur = ' aria-current="page"' if k == tab else ''
        items.append(f'  <a class="tf-tab" href="{href}"{cur}>{svg(ic, 24)}<span>{label}</span></a>')
    return '<!--shell-tabs-->\n<nav class="tf-tabs" aria-label="Sections">\n' + '\n'.join(items) + '\n</nav>\n<!--/shell-tabs-->'


def find_nav_block(html):
    """Return (start, end) of the outer <nav class="tf-nav"...> ... </nav>, handling nested navs."""
    m = re.search(r'<nav class="tf-nav"[^>]*>', html)
    if not m:
        return None
    i = m.end()
    depth = 1
    tag = re.compile(r'<(/?)nav\b[^>]*>')
    while depth:
        t = tag.search(html, i)
        if not t:
            return None
        depth += -1 if t.group(1) else 1
        i = t.end()
    return m.start(), i


def process(path):
    rel = os.path.relpath(path, ROOT)
    with open(path, encoding='utf-8') as f:
        html = f.read()
    orig = html
    key, tab, crumb, crumb_href, is_game = section(rel)
    pre = prefix_for(rel)

    # nav
    if '<!--shell-nav-->' in html:
        html = re.sub(r'<!--shell-nav-->.*?<!--/shell-nav-->', lambda _: nav_html(rel), html, flags=re.S)
    else:
        blk = find_nav_block(html)
        if blk:
            s, e = blk
            html = html[:s] + nav_html(rel).lstrip() + html[e:]
        else:
            html = re.sub(r'(<body[^>]*>)', lambda m: m.group(1) + '\n' + nav_html(rel), html, count=1)

    # tabs
    if '<!--shell-tabs-->' in html:
        html = re.sub(r'<!--shell-tabs-->.*?<!--/shell-tabs-->', lambda _: tabs_html(rel), html, flags=re.S)
    else:
        html = html.replace('</body>', tabs_html(rel) + '\n</body>', 1)

    # fonts
    html = re.sub(r'(<link rel="preconnect" href="https://fonts\.(googleapis|gstatic)\.com"[^>]*/>\s*)+', '', html)
    html = re.sub(r'<link href="https://fonts\.googleapis\.com/css2\?[^"]*" rel="stylesheet"\s*/?>', FONT_LINK, html, count=1)
    if 'fonts.googleapis.com/css2' not in html:
        html = html.replace('</head>', '  ' + FONT_LINK + '\n</head>', 1)

    # theme colour
    html = re.sub(r'<meta name="theme-color" content="[^"]*"\s*/?>', '<meta name="theme-color" content="#F5F7FC"/>', html)

    # early theme script (replace the old one-liner or our own)
    html = re.sub(r'<script>try\{var s=JSON\.parse\(localStorage\.getItem\("tvara_settings"\)[^<]*</script>', THEME_SCRIPT, html)
    html = re.sub(r'<script>\(function\(\)\{var d=document\.documentElement;try\{var s=JSON\.parse\(localStorage\.getItem\("tvara_settings"\)[^<]*</script>', THEME_SCRIPT, html)
    if THEME_SCRIPT not in html:
        html = html.replace('</head>', '  ' + THEME_SCRIPT + '\n</head>', 1)

    # common.js
    if 'common.js' not in html:
        html = html.replace('<!--/shell-tabs-->', f'<!--/shell-tabs-->\n<script type="module" src="{pre}assets/js/common.js"></script>', 1)

    # body class for play pages
    def body_cls(m):
        tagtxt = m.group(0)
        if not is_game:
            return re.sub(r'\s*\btf-game\b', '', tagtxt).replace(' class=""', '')
        if 'tf-game' in tagtxt:
            return tagtxt
        if 'class="' in tagtxt:
            return tagtxt.replace('class="', 'class="tf-game ', 1)
        return tagtxt[:-1] + ' class="tf-game">'
    html = re.sub(r'<body[^>]*>', body_cls, html, count=1)

    if html != orig:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(html)
        return True
    return False


def main():
    changed = 0
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for fn in filenames:
            if fn.endswith('.html'):
                if process(os.path.join(dirpath, fn)):
                    changed += 1
    print(f'shell: updated {changed} pages')


if __name__ == '__main__':
    sys.exit(main())
