#!/usr/bin/env python3
"""Write /drills/ and /progress/ pages. Then run tools/shell.py for the nav and tab bar."""
import os, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

P = {
    'bolt': '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', 'arrow': '<path d="M5 12h14M13 6l6 6-6 6"/>',
    'trophy': '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    'hash': '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>', 'plus': '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/>',
    'percent': '<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    'prime': '<path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3"/>',
    'search': '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', 'type': '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
    'lock': '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    'logic': '<circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/><path d="M6 15V3M18 9a9 9 0 0 1-9 9"/>',
    'grid': '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    'target': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    'seat': '<path d="M6 3v9h12V3"/><path d="M4 12h16v3H4zM6 15v6M18 15v6"/>',
    'shapes': '<circle cx="7" cy="7" r="4"/><rect x="13" y="13" width="8" height="8" rx="1.5"/><path d="m17 3 4 7h-8z"/>',
    'bridge': '<path d="M2 18h20M4 18v-5M20 18v-5M2 13c4-6 16-6 20 0M12 9v9M8 10.5V18M16 10.5V18"/>',
    'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    'list': '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    'chart': '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
}


def I(n, s=22):
    return (f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{P[n]}</svg>')


DRILLS = [
    # slug, name, desc, icon, tone, track, exams, daily
    ('pattern-pulse', 'Pattern Pulse', 'Spot the rule in a number series before the 10-second clock runs out.', 'hash', 'sky', 'reasoning', 'CAT · SSC · Placements', False),
    ('speed-math', 'Speed Math', 'Add, subtract, multiply and divide in your head. Chain right answers for a bigger multiplier.', 'plus', 'mint', 'quant', 'SSC · Bank · RRB', False),
    ('percent-panic', 'Percent Panic', 'Percentages, discounts and profit and loss, the most asked quant topic.', 'percent', 'coral', 'quant', 'All exams', False),
    ('prime-sprint', 'Prime Sprint', 'Prime or not? Decide fast for 45 seconds using divisibility rules.', 'prime', 'lilac', 'quant', 'SSC · Bank', False),
    ('odd-one-out', 'Odd One Out', 'Find the number, word or letter group that doesn\u2019t belong.', 'search', 'peach', 'reasoning', 'SSC · Bank · RRB', False),
    ('logic-lock', 'Logic Lock', 'Crack a hidden code in 8 tries using the clues from each guess.', 'logic', 'lilac', 'reasoning', 'CAT LRDI · Placements', False),
    ('word-scramble', 'Word Scramble', 'Unscramble words against the clock to build verbal speed.', 'type', 'pink', 'verbal', 'Bank · Placements', False),
    ('memory-grid', 'Memory Grid', 'Remember which cells light up as the grid grows each round.', 'grid', 'mint', 'speed', 'Working memory', False),
    ('reflex-rush', 'Reflex Rush', 'Tap each target before it disappears. Pure reaction speed.', 'target', 'coral', 'speed', 'Reaction time', False),
    ('seat-logic', 'Seat Logic', 'Place everyone in the right seat from a set of clues. New every day.', 'seat', 'sky', 'reasoning', 'Bank · SSC · CAT', True),
    ('symbol-algebra', 'Symbol Algebra', 'Work out what each picture is worth from three equations. New every day.', 'shapes', 'peach', 'quant', 'All exams', True),
    ('cipher-sprint', 'Cipher Sprint', 'Crack the letter code, then decode today\u2019s secret word.', 'lock', 'sun', 'reasoning', 'Bank · SSC', True),
    ('number-bridge', 'Number Bridge', 'Use four numbers and + − × ÷ to hit the target. New every day.', 'bridge', 'mint', 'quant', 'Mental maths', True),
]

HEAD = '''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <meta name="theme-color" content="#F5F7FC"/>
  <title>{title}</title>
  <meta name="description" content="{desc}"/>
  <link rel="canonical" href="https://tvaralabs.in/{path}"/>
  <meta property="og:type" content="website"/>
  <meta property="og:site_name" content="Tvara"/>
  <meta property="og:title" content="{ogtitle}"/>
  <meta property="og:description" content="{desc}"/>
  <meta property="og:url" content="https://tvaralabs.in/{path}"/>
  <meta property="og:image" content="https://tvaralabs.in/assets/android-chrome-512x512.png"/>
  <meta name="twitter:card" content="summary"/>
  {ld}
  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-ZN4RX93M39"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){{dataLayer.push(arguments);}}
    gtag('js', new Date());
    gtag('config', 'G-ZN4RX93M39');
  </script>
  <link rel="icon" type="image/x-icon" href="../assets/favicon.ico"/>
  <link rel="icon" type="image/png" sizes="32x32" href="../assets/favicon-32x32.png"/>
  <link rel="apple-touch-icon" sizes="180x180" href="../assets/apple-touch-icon.png"/>
  <link rel="manifest" href="../assets/site.webmanifest"/>
  <link href="https://fonts.googleapis.com/css2?family=Inter&display=swap" rel="stylesheet"/>
  <link rel="stylesheet" href="../assets/css/base.css"/>
  <link rel="stylesheet" href="../assets/css/nav.css"/>
  <link rel="stylesheet" href="../assets/css/hub.css"/>
  {extra_css}
  <!-- Google AdSense -->
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4547289987706622" crossorigin="anonymous"></script>
</head>
<body>
'''


def crumbs(name, path):
    return '<script type="application/ld+json">' + json.dumps({
        "@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Tvara", "item": "https://tvaralabs.in/"},
            {"@type": "ListItem", "position": 2, "name": name, "item": f"https://tvaralabs.in/{path}"}]}) + '</script>'


