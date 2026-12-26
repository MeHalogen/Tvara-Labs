"""Writes the page shell for a Tvara game: head (SEO, Analytics, icons, CSS),
nav and card, with the game's own body markup in the middle.
Usage: imported by per-game build snippets, or run with a JSON spec."""
import json, sys, html

HEAD = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <meta name="theme-color" content="#0a0d1a"/>
  <title>{title} | Tvara</title>
  <meta name="description" content="{desc}"/>
  <link rel="canonical" href="https://tvaralabs.in/games/{slug}/"/>
  <meta property="og:type" content="website"/>
  <meta property="og:site_name" content="Tvara"/>
  <meta property="og:title" content="{title}"/>
  <meta property="og:description" content="{desc}"/>
  <meta property="og:url" content="https://tvaralabs.in/games/{slug}/"/>
  <meta property="og:image" content="https://tvaralabs.in/assets/android-chrome-512x512.png"/>
  <meta name="twitter:card" content="summary"/>
  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-ZN4RX93M39"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){{dataLayer.push(arguments);}}
    gtag('js', new Date());
    gtag('config', 'G-ZN4RX93M39');
  </script>
  <!-- Favicons & PWA -->
  <link rel="icon" type="image/x-icon" href="../../assets/favicon.ico"/>
  <link rel="icon" type="image/png" sizes="16x16" href="../../assets/favicon-16x16.png"/>
  <link rel="icon" type="image/png" sizes="32x32" href="../../assets/favicon-32x32.png"/>
  <link rel="apple-touch-icon" sizes="180x180" href="../../assets/apple-touch-icon.png"/>
  <link rel="manifest" href="../../assets/site.webmanifest"/>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet"/>
  <link rel="stylesheet" href="../../assets/css/base.css"/>
  <link rel="stylesheet" href="../../assets/css/nav.css"/>
  <link rel="stylesheet" href="../../assets/games/game-shell.css"/>
  <link rel="stylesheet" href="../../assets/css/drill-kit.css"/>
  <link rel="stylesheet" href="../../assets/css/puzzle.css"/>
  <link rel="stylesheet" href="../../assets/games/{slug}.css"/>
  <script>try{{var s=JSON.parse(localStorage.getItem("tvara_settings")||"{{}}");if(s.theme)document.documentElement.dataset.theme=s.theme;}}catch(_){{}}</script>
  <script type="application/ld+json">{ld}</script>
  <!-- Google AdSense -->
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4547289987706622" crossorigin="anonymous"></script>
</head>
<body>
<div id="app">
  <nav class="tf-nav">
    <div class="tf-nav-inner">
      <a class="nav-brand" href="/">
        <div class="nav-logo">
          <img src="../../assets/logo-256.webp" width="256" height="171" alt="Tvara logo" class="nav-logo-img"/>
        </div>
        <span class="nav-name">Tvara</span>
      </a>
      <div class="nav-breadcrumb">
        <span class="nav-breadcrumb-sep">/</span>
        <span class="nav-breadcrumb-page">{name}</span>
      </div>
    </div>
  </nav>

  <div class="card-wrap pz-wrap">
    <div class="card pz-card">
{body}
    </div>
  </div>
</div>

<div class="toast" id="toast"></div>
<script type="module" src="../../assets/js/common.js"></script>
<script type="module" src="../../assets/games/{slug}.js"></script>
</body>
</html>
"""

def write(slug, name, title, desc, body, root='.'):
    ld = json.dumps({
        "@context": "https://schema.org", "@type": "Game", "name": name,
        "url": f"https://tvaralabs.in/games/{slug}/", "description": desc,
        "isAccessibleForFree": True, "inLanguage": "en",
        "publisher": {"@type": "Organization", "name": "Tvara", "url": "https://tvaralabs.in/"},
    })
    out = HEAD.format(slug=slug, name=html.escape(name), title=html.escape(title), desc=html.escape(desc, quote=True), body=body, ld=ld)
    import os
    os.makedirs(f"{root}/games/{slug}", exist_ok=True)
    open(f"{root}/games/{slug}/index.html", "w").write(out)

if __name__ == "__main__":
    spec = json.load(open(sys.argv[1]))
    write(**spec)
