"""Make the pictures for the YouTube channel itself: the banner, the profile picture and the watermark.

    python3 tools/channel.py        writes build/youtube-channel/, with the channel's description

The banner is 2560 by 1440. YouTube shows all of it only on a television: a computer shows a strip
across the middle, and a phone shows the middle 1544 by 422, so the name stays inside that.
The painting is made once by limn, from PAINT. The games on the televisions come from their trailers.
"""
import json, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from youtube import B, GOLD, ROOT, close, font, screen

OUT = B / "youtube-channel"
W, H = 2560, 1440
SAFE = (508, 509, 2052, 931)
PAINT = ("vintage airbrushed 1980s game box art, very wide panorama, desert plain at dusk, low distant mesas along the horizon in the middle "
         "of the picture, deep navy starry sky above fading to a thin band of orange and magenta light at the horizon, dark empty foreground, "
         "calm, rich painted texture, no people, no buildings, no words, no letters")
SEED = 11
ABOUT = """New games for the Atari 2600, a console from 1977, with a trailer for one of them each week: Westerns, wreck dives, city building, puzzles and singalongs.

Every game plays free in your browser, and most have a ROM for Stella or a real console:
https://2600.retroverse.studio/

Made by Michael Borck of RetroVerse Studios in Perth, Australia, with the help of generative AI models. Each game's page says what they did. The play in the trailers is recorded from the games themselves.
"""
# Left to right. The two in the middle are the ones a phone shows.
GAMES = ["cloudbase", "two-voices", "last-spur", "wake-diver", "dot-and-dash-open-world", "piton"]
AT = {e["game"]: e["thumb"]["at"] for e in json.loads((ROOT / "trailers" / "youtube.json").read_text())}