def drill_card(d):
    slug, name, desc, ic, tone, track, exams, daily = d
    tag = '<span class="drill-tag">Daily</span>' if daily else ''
    href = f'/games/{slug}/' + ('' if daily else '?play=1')
    return f'''      <a class="drill tv-reveal" href="{href}" data-game="{slug}" data-track="{track}">
        <div class="drill-top"><span class="tv-ico {tone}">{I(ic, 24)}</span>{tag}</div>
        <div class="drill-name">{name}</div>
        <div class="drill-desc">{desc}</div>
        <div class="drill-foot"><span>{exams}</span><span class="drill-best" id="best-{slug}" hidden>{I('trophy', 14)}<span></span></span></div>
      </a>'''


def drills_page():
    head = HEAD.format(
        title='Free Aptitude Drills and Daily Puzzles | Tvara',
        desc='13 free timed aptitude drills and daily puzzles: number series, mental maths, percentages, primes, seating arrangement, coding-decoding and more. No login.',
        path='drills/', ogtitle='Free Aptitude Drills and Daily Puzzles', ld=crumbs('Drills', 'drills/'), extra_css='')
    chips = [('all', 'All'), ('quant', 'Quant'), ('reasoning', 'Reasoning'), ('verbal', 'Verbal'), ('speed', 'Speed and memory'), ('daily', 'Daily puzzles')]
    chip_html = '\n'.join(f'      <button class="chip" type="button" data-f="{k}" aria-pressed="{"true" if k == "all" else "false"}">{v}</button>' for k, v in chips)
    cards = '\n'.join(drill_card(d) for d in DRILLS)
    body = f'''
<main class="hub">
  <header class="hub-head">
    <h1 class="hub-title">Drills and daily puzzles</h1>
    <p class="hub-sub">Short timed games for the topics aptitude exams ask most. After every answer you see the method, and every run is saved to your progress.</p>
  </header>

  <a class="tile daily-tile tv-reveal" href="/daily/" style="min-height:0;flex-direction:row;align-items:center;flex-wrap:wrap;gap:12px 16px;margin-bottom:22px">
    <span class="tv-ico sun" style="background:rgb(255 255 255 / .45);color:var(--on-volt)">{I('sun', 24)}</span>
    <span style="flex:1;min-width:200px"><strong style="font-family:var(--h);font-size:20px;display:block;line-height:1.2">Daily Tvara</strong><span style="font-size:15px">10 questions, 90 seconds, the same for everyone today.</span></span>
    <span class="tv-btn pri sm">Play {I('arrow', 18)}</span>
  </a>

  <div class="chips" role="group" aria-label="Filter drills">
{chip_html}
  </div>
  <div class="drills" id="drill-list">
{cards}
  </div>
  <p class="empty" id="drill-none" hidden>No drills in this group yet.</p>

  <div class="ad-slot" data-ad="drills-1" data-size="banner" aria-hidden="true"></div>

  <section class="sec bento" aria-label="More practice">
    <a class="tile tone-sky tv-reveal" href="/practice/">
      <span class="tile-lbl">{I('list')} Topic guides</span>
      <h2>Learn the shortcut first</h2>
      <p>20 guides with worked examples and a fresh practice set every time.</p>
      <span class="tv-btn soft sm">Open the guides {I('arrow', 18)}</span>
    </a>
    <a class="tile tone-lilac tv-reveal" href="/progress/">
      <span class="tile-lbl">{I('chart')} Progress</span>
      <h2>See which topics need work</h2>
      <p>Accuracy and time per question for every drill you play, saved on this device.</p>
      <span class="tv-btn soft sm">See your progress {I('arrow', 18)}</span>
    </a>
  </section>
</main>

<div class="toast" id="toast"></div>
<script type="module" src="../assets/js/common.js"></script>
<script type="module" src="../assets/js/drills.js"></script>
</body>
</html>
'''
    os.makedirs(os.path.join(ROOT, 'drills'), exist_ok=True)
    open(os.path.join(ROOT, 'drills', 'index.html'), 'w').write(head + body)


def progress_page():
    head = HEAD.format(
        title='Your Progress: Accuracy and Speed by Topic | Tvara',
        desc='See how your aptitude practice is going: Speed Index, accuracy and time per question for every topic, your streak and your recent runs. Saved on your device.',
        path='progress/', ogtitle='Your Tvara Progress', ld=crumbs('Progress', 'progress/'),
        extra_css='<link rel="stylesheet" href="../assets/css/progress.css"/>').replace('<link rel="canonical"', '<meta name="robots" content="noindex, follow"/>\n  <link rel="canonical"', 1)
    body = f'''
<main class="hub" id="pg">
  <header class="hub-head">
    <h1 class="hub-title">Your progress</h1>
    <p class="hub-sub" id="pg-sub">Every drill you play is saved on this device, so you can see yourself get faster and more accurate.</p>
  </header>
  <div id="pg-body" aria-live="polite"></div>
  <noscript><p class="empty">Turn on JavaScript to see your progress.</p></noscript>
</main>

<div class="toast" id="toast"></div>
<script type="module" src="../assets/js/common.js"></script>
<script type="module" src="../assets/js/progress.js"></script>
</body>
</html>
'''
    os.makedirs(os.path.join(ROOT, 'progress'), exist_ok=True)
    open(os.path.join(ROOT, 'progress', 'index.html'), 'w').write(head + body)


if __name__ == '__main__':
    drills_page()
    progress_page()
    print('wrote drills/ and progress/')
