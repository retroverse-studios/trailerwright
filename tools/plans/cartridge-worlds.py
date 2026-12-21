"""Put together the pictures for the Cartridge Worlds trailer, from that project's own paintings.

    python3 tools/plans/cartridge-worlds.py

Writes build/art/cartridge-worlds/: the shelf in four orders, the worlds three at a time, one world to a
screen, and the map at twice the size of the one on its page. No game's title, label or screen is in any of them.
"""
import importlib.util, json, pathlib, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
CW = ROOT.parent / "cartridge-world"
ART, OUT = CW / "art-src", ROOT / "build" / "art" / "cartridge-worlds"
OUT.mkdir(parents=True, exist_ok=True)
W, H, BAR = 1920, 1080, 124                       # the trailer puts black bars this tall over a picture
FONT = "/System/Library/Fonts/Supplemental/Copperplate.ttc"
WORLDS = {f: json.loads((CW / "worlds" / f"{f}.json").read_text()) for f in json.loads((CW / "worlds" / "hub.json").read_text())["order"]}


def painting(name):
    im = Image.open(ART / f"{name}.png").convert("RGB")
    return im.crop((8, 8, im.width - 8, im.height - 20))            # rough edges, and a scrawl in the corner


def fit(im, w, h, fx=0.5, fy=0.5):
    """As much of a picture as fills w by h."""
    s = max(w / im.width, h / im.height)
    bw, bh = w / s, h / s
    x, y = (im.width - bw) * fx, (im.height - bh) * fy
    return im.resize((w, h), Image.LANCZOS, box=(x, y, x + bw, y + bh))


