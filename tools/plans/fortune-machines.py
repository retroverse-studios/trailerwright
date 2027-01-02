"""Put together the two rows of machines for the Fortune Machines trailer, from the arcade's own paintings.

    python3 tools/plans/fortune-machines.py

Writes build/art/fortune-machines/row-dark.png, all nine under dust sheets, and row-lit.png, the same row with the
sheets off. Each machine stands on the same spot in both, so one picture can be cut to the other.
"""
import pathlib, sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW, OUT = ROOT.parent / "fortune-machines/art/raw", ROOT / "build/art/fortune-machines"
OUT.mkdir(parents=True, exist_ok=True)
W, H = 1920, 1080
FOOT, STEP = 745, 191                           # where they stand, and how far apart
# painting, where the machine's middle and foot are in it (of 832 by 1216), and how tall it is
LIT = [("numeron-1", 420, 1100, 1010), ("astron-1", 418, 1110, 1010), ("arcanon-1", 420, 1100, 1005), ("hexon-1", 420, 1100, 1005),
       ("esperon-1", 420, 1110, 1010), ("runon-1", 420, 1105, 1005), ("sablon-1", 420, 1105, 1000), ("bioron-1", 420, 1110, 1010),
       ("bestion-1", 420, 1110, 1010)]
SHEETS = [("sheet-a-3", 412), ("sheet-b-3", 410), ("sheet-c-3", 410)]
TALL = 452
sys.path.insert(0, str(ROOT.parent / "fortune-machines/tools"))
import cut                                      # the arcade's own: it puts the cartridge's twelve animals on BESTION's wheel


def row(items, light, slim=1):
    """Every painting is on black, so the brighter of two overlapping pictures is the right one. slim: a sheet is wider than its machine."""
    out = np.zeros((H, W, 3))
    for i, (name, mid, foot, tall) in enumerate(items):
        im = Image.open(RAW / f"{name}.png").convert("RGB")
        im = cut.wheel(im) if name.startswith("bestion") else im
        s = TALL / tall
        im = np.asarray(im.resize((round(im.width * s * slim), round(im.height * s)), Image.LANCZOS)).astype(float)
        x0, y0 = round(W / 2 + (i - (len(items) - 1) / 2) * STEP - mid * s * slim), round(FOOT - foot * s)
        h, w = im.shape[:2]
        edge = np.clip(np.minimum(np.arange(w), np.arange(w)[::-1]) / (w * 0.16), 0, 1)[None, :, None]      # the floor fades at the sides
        top = np.clip((np.arange(h) - 0.02 * h) / (0.05 * h), 0, 1)[:, None, None]
        low = np.clip((h - np.arange(h)) / (0.05 * h), 0, 1)[:, None, None]
        im = im * edge * top * low * light(i)
        ya, yb, xa, xb = max(0, y0), min(H, y0 + h), max(0, x0), min(W, x0 + w)
        out[ya:yb, xa:xb] = np.maximum(out[ya:yb, xa:xb], im[ya - y0:yb - y0, xa - x0:xb - x0])
    return out


dark = row([(SHEETS[i % 3][0], SHEETS[i % 3][1], 1120, 990) for i in range(len(LIT))], lambda i: 0.68 if i % 2 else 0.5, 0.72)
x = np.arange(W)[None, :, None] / W
dark *= (0.35 + 0.65 * np.exp(-((x - 0.5) / 0.3) ** 2)) * np.array([0.80, 0.90, 1.12])                       # one light, and it is cold
Image.fromarray(np.clip(dark, 0, 255).astype(np.uint8)).save(OUT / "row-dark.png")
Image.fromarray(np.clip(row(LIT, lambda i: 1.12), 0, 255).astype(np.uint8)).save(OUT / "row-lit.png")

# the coin: the painting put a portrait on it, and this takes it off again
im = Image.open(OUT / "try-3.png").convert("RGB")
face = Image.new("L", (300, 300))
ImageDraw.Draw(face).ellipse((82, 53, 216, 227), fill=255)
face = face.rotate(16, center=(149, 140), resample=Image.BICUBIC)
mask = Image.new("L", im.size)
mask.paste(face, (560, 150))
a, m = np.asarray(im).astype(float), np.asarray(mask).astype(float) / 255


def soft(x, r):
    k = np.exp(-(np.arange(-int(3 * r) - 1, int(3 * r) + 2) / r) ** 2 / 2)
    for axis in (0, 1):
        x = np.apply_along_axis(np.convolve, axis, x, k / k.sum(), "same")
    return x


smooth = np.stack([soft(a[..., c] * m, 20) / np.maximum(soft(m, 20), 1e-3) for c in range(3)], 2) * 1.06
grain = soft(np.random.default_rng(3).normal(0, 9, m.shape), 0.8)[..., None]
k = soft(m, 2.2)[..., None]
Image.fromarray(np.clip(a * (1 - k) + (smooth + grain) * k, 0, 255).astype(np.uint8)).save(OUT / "coin.png")
