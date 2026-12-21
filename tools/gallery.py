"""Write the page of every trailer on the 2600 site: ../2600/trailers.html, from trailers/gallery.json.

    python3 tools/gallery.py

The films stay on the games' own sites, so there is one copy of each. The pictures are small copies.
"""
import html, json, pathlib, shutil, subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE, W = ROOT.parent / "2600", ROOT / "build" / "web"
PICS = SITE / "img" / "trailers"
PICS.mkdir(parents=True, exist_ok=True)
groups, n = [], 0
for g in json.loads((ROOT / "trailers" / "gallery.json").read_text()):
    cards = []
    for name, title, line, page in g["films"]:
        n += 1
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", W / f"{name}.jpg", "-vf", "scale=640:-2", "-q:v", "4", "-update", "1", PICS / f"{name}.jpg"], check=True)
        t, l = html.escape(title), html.escape(line)
        long = "0:54" if name == "last-spur" else "0:52"
        cards.append(f"""          <article class="film">
            <a class="rv-card" data-trailer data-page="{page}" data-captions="{page}trailer/{name}.vtt" href="{page}trailer/{name}.mp4" aria-label="Watch the {t} trailer">
              <img src="img/trailers/{name}.jpg" width="640" height="360" alt="" loading="lazy">
              <span class="rv-play" aria-hidden="true"></span><span class="rv-label"><span>{t}</span><span>{long}</span></span>
            </a>
            <p>{l}. <a href="{page}" aria-label="Play {t}">Play it</a></p>
          </article>""")
    groups.append(f'        <h2 class="film-h">{html.escape(g["group"])}</h2>\n        <div class="films">\n' + "\n".join(cards) + "\n        </div>")
for f in ("player.css", "player.js"):
    (SITE / "trailer").mkdir(exist_ok=True)
    shutil.copyfile(ROOT / "tools" / "player" / f, SITE / "trailer" / f)
(SITE / "trailers.html").write_text(f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Trailers: RetroVerse 2600</title>
  <meta name="description" content="A trailer for every RetroVerse Studios game for the Atari 2600, each under a minute.">
  <meta property="og:title" content="Trailers: RetroVerse 2600">
  <meta property="og:description" content="A trailer for every RetroVerse Studios game for the Atari 2600, each under a minute.">
  <meta property="og:type" content="website">
  <meta property="og:url" content="https://2600.retroverse.studio/trailers.html">
  <meta property="og:image" content="https://2600.retroverse.studio/img/trailers/last-spur.jpg">
  <link rel="canonical" href="https://2600.retroverse.studio/trailers.html">
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="styles.css">
  <link rel="stylesheet" href="trailer/player.css">
  <script src="trailer/player.js" defer></script>
</head>
<body>
  <div class="stripe" aria-hidden="true"></div>
  <nav class="nav" aria-label="Main">
    <div class="container nav-inner">
      <a class="wordmark" href="./">RetroVerse 2600</a>
      <div class="nav-links">
        <a href="./#read">Start here</a>
        <a href="./#games">Games</a>
        <a href="trailers.html" aria-current="page">Trailers</a>
        <a href="./#tools">Workbench</a>
        <a href="./#community">Community</a>
        <a href="https://www.youtube.com/@RetroVerse2600">YouTube</a>
        <a href="https://github.com/retroverse-studios/2600">GitHub</a>
        <a class="nav-home" href="https://retroverse.studio/">RetroVerse Studios &rarr;</a>
      </div>
    </div>
  </nav>
  <main>
    <div data-trailer-stage></div>
    <section class="section section-tight">
      <div class="container">
        <p class="kicker">Now showing</p>
        <h1 class="films-title">The trailers</h1>
        <p class="lead">{n} trailers, each under a minute. The play in them is recorded from the cartridges. Every game plays in your browser. One goes up each week on <a href="https://www.youtube.com/@RetroVerse2600">our YouTube channel</a>.</p>
{chr(10).join(groups)}
        <p class="films-made">The paintings, music and voice were made with generative AI models. The trailers were cut with <a href="https://trailerwright.retroverse.studio/">Trailerwright</a>, which makes one from your own ROM. Music: Powered by Stability AI. <a href="https://github.com/retroverse-studios/trailerwright/blob/main/AI-USE.md">How AI was used</a>.</p>
      </div>
    </section>
  </main>
  <footer class="footer">
    <div class="container">
      <p>
        Made by <a href="https://retroverse.studio/">RetroVerse Studios</a> in Perth,
        Western Australia. This page's source is
        <a href="https://github.com/retroverse-studios/2600">on GitHub</a>, MIT licence.
        The trailers are also <a href="https://www.youtube.com/@RetroVerse2600">on YouTube</a>, a new one each week.
      </p>
      <p class="fine">
        Atari and Atari 2600 are trademarks of their owner. This is a hobby project with no
        connection to them.
      </p>
    </div>
  </footer>
</body>
</html>
""", encoding="utf-8")
print(SITE / "trailers.html", n)
