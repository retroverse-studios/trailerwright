"""Make everything one YouTube upload needs, a folder for each trailer, from trailers/youtube.json.

    python3 tools/youtube.py [--thumbs]        --thumbs: the thumbnails only

build/youtube/NN-GAME/ gets the full-size film, its captions, the thumbnail, the title and the
description. build/youtube/index.html shows them in order, with buttons that copy the words.
The order of youtube.json is the order of release: move an entry and run this again.

Two go out a week, on the DAYS below. An entry with "posted": "2026-12-22" went out on that day,
and one with "scheduled" is already in YouTube Studio with that date, so neither moves. The rest take the next free days from START, so if a week is missed, move START and run this again.

The twelve Cartridge Worlds' own trailers stay off YouTube, so they have no entry. The series trailer is in the list.

The playlists' titles and descriptions are in trailers/playlists.json. "playlist" in youtube.json is a
playlist's "name" there.

"thumb" in youtube.json:
  words   the name, broken into lines        art    which painting: 0 to 2, or a file name
  at      the second of the film to show     side   where the words go: left, or right
  zoom    1.2 makes the painting larger and moves its middle away from the words
  light   1.3 makes a dark painting lighter  wide   how much room the words have, of 1920
  tag     a word to put before ATARI 2600
  show    pictures from build/art to put where the television goes, for a trailer with no game in it

An entry that is not a game can have its own "play" (the line with the link), "made" (how the film was
made, instead of the words about recording the cartridge) and "fine" (small print), and leave out "cart".
"""
import concurrent.futures as cf
import datetime as dt
import html, json, pathlib, re, shutil, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = pathlib.Path(__file__).resolve().parent.parent
B = ROOT / "build"
Y = B / "youtube"
W, H = 1920, 1080
FONT = "/System/Library/Fonts/Supplemental/Copperplate.ttc"
GOLD, INK = (255, 208, 96), (16, 12, 10)
HOME = "https://2600.retroverse.studio/"
START = dt.date(2027, 2, 2)                                 # the first day for a trailer not posted or scheduled yet
DAYS = (1, 4)                                               # Tuesday and Friday; Monday is 0
ALWAYS = ["atari 2600", "atari 2600 homebrew", "new atari 2600 games", "atari vcs", "homebrew", "retro gaming", "game trailer", "retroverse studios"]

PLAYLISTS = json.loads((ROOT / "trailers" / "playlists.json").read_text())


def font(size):
    return ImageFont.truetype(FONT, size, index=2)