def television(name, w):
    """The game on an old wooden television, w wide."""
    k = 4                                                   # drawn large, then made smaller, for smooth edges
    s, tv_h = w * k, int(w * 0.80) * k
    im = Image.new("RGBA", (s, tv_h + s // 10), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for x in (0.16, 0.80):
        d.polygon([(s * x, tv_h - 8), (s * (x + .05), tv_h - 8), (s * (x + .035), tv_h + s // 11), (s * (x + .015), tv_h + s // 11)], fill=(38, 22, 14, 255))
    d.rounded_rectangle((0, 0, s - 1, tv_h - 1), s // 22, fill=(92, 52, 28, 255))
    rng = np.random.default_rng(3)
    for y in range(6, tv_h - 6, 10):                        # wood grain
        v = int(rng.integers(-14, 14))
        d.line((s // 30, y, s - s // 30, y), fill=(92 + v, 52 + v // 2, 28 + v // 3, 255), width=6)
    m = s // 22
    d.rounded_rectangle((m, m, s - m, tv_h - m), s // 30, fill=(24, 20, 19, 255))
    sw = int(s * 0.74); sh = tv_h - 2 * m - s // 22; sx = m + s // 44; sy = m + s // 44
    game = close(screen(name, AT[name])).resize((sw, sh), Image.LANCZOS).convert("RGBA")
    hole = Image.new("L", (sw, sh)); ImageDraw.Draw(hole).rounded_rectangle((0, 0, sw - 1, sh - 1), s // 18, fill=255)
    im.paste(game, (sx, sy), hole)
    cx = (sx + sw + s - m) // 2
    for y, r in ((0.20, .042), (0.38, .042)):
        d.ellipse((cx - s * r, tv_h * y - s * r, cx + s * r, tv_h * y + s * r), fill=(196, 178, 140, 255), outline=(90, 78, 60, 255), width=8)
        d.line((cx, tv_h * y, cx, tv_h * y - s * r * .8), fill=(60, 50, 40, 255), width=10)
    for y in range(int(tv_h * .54), int(tv_h * .86), 34):
        d.line((cx - s * .045, y, cx + s * .045, y), fill=(92, 82, 70, 255), width=12)
    return im.resize((w, im.height // k), Image.LANCZOS)


def banner():
    sky = OUT / f"sky-{SEED}.png"
    if not sky.exists():
        subprocess.run(["limn", "generate", "-s", "1344x768", "--seed", str(SEED), "-o", sky, "--", PAINT], check=True)
    art = Image.open(sky).convert("RGB")
    z, horizon = 1.31, 0.665                               # large enough to leave the moon out
    w, h = W * z, W * z * art.height / art.width
    k = art.width / w
    x, y = (w - W) / 2, min(h - H, h * horizon - 800)       # the ground starts just above the televisions' feet
    im = art.resize((W, H), Image.LANCZOS, box=(x * k, y * k, (x + W) * k, (y + H) * k))
    yy = np.linspace(0, 1, H)
    dark = (70 + 75 * np.clip(yy - .62, 0, 1) / .38 + 40 * np.clip(.35 - yy, 0, 1) / .35)[:, None]
    xx = np.arange(W)[None, :]
    glow = 95 * np.exp(-(((xx - 940) / 620.0) ** 2)) * np.exp(-(((np.arange(H)[:, None] - 710) / 300.0) ** 2))   # behind the words
    im.paste((10, 6, 20), (0, 0), Image.fromarray(np.clip(dark + glow, 0, 235).astype(np.uint8)))

    tw = 318
    for name, left in zip(GAMES, (-178, 166, 1378, 1716, 2076, 2414)):
        tv = television(name, tw)
        top = 898 - tv.height
        shade = Image.new("L", (W, H))
        ImageDraw.Draw(shade).ellipse((left - 14, 878, left + tw + 14, 922), fill=210)
        im.paste((0, 0, 0), (0, 0), shade.filter(ImageFilter.GaussianBlur(9)))
        im.paste(tv, (left, top), tv)

    layer = Image.new("L", (W, H))
    d = ImageDraw.Draw(layer)
    wide, left = 800, 540
    rows = ["RETROVERSE", "2600"]
    a = 60
    while font(a + 2).getlength(rows[0]) <= wide: a += 2
    d.text((left, 556), rows[0], font=font(a), fill=255, anchor="lt")
    box = d.textbbox((left, 556), rows[0], font=font(a), anchor="lt")
    d.text((left, box[3] + 24), rows[1], font=font(190), fill=255, anchor="lt")
    b2 = d.textbbox((left, box[3] + 24), rows[1], font=font(190), anchor="lt")
    small = Image.new("L", (W, H))
    s = ImageDraw.Draw(small)
    lines, room = ["NEW GAMES FOR", "THE ATARI 2600"], left + wide - b2[2] - 34
    c = 20
    while max(font(c + 1).getlength(t) for t in lines) <= room: c += 1
    mid = (b2[1] + b2[3]) // 2
    s.text((b2[2] + 34, mid - 5), lines[0], font=font(c), fill=255, anchor="ld")
    s.text((b2[2] + 34, mid + 5), lines[1], font=font(c), fill=255, anchor="lt")
    s.text((left, b2[3] + 26), "A NEW TRAILER EVERY WEEK", font=font(47), fill=255, anchor="lt")
    both = Image.fromarray(np.maximum(np.asarray(layer), np.asarray(small)))
    im.paste((0, 0, 0), (0, 0), both.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(8)).point(lambda v: min(255, v * 2)))
    im.paste(GOLD, (0, 0), layer)
    im.paste((242, 234, 216), (0, 0), small)
    lit = both.getbbox()
    assert lit[0] >= SAFE[0] and lit[1] >= SAFE[1] and lit[2] <= SAFE[2] and lit[3] <= SAFE[3], ("words outside the part a phone shows", lit)
    im.save(OUT / "banner.jpg", quality=93, subsampling=0)
    im.crop((0, SAFE[1], W, SAFE[3])).save(OUT / "previews-do-not-upload" / "computer.jpg", quality=90)
    im.crop(SAFE).save(OUT / "previews-do-not-upload" / "phone.jpg", quality=90)


def joystick(size, ground):
    """The joystick from the 2600 site's icon, in big square pixels. YouTube cuts the profile picture to a circle."""
    n, x, y = (26, 5, 3) if ground else (16, 0, 0)
    im = Image.new("RGBA", (n, n), (11, 11, 14, 255) if ground else (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    box = lambda a, b, c, e, fill: d.rectangle((a + x, b + y, c + x, e + y), fill=fill)
    if ground:
        for i, c in enumerate(((252, 252, 84), (240, 160, 64), (104, 196, 92), (100, 170, 240))):
            d.rectangle((0, 18 + i, n, 18 + i), fill=c)
    else:
        for r in ((2, 10, 13, 15), (6, 4, 9, 11), (5, 1, 10, 6)):      # a dark edge, so it shows on any film
            box(*r, (11, 11, 14, 255))
    box(3, 11, 12, 14 if ground else 13, (163, 162, 172))
    box(7, 5, 8, 10, (236, 235, 228)); box(6, 2, 9, 5, (252, 252, 84)); box(11, 10, 12, 10, (224, 88, 74))
    return im.resize((size, size), Image.NEAREST)


if __name__ == "__main__":
    (OUT / "previews-do-not-upload").mkdir(parents=True, exist_ok=True)
    banner()
    (OUT / "description.txt").write_text(ABOUT)
    joystick(832, True).convert("RGB").save(OUT / "profile.png")
    joystick(304, False).save(OUT / "watermark.png")
    for f in ("banner.jpg", "profile.png", "watermark.png"):
        p = OUT / f
        print(p, Image.open(p).size, f"{p.stat().st_size / 1e6:.2f} MB")
    assert (OUT / "banner.jpg").stat().st_size < 6e6 and (OUT / "watermark.png").stat().st_size < 1e6
