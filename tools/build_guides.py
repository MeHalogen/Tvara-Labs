# Builds /practice/ and /exams/ pages from tools/guides_data.py. Run from the repo root: python3 tools/build_guides.py .
import sys, os, json, html, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from guides_data import GUIDES, EXAMS
root = sys.argv[1]; os.chdir(root)
SITE = "https://tvaralabs.in"
G = {g["slug"]: g for g in GUIDES}

def strip(s): return re.sub(r"<[^>]+>", "", s)
def esc(s): return html.escape(s, quote=True)

def head(title, desc, path, depth, extra_ld):
    up = "../" * depth
    ld = "".join(f'  <script type="application/ld+json">{json.dumps(x, ensure_ascii=False)}</script>\n' for x in extra_ld)
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <meta name="theme-color" content="#0a0d1a"/>
  <title>{esc(title)} | Tvara</title>
  <meta name="description" content="{esc(desc)}"/>
  <link rel="canonical" href="{SITE}{path}"/>
  <meta property="og:type" content="article"/>
  <meta property="og:site_name" content="Tvara"/>
  <meta property="og:title" content="{esc(title)}"/>
  <meta property="og:description" content="{esc(desc)}"/>
  <meta property="og:url" content="{SITE}{path}"/>
  <meta property="og:image" content="{SITE}/assets/android-chrome-512x512.png"/>
  <meta name="twitter:card" content="summary"/>
{ld}  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-ZN4RX93M39"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){{dataLayer.push(arguments);}}
    gtag('js', new Date());
    gtag('config', 'G-ZN4RX93M39');
  </script>
  <link rel="icon" type="image/x-icon" href="{up}assets/favicon.ico"/>
  <link rel="icon" type="image/png" sizes="32x32" href="{up}assets/favicon-32x32.png"/>
  <link rel="apple-touch-icon" sizes="180x180" href="{up}assets/apple-touch-icon.png"/>
  <link rel="manifest" href="{up}assets/site.webmanifest"/>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet"/>
  <link rel="stylesheet" href="{up}assets/css/base.css"/>
  <link rel="stylesheet" href="{up}assets/css/nav.css"/>
  <link rel="stylesheet" href="{up}assets/css/legal.css"/>
  <link rel="stylesheet" href="{up}assets/css/guide.css"/>
  <script>try{{var s=JSON.parse(localStorage.getItem("tvara_settings")||"{{}}");if(s.theme)document.documentElement.dataset.theme=s.theme;}}catch(_){{}}</script>
  <!-- Google AdSense -->
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4547289987706622" crossorigin="anonymous"></script>
</head>
<body>
  <nav class="tf-nav">
    <div class="tf-nav-inner">
      <a class="nav-brand" href="/">
        <div class="nav-logo">
          <img src="{up}assets/logo-256.webp" width="256" height="171" alt="Tvara logo" class="nav-logo-img"/>
        </div>
        <span class="nav-name">Tvara</span>
      </a>
      <div class="nav-breadcrumb">
        <span class="nav-breadcrumb-sep">/</span>
        <a class="nav-breadcrumb-page" href="/practice/">Guides</a>
      </div>
    </div>
  </nav>
'''

def foot(depth, practice=False):
    up = "../" * depth
    s = f'<script type="module" src="{up}assets/js/common.js"></script>\n'
    if practice: s += f'<script type="module" src="{up}assets/js/practice.js"></script>\n'
    return s + "</body>\n</html>\n"

def crumbs(items):
    return {"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[
        {"@type":"ListItem","position":i+1,"name":n,"item":SITE+p} for i,(n,p) in enumerate(items)]}

def daily_cta():
    return '''    <a class="tg-daily" href="/daily/">
      <strong>⚡ Daily Tvara</strong>
      <span>One shared 90-second challenge every day. Keep your streak going.</span>
    </a>
'''

def table_html(g):
    if "table" not in g: return ""
    head, rows = g["table"]
    th = "".join(f"<th>{esc(h)}</th>" for h in head.split("|"))
    tr = "".join("<tr>" + "".join(f"<td>{esc(c)}</td>" for c in r) + "</tr>" for r in rows)
    return f'    <table class="tg-table"><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table>\n'

# ── topic guides ──
for g in GUIDES:
    path = f"/practice/{g['slug']}/"
    os.makedirs(f"practice/{g['slug']}", exist_ok=True)
    faq_ld = {"@context":"https://schema.org","@type":"FAQPage","mainEntity":[
        {"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":a}} for q,a in g["faq"]]}
    art_ld = {"@context":"https://schema.org","@type":"Article","headline":g["title"],"description":g["desc"],
              "author":{"@type":"Organization","name":"Tvara Labs"},"publisher":{"@type":"Organization","name":"Tvara Labs"},
              "datePublished":"2026-12-24","dateModified":"2026-12-24","mainEntityOfPage":SITE+path}
    out = head(g["title"], g["desc"], path, 2, [art_ld, faq_ld, crumbs([("Tvara","/"),("Guides","/practice/"),(g["h1"],path)])])
    out += f'''
  <main class="tf-doc tg">
    <p class="tg-kicker">Aptitude guide</p>
    <h1>{esc(g["h1"])}</h1>
    <p class="tf-doc-sub">Shortcuts, worked examples and a free timed practice set.</p>
''' + "".join(f"    <p>{p}</p>\n" for p in g["intro"]) + table_html(g) + '''
    <h2>Key rules and shortcuts</h2>
    <ul class="tg-ideas">
''' + "".join(f"      <li>{i}</li>\n" for i in g["ideas"]) + '''    </ul>

    <h2>Worked examples</h2>
    <ol class="tg-examples">