def shelf(order):
    """Twelve plain black cartridges on a shelf at night, each with a strip of its world's painting on the end."""
    rnd = np.random.default_rng(4)
    y, x = np.mgrid[0:H, 0:W] / [[[H]], [[W]]]
    glow = np.exp(-(((x - 0.5) / 0.42) ** 2 + ((y - 0.52) / 0.36) ** 2))[..., None]
    wall = np.array([20, 13, 16]) + glow * np.array([150, 84, 30])
    im = Image.fromarray(np.clip(wall + rnd.normal(0, 2.5, (H, W, 1)), 0, 255).astype(np.uint8))
    top, foot, wide, gap = 214, 728, 118, 14
    left = (W - 12 * wide - 11 * gap) // 2
    board = np.linspace(1, 0.35, 70)[:, None, None] * np.array([122, 72, 38]) * (0.55 + 0.55 * np.exp(-((np.arange(W) / W - 0.5) / 0.36) ** 2))[None, :, None]
    grain = np.repeat(rnd.normal(0, 9, (70, W // 40, 1)), 40, axis=1)
    im.paste(Image.fromarray(np.clip(board + grain, 0, 255).astype(np.uint8)), (0, foot))
    im.paste((10, 6, 7), (0, foot + 70, W, H))
    shade = Image.new("L", (W, H))
    ImageDraw.Draw(shade).rectangle((left - 20, foot - 6, W - left + 20, foot + 26), fill=200)
    im.paste((0, 0, 0), (0, 0), shade.filter(ImageFilter.GaussianBlur(12)))
    for i, name in enumerate(order):
        a, tall = left + i * (wide + gap), foot - top
        cart = Image.new("RGB", (wide, tall), (26, 25, 28))
        d = ImageDraw.Draw(cart)
        for k in range(0, 60, 10):                                  # the ridges of the grip
            d.line((8, 14 + k, wide - 9, 14 + k), fill=(52, 50, 54), width=3)
            d.line((8, 18 + k, wide - 9, 18 + k), fill=(9, 9, 11), width=3)
        strip = fit(painting(WORLDS[name]["cover"]), wide - 22, tall - 104, *LOOK.get(name, (0.5, 0.5)))
        cart.paste(strip, (11, 86))
        side = np.asarray(cart).astype(float)                       # rounder and darker at the sides
        side *= (0.42 + 0.66 * np.sin(np.linspace(0.12, 3.02, wide)) ** 0.6)[None, :, None]
        cart = Image.fromarray(np.clip(side, 0, 255).astype(np.uint8))
        hole = Image.new("L", cart.size)
        ImageDraw.Draw(hole).rounded_rectangle((0, 0, wide - 1, tall - 1), 9, fill=255)
        im.paste(cart, (a, top), hole)
    return im


LOOK = {"last-range": (0.35, 0.7), "one-driver": (0.5, 0.4), "long-war": (0.55, 0.5), "space-age": (0.5, 0.5), "ark-cycle": (0.5, 0.3), "one-bad-day": (0.75, 0.5), "other-expeditions": (0.55, 0.5)}


def three(names, shown):
    """Up to three covers side by side in the space between the bars, each with its name."""
    im, wide, tall = Image.new("RGB", (W, H)), 632, H - 2 * BAR
    for i, name in enumerate(names[:shown]):
        p = fit(painting(WORLDS[name]["cover"]), wide, tall)
        dark = np.asarray(p).astype(float) * np.clip(1.12 - np.clip((np.linspace(0, 1, tall) - 0.68) / 0.3, 0, 1) * 0.95, 0, 1)[:, None, None]
        p = Image.fromarray(dark.astype(np.uint8))
        words, d, size = WORLDS[name]["title"].upper(), ImageDraw.Draw(p), 46
        while ImageFont.truetype(FONT, size, index=2).getlength(words) > wide - 120:
            size -= 1
        d.text((wide // 2, tall - 74), words, font=ImageFont.truetype(FONT, size, index=2), fill=(244, 214, 140), anchor="mm")
        im.paste(p, (i * (wide + 12), BAR))
    return im


def chart(k=2):
    """The painted map from the project's page, made again at k times the size, without its sonar rings."""
    spec = importlib.util.spec_from_file_location("map", CW / "tools" / "map.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    w, h = m.W * k, m.H * k
    sea = Image.open(ART / "aerial-ocean.png").convert("RGB").resize((w, h), Image.LANCZOS).transpose(Image.FLIP_LEFT_RIGHT)
    sea = Image.blend(sea, Image.new("RGB", (w, h), (8, 22, 48)), 0.2)
    for i, one in enumerate(WORLDS.values()):
        size = one.get("map_size", 330)
        land = Image.open(ART / f"{one['aerial']}.png").convert("RGB").resize((size * k, size * k), Image.LANCZOS)
        coast = m.blob(size, 40 + i)
        halo = coast.filter(ImageFilter.MaxFilter(31)).filter(ImageFilter.GaussianBlur(18)).point(lambda v: int(v * 0.6))
        coast, halo = (z.resize((size * k, size * k), Image.BICUBIC) for z in (coast.filter(ImageFilter.GaussianBlur(2)), halo))
        at = (round(one["map"][0] / 100 * w - size * k / 2), round((50 + (one["map"][1] - 50) * 0.87) / 100 * h - size * k / 2))     # a little closer together, so none is cut off
        sea.paste(Image.new("RGB", land.size, (120, 214, 214)), at, halo)
        sea.paste(land, at, coast)
    return sea.crop((0, (h - w * 9 // 16) // 2, w, (h + w * 9 // 16) // 2))


order = list(WORLDS)
for i in range(4):
    shelf(order).save(OUT / f"shelf{i}.png")
    random.Random(7 + i).shuffle(order)
for g, names in enumerate((["last-range", "space-age", "chalice-kingdom"], ["other-expeditions", "the-resort", "ark-cycle"], ["lights-out", "one-year", "cartridge-games"])):
    for n in (1, 2, 3):
        three(names, n).save(OUT / f"three{g}-{n}.png")
for name, fy in {"war-2": 0.45, "drive-1": 0.7, "badday-3": 0.3, "aerial-fog": 0.75, "range-3": 0.4, "chalice-2": 0.35, "space-1": 0.4, "ark-3": 0.25, "expeditions-2": 0.3, "games-3": 0.35, "lights-3": 0.5,
                 "year-3": 0.2, "war-4": 0.3, "ark-5": 0.4, "badday-5": 0.6, "space-3": 0.4}.items():
    fit(painting(name), W, H, 0.5, fy).save(OUT / f"{name}.png")
chart().save(OUT / "map.png")
print(OUT)
