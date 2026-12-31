"""Write the page of every trailer on the 2600 site: ../2600/trailers.html, from trailers/gallery.json.

    python3 tools/gallery.py

The films stay on the games' own sites, so there is one copy of each. The pictures are small copies.
A film can have a fifth item: "go", the words of its link when it is not a game to play, and "made", the line under the film.
Each group is a pill at the top of the page, which shows only that group; without scripts every group shows.
"""
import html, json, pathlib, shutil, subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE, W = ROOT.parent / "2600", ROOT / "build" / "web"
PICS = SITE / "img" / "trailers"
PICS.mkdir(parents=True, exist_ok=True)


def length(name):
    if not (W / f"{name}.mp4").exists():
        return "0:54" if name == "last-spur" else "0:52"
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", W / f"{name}.mp4"], capture_output=True, text=True, check=True)
    return f"0:{round(float(out.stdout))}"


groups, pills, n = [], [], 0
for k, g in enumerate(json.loads((ROOT / "trailers" / "gallery.json").read_text())):
    cards = []
    for name, title, line, page, *more in g["films"]:
        more = more[0] if more else {}
        n += 1
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", W / f"{name}.jpg", "-vf", "scale=640:-2", "-q:v", "4", "-update", "1", PICS / f"{name}.jpg"], check=True)
        t, l = html.escape(title), html.escape(line)
        long = length(name)
        go = html.escape(more.get("go", "Play it"))
        extra = "".join(f' data-{a}="{html.escape(more[a])}"' for a in ("go", "made") if a in more)
        cards.append(f"""          <article class="film" id="{name}">
            <a class="rv-card" data-trailer data-page="{page}"{extra} data-captions="{page}trailer/{name}.vtt" href="{page}trailer/{name}.mp4" aria-label="Watch the {t.removeprefix("The ")} trailer">
              <img src="img/trailers/{name}.jpg" width="640" height="360" alt="" loading="lazy">
              <span class="rv-play" aria-hidden="true"></span><span class="rv-label"><span>{t}</span><span>{long}</span></span>
            </a>
            <p>{l}. <a href="{page}" aria-label="{go}: {t}">{go}</a></p>
          </article>""")
    groups.append(f'        <div class="film-group" data-group="{k}">\n        <h2 class="film-h">{html.escape(g["group"])}</h2>\n        <div class="films">\n' + "\n".join(cards) + "\n        </div>\n        </div>")
    pills.append(f'<button class="chip" type="button" aria-pressed="false" data-group="{k}">{html.escape(g["group"])}</button>')
for f in ("player.css", "player.js"):
    (SITE / "trailer").mkdir(exist_ok=True)
    shutil.copyfile(ROOT / "tools" / "player" / f, SITE / "trailer" / f)
(SITE / "trailers.html").write_text(f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Trailers: RetroVerse 2600</title>
  <meta name="description" content="Trailers for the RetroVerse Studios games and tools for the Atari 2600, each under a minute.">
  <meta property="og:title" content="Trailers: RetroVerse 2600">
  <meta property="og:description" content="Trailers for the RetroVerse Studios games and tools for the Atari 2600, each under a minute.">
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
        <a href="./#games">Games</a>
        <a href="./#listen">Switchbox</a>
        <a href="trailers.html" aria-current="page">Trailers</a>
        <a href="./#tools">Make your own</a>
        <a href="./#reports">Reports</a>
        <a href="./#read">Book</a>
        <a href="./#community">Community</a>
        <a href="https://www.youtube.com/@RetroVerse2600">YouTube</a>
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
        <p class="lead">{n} trailers, each under a minute. The play in them is recorded from the cartridges, and every game plays in your browser. The last five are for things that are not games: Cartwright makes 2600 games, Cartridge Worlds finds stories in old ones, Switchbox is a room to play and listen in, and Picture Cart and 2600 Goggles take things of your own. One goes up each week on <a href="https://www.youtube.com/@RetroVerse2600">our YouTube channel</a>.</p>
        <div class="chips film-pills" role="group" aria-label="Show one group" hidden><button class="chip" type="button" aria-pressed="true" data-group="all">All</button>{"".join(pills)}</div>
{chr(10).join(groups)}
        <p class="films-made">The paintings, music and voice were made with generative AI models. The trailers were cut with <a href="https://trailerwright.retroverse.studio/">Trailerwright</a>, which makes one from your own ROM. Music: Powered by Stability AI. <a href="https://github.com/retroverse-studios/trailerwright/blob/main/AI-USE.md">How AI was used</a>.</p>
      </div>
    </section>
  </main>
  <script>
    // The pills show one group at a time; without this script every group shows.
    (() => {{
      const bar = document.querySelector('.film-pills'), all = document.querySelectorAll('.film-group');
      bar.hidden = false;
      bar.addEventListener('click', (e) => {{
        const b = e.target.closest('.chip'); if (!b) return;
        for (const c of bar.children) c.setAttribute('aria-pressed', String(c === b));
        for (const g of all) g.hidden = b.dataset.group !== 'all' && g.dataset.group !== b.dataset.group;
      }});
    }})();
  </script>
  <footer class="footer">
    <div class="container">
      <p>
        Made by <a href="https://retroverse.studio/">RetroVerse Studios</a> in Perth,
        Western Australia. This page's source is
        <a href="https://github.com/retroverse-studios/2600">on GitHub</a>, MIT licence.
        The trailers are also <a href="https://www.youtube.com/@RetroVerse2600">on YouTube</a>, two new ones each week.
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