''' + "".join(f'      <li><p class="tg-q">{esc(q)}</p><p class="tg-a">{a}</p></li>\n' for q,a in g["examples"]) + f'''    </ol>

    <div class="ad-slot" data-ad="guide-1" data-size="banner" aria-hidden="true"></div>
    <h2 id="practice">Practise now</h2>
    <p>Five fresh questions every time. Tap an answer to see the quick method.</p>
    <div class="tp-practice" id="tp-{g["slug"]}" data-gen="{g["gen"]}" data-count="5"></div>
    <p class="tg-more">Want it under time pressure? Play <a href="/games/{g["drill"][0]}/">{esc(g["drill"][1])}</a>.</p>

    <h2>Common mistakes</h2>
    <ul>
''' + "".join(f"      <li>{esc(m)}</li>\n" for m in g["mistakes"]) + '''    </ul>

    <h2>Frequently asked questions</h2>
''' + "".join(f'    <details class="tg-faq"><summary>{esc(q)}</summary><p>{esc(a)}</p></details>\n' for q,a in g["faq"]) + daily_cta() + '''
    <div class="ad-slot" data-ad="guide-2" data-size="banner" aria-hidden="true"></div>
    <h2>More guides</h2>
    <ul class="tg-links">
''' + "".join(f'      <li><a href="/practice/{o["slug"]}/">{esc(o["h1"])}</a></li>\n' for o in GUIDES if o["slug"] != g["slug"]) + '''    </ul>
  </main>
''' + foot(2, practice=True)
    open(f"practice/{g['slug']}/index.html","w").write(out)

# ── exam pages ──
for e in EXAMS:
    path = f"/exams/{e['slug']}/"
    os.makedirs(f"exams/{e['slug']}", exist_ok=True)
    out = head(e["title"], e["desc"], path, 2, [crumbs([("Tvara","/"),("Exams","/practice/#exams"),(e["name"],path)])])
    out += f'''
  <main class="tf-doc tg">
    <p class="tg-kicker">Exam practice</p>
    <h1>Free {esc(e["name"])} aptitude practice</h1>
    <p class="tf-doc-sub">Timed drills for the quantitative and reasoning topics that matter most.</p>

    <h2>The pattern in brief</h2>
    <ul>
''' + "".join(f"      <li>{esc(p)}</li>\n" for p in e["pattern"]) + f'''    </ul>
    <p class="tg-note">Always confirm the current pattern in the official notification before you plan your preparation.</p>

    <h2>Why speed matters</h2>
    <p>{esc(e["why"])}</p>

    <h2>Topics to practise</h2>
    <ul class="tg-cards">
''' + "".join(f'      <li><a href="/practice/{s}/"><strong>{esc(G[s]["h1"])}</strong><span>{esc(strip(G[s]["ideas"][0]))}</span></a></li>\n' for s in e["guides"]) + '''    </ul>

    <div class="ad-slot" data-ad="exam-1" data-size="banner" aria-hidden="true"></div>
    <h2>A 10-minute daily routine</h2>
    <ol>
      <li>Play <a href="/daily/">Daily Tvara</a>: 10 mixed questions in 90 seconds.</li>
      <li>Open the guide for any topic you got wrong and read the worked examples.</li>
      <li>Do two practice sets on that topic, then one timed game.</li>
      <li>Come back tomorrow. Short daily sessions build speed faster than long weekly ones.</li>
    </ol>
''' + daily_cta() + '''
    <div class="ad-slot" data-ad="exam-2" data-size="banner" aria-hidden="true"></div>
    <h2>Other exams</h2>
    <ul class="tg-links">
''' + "".join(f'      <li><a href="/exams/{o["slug"]}/">{esc(o["name"])}</a></li>\n' for o in EXAMS if o["slug"] != e["slug"]) + '''    </ul>
  </main>
''' + foot(2)
    open(f"exams/{e['slug']}/index.html","w").write(out)

# ── hub ──
path="/practice/"
out = head("Free Aptitude Guides and Practice Sets", "Free aptitude guides with shortcuts, worked examples and timed practice sets for percentages, ratios, averages, number series, speed and distance and more. For SSC, bank, CAT, railway and placement exams.", path, 1, [crumbs([("Tvara","/"),("Guides",path)])])
out += '''
  <main class="tf-doc tg">
    <p class="tg-kicker">Free guides</p>
    <h1>Aptitude guides and practice sets</h1>
    <p class="tf-doc-sub">Each guide has the key shortcuts, five worked examples and a fresh practice set every time you open it.</p>
''' + daily_cta() + '''
    <h2>Topics</h2>
    <ul class="tg-cards">
''' + "".join(f'      <li><a href="/practice/{g["slug"]}/"><strong>{esc(g["h1"])}</strong><span>{esc(g["desc"].split(":")[0] if ":" in g["desc"] else g["desc"])}</span></a></li>\n' for g in GUIDES) + '''    </ul>

    <div class="ad-slot" data-ad="guides-hub-1" data-size="banner" aria-hidden="true"></div>
    <h2 id="exams">By exam</h2>
    <ul class="tg-cards">
''' + "".join(f'      <li><a href="/exams/{e["slug"]}/"><strong>{esc(e["name"][0].upper()+e["name"][1:])}</strong><span>{esc(e["pattern"][0])}</span></a></li>\n' for e in EXAMS) + '''    </ul>
  </main>
''' + foot(1)
open("practice/index.html","w").write(out)
print("built", len(GUIDES), "guides,", len(EXAMS), "exam pages, 1 hub")