def screen(name, at):
    """The game's own picture at that second of its trailer."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(at), "-i", B / f"{name}.mp4", "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                         capture_output=True, check=True).stdout
    return Image.fromarray(np.frombuffer(raw, np.uint8).reshape(H, W, 3)).crop((240, 0, 1680, 1080))


def close(im):
    """The part of a game's picture with something in it, so a small picture is not mostly black."""
    lit = np.asarray(im).max(axis=2) > 60
    rows, cols = np.flatnonzero(lit.any(axis=1)), np.flatnonzero(lit.any(axis=0))
    w, h = cols[-1] - cols[0] + 90, rows[-1] - rows[0] + 90
    h = min(im.height, max(h, w * 3 // 4))
    w = h * 4 // 3
    x = min(max(0, (cols[0] + cols[-1] - w) // 2), im.width - w)
    y = min(max(0, (rows[0] + rows[-1] - h) // 2), im.height - h)
    return im.crop((x, y, x + w, y + h))


def thumbnail(e):
    t = e["thumb"]
    right = t.get("side") == "right"
    file = B / "art" / (f"{t['art']}.png" if isinstance(t["art"], str) else f"{e['game']}/{t['art']}.png")
    art = Image.open(file).convert("RGB")
    trim = art.width // 90                                  # paintings have rough edges
    art = art.crop((trim, trim, art.width - trim, art.height - trim))
    z = t.get("zoom", 1.0)
    w, h = art.width / z, art.height / z
    x, y = (art.width - w if right else 0), (art.height - h) * t.get("y", 0.4)
    im = art.resize((W, H), Image.LANCZOS, box=(x, y, x + w, y + h))
    if t.get("light"):
        im = im.point([min(255, round(255 * (v / 255) ** (1 / t["light"]))) for v in range(256)] * 3)

    ramp = np.clip(1.15 - np.linspace(0, 1, W) / 0.62, 0, 1) ** 0.8 * 215      # dark behind the words
    if right:
        ramp = ramp[::-1]
    im.paste((8, 6, 8), (0, 0), Image.fromarray(np.tile(ramp, (H, 1)).astype(np.uint8)))

    # The name, as large as its part of the picture allows.
    rows = t["words"].upper().split("\n")
    wide, tall = t.get("wide", 1010), 500
    size = 330
    while max(font(size).getlength(r) for r in rows) > wide or size * 0.86 * len(rows) > tall:
        size -= 4
    f, step = font(size), int(size * 0.86)
    left = W - 80 - wide if right else 80
    layer = Image.new("L", (W, H))
    d = ImageDraw.Draw(layer)
    top = 176
    for i, r in enumerate(rows):
        d.text((left, top + i * step), r, font=f, fill=255, anchor="lt")
    halo = layer.filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(9)).point(lambda v: min(255, v * 2))
    im.paste((0, 0, 0), (0, 0), halo)
    im.paste(GOLD, (0, 0), layer)

    # What it is, in a band above the name.
    d = ImageDraw.Draw(im)
    words, f = f"{t['tag'].upper()}  ·  ATARI 2600" if t.get("tag") else "ATARI 2600", font(62)
    n = f.getlength(words)
    d.rounded_rectangle((left, 62, left + n + 56, 142), 14, fill=GOLD)
    d.text((left + 28, 102), words, font=f, fill=INK, anchor="lm")

    # The real game, on a small television. YouTube puts the length over the bottom right corner.
    foot = H - 126 if right else H - 62
    ph = min(400, foot - (top + step * len(rows)) - 34)
    if t.get("show"):
        pw, d = ph * 3 // 4, ImageDraw.Draw(im)
        for i, name in enumerate(t["show"]):
            x = left + i * (pw + 26)
            d.rounded_rectangle((x - 7, foot - ph - 7, x + pw + 6, foot + 6), 10, fill=(232, 222, 204))
            im.paste(ImageOps.fit(Image.open(B / "art" / f"{name}.png").convert("RGB"), (pw, ph), Image.LANCZOS), (x, foot - ph))
        return im
    pw = ph * 4 // 3
    game = close(screen(e["game"], t["at"])).resize((pw, ph), Image.LANCZOS)
    box = (left, foot - ph, left + pw, foot)
    back = Image.new("L", (W, H))
    ImageDraw.Draw(back).rounded_rectangle((box[0] - 6, box[1] - 6, box[2] + 26, box[3] + 26), 30, fill=230)
    im.paste((0, 0, 0), (0, 0), back.filter(ImageFilter.GaussianBlur(18)))
    ImageDraw.Draw(im).rounded_rectangle((box[0], box[1], box[2] + 20, box[3] + 20), 26, fill=(28, 25, 24), outline=(232, 222, 204), width=5)
    hole = Image.new("L", (pw, ph))
    ImageDraw.Draw(hole).rounded_rectangle((0, 0, pw - 1, ph - 1), 16, fill=255)
    im.paste(game, (box[0] + 10, box[1] + 10), hole)
    return im


def description(e):
    page = f"https://github.com/retroverse-studios/{e['repo']}/blob/main/AI-USE.md"
    return "\n\n".join(filter(None, [
        e["hook"],
        f"{e.get('play', 'Play it free in your browser, or download the cartridge')}: {e['url']}",
        e["about"],
        e.get("fine"),
        f"For the Atari 2600. {e['cart']}." if e.get("cart") else None,
        f"All the RetroVerse games for the Atari 2600: {HOME}\nAll the trailers: {HOME}trailers.html",
        f"ABOUT THIS TRAILER\n{e.get('made', 'The gameplay is recorded from the game itself, running in an emulator.')} The paintings, the music and the narrator's voice were made with "
        f"generative AI models. Music: Powered by Stability AI.{' ' + e['note'] if e.get('note') else ''}",
        f"Michael Borck makes {e['title'].split(':')[0] if e.get('play') else 'these games'} with the help of generative AI models. What they did, and what Michael did: {page}",
        "#Atari2600 #homebrew #retrogaming"])) + "\n"


def tags(e):
    name = re.sub(r"\s+", " ", e["thumb"]["words"]).lower()
    return ", ".join(dict.fromkeys([name] + e["tags"] + ALWAYS))


def captions(name):
    own = B / f"{name}.vtt"
    return own if own.exists() else ROOT.parent / name / "site" / "trailer" / f"{name}.vtt"      # Last Spur keeps its own


def make(job):
    i, e = job
    d = Y / f"{i:02d}-{e['game']}"
    d.mkdir(parents=True, exist_ok=True)
    thumbnail(e).save(d / "thumbnail.jpg", quality=90, optimize=True)
    if "--thumbs" in sys.argv:
        return
    (d / "title.txt").write_text(e["title"] + "\n")
    (d / "description.txt").write_text(description(e))
    (d / "tags.txt").write_text(tags(e) + "\n")
    shutil.copyfile(captions(e["game"]), d / "captions.vtt")
    film, copy = B / f"{e['game']}.mp4", d / f"{e['game']}-trailer.mp4"
    if not copy.exists() or copy.stat().st_mtime < film.stat().st_mtime or copy.stat().st_size != film.stat().st_size:
        shutil.copyfile(film, copy)


def check(entries):
    """YouTube's limits, and this project's own rules."""
    bad = []
    made = {p.parent.name for p in (ROOT / "trailers").glob("*/game.json") if "world" not in json.loads(p.read_text())} | {"last-spur"}
    names = [e["game"] for e in entries]
    bad += [f"{n}: no entry in youtube.json" for n in made - set(names)] + [f"{n}: in youtube.json twice" for n in set(names) if names.count(n) > 1]
    lists = {p["name"] for p in PLAYLISTS}
    for e in entries:
        if e["playlist"] not in lists:
            bad.append(f"{e['game']}: no playlist called {e['playlist']} in playlists.json")
        text = e["title"] + description(e)
        for wrong, why in ((len(e["title"]) > 75, "title is over 75 letters, so it will be cut short"), (len(description(e)) > 5000, "description is too long"),
                           (len(tags(e)) > 480, "too many tags"), ("<" in text or ">" in text, "YouTube refuses < and >"),
                           ("\u2014" in text, "has a long dash"), (len(e["hook"]) > 130, "first line is too long to show whole")):
            if wrong:
                bad.append(f"{e['game']}: {why}")
    return bad


def dates(entries):
    """The day each one goes out."""
    day, out = START, []
    for e in entries:
        if e.get("posted") or e.get("scheduled"):
            out.append(dt.date.fromisoformat(e.get("posted") or e["scheduled"]))
            continue
        while day.weekday() not in DAYS:
            day += dt.timedelta(1)
        out.append(day)
        day += dt.timedelta(1)
    return out


def page(entries):
    q = html.escape
    out, days = [], dates(entries)
    for i, e in enumerate(entries, 1):
        d = f"{i:02d}-{e['game']}"
        out.append(f"""<section id="{d}"><h2><label><input type="checkbox" data-k="{e['game']}"> {i}. {q(e["thumb"]["words"].replace(chr(10), " "))}, {"posted " if e.get("posted") else "scheduled for " if e.get("scheduled") else ""}{days[i - 1]:%A} {days[i - 1].day} {days[i - 1]:%B %Y}</label></h2>
<div class="row"><img src="{d}/thumbnail.jpg" alt="" loading="lazy"><div>
{f'<p class="check"><b>Check first:</b> {q(e["check"])}</p>' if e.get("check") else ""}
<h3>Title <button>Copy</button></h3><pre>{q(e['title'])}</pre>
<h3>Description <button>Copy</button></h3><pre class="long">{q(description(e).strip())}</pre>
<h3>Tags <button>Copy</button></h3><pre>{q(tags(e))}</pre>
<p>Playlist: <b>{q(e['playlist'])}</b> &nbsp; Files: <code>build/youtube/{d}/</code> &nbsp; <a href="{d}/{e['game']}-trailer.mp4">Watch the film</a></p>
</div></div></section>""")
    first = {}
    for e, day in zip(entries, days):
        first.setdefault(e["playlist"], f"{e['thumb']['words'].replace(chr(10), ' ')}, {day.day} {day:%B %Y}")
    lists = "\n".join(f"""<details><summary>{q(p['name'])} (first: {q(first.get(p['name'], 'none yet'))})</summary>
<h3>Title <button>Copy</button></h3><pre>{q(p['title'])}</pre>
<h3>Description <button>Copy</button></h3><pre>{q(p['description'])}</pre>{f'<p>{q(p["note"])}</p>' if p.get('note') else ''}</details>""" for p in PLAYLISTS)
    (Y / "index.html").write_text("""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>YouTube, two trailers a week</title>
<style>body{font:16px/1.5 system-ui;margin:0 auto;max-width:1240px;padding:24px;background:#15110f;color:#ece2d0}a{color:#ffd060}h1{margin-bottom:0}
section{border-top:1px solid #4a3f36;padding:20px 0}h2{margin:0 0 12px;color:#ffd060}h3{margin:14px 0 4px;font-size:15px}.row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:24px}
img{width:100%;border-radius:10px}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;background:#241d19;padding:10px 12px;border-radius:8px;margin:0}details details{margin:8px 0 8px 20px}summary{cursor:pointer}.long{max-height:220px;overflow:auto}
button{font:inherit;font-size:14px;margin-left:8px;padding:2px 12px;border-radius:6px;border:0;background:#ffd060;color:#15110f;cursor:pointer}.check{background:#5b2d12;padding:8px 12px;border-radius:8px;margin:0}
input{width:20px;height:20px;vertical-align:-3px}.done .row{display:none}@media(max-width:800px){.row{grid-template-columns:1fr}}</style>
<h1>Two trailers a week</h1><p>Tuesdays and Fridays. Tick one when it is posted or scheduled and it folds away. This browser remembers.</p>
<details open><summary><b>Once, before the first upload</b></summary><ol>
<li>Verify the channel's phone number at youtube.com/verify. Without it YouTube will not take your own thumbnails.</li>
<li>Turn on advanced features in Studio, under Settings, Channel, Feature eligibility. Without them the links in descriptions cannot be clicked.</li>
</ol></details>
<details open><summary><b>The playlists</b></summary><p>Make each one when its first trailer goes up. Each title starts with the name shown on the trailers below.</p>
PLAYLISTS</details>
<details open><summary><b>Each trailer</b></summary><ol>
<li>Drop the film from the trailer's folder into YouTube Studio. Paste the title, the description and the tags, and add the thumbnail and the playlist.</li>
<li>Audience: not made for kids. Category: Gaming.</li>
<li>AI use: Yes. YouTube asks for this when a video has music made with AI, and says it does not limit who sees the video.</li>
<li>Subtitles: upload captions.vtt, with timing, in English.</li>
<li>Visibility: choose Schedule and give it the date shown here. Several can be done in one sitting.</li></ol></details>
""".replace("PLAYLISTS", lists) + "\n".join(out) + """
<script>document.addEventListener('click',async e=>{if(e.target.tagName!=='BUTTON')return;const t=e.target.parentNode.nextElementSibling.textContent;
await navigator.clipboard.writeText(t);e.target.textContent='Copied';setTimeout(()=>e.target.textContent='Copy',1500)});
for(const c of document.querySelectorAll('input')){const s=c.closest('section'),k='yt-'+c.dataset.k;c.checked=!!localStorage[k];s.classList.toggle('done',c.checked);
c.onchange=()=>{c.checked?localStorage[k]=1:delete localStorage[k];s.classList.toggle('done',c.checked)}}</script></html>""")


if __name__ == "__main__":
    entries = json.loads((ROOT / "trailers" / "youtube.json").read_text())
    bad = check(entries)
    if bad:
        sys.exit("\n".join(bad))
    keep = {f"{i:02d}-{e['game']}" for i, e in enumerate(entries, 1)}
    if Y.exists():                                          # folders this made for an older order
        for d in Y.iterdir():
            if d.is_dir() and re.fullmatch(r"\d\d-[a-z0-9-]+", d.name) and d.name not in keep:
                shutil.rmtree(d)
    with cf.ProcessPoolExecutor(4) as pool:
        list(pool.map(make, enumerate(entries, 1)))
    page(entries)
    print(f"{len(entries)} trailers in {Y}, the last on {max(dates(entries))}")
