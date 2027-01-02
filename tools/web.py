"""Make the copies of the trailers that go on the web pages: a smaller film, the captions and a poster.

    python3 tools/web.py [GAME ...]        build/web/GAME.mp4, .vtt and .jpg; only what has changed

The full-size films in build/ are the ones for YouTube.
"""
import json, pathlib, shutil, subprocess, sys
from PIL import Image

B = pathlib.Path(__file__).resolve().parent.parent / "build"
W = B / "web"
W.mkdir(exist_ok=True)

names = sys.argv[1:] or sorted(p.parent.name for p in (B.parent / "trailers").glob("*/game.json"))
for n in names:
    # The poster is one of the trailer's paintings: "poster" in game.json says which, 0 to 2, or its name for a
    # Cartridge World. Without one, a world has the painting of its big moment.
    g = json.loads((B.parent / "trailers" / n / "game.json").read_text())
    k = g.get("poster", g["hit"] if "world" in g else 0)
    Image.open(B / "art" / n / f"{k}.png").convert("RGB").resize((1280, 720), Image.LANCZOS).save(W / f"{n}.jpg", quality=84, optimize=True)
    shutil.copyfile(B / f"{n}.vtt", W / f"{n}.vtt")
for n in names:
    film, small = B / f"{n}.mp4", W / f"{n}.mp4"
    if small.exists() and small.stat().st_mtime > film.stat().st_mtime:
        continue
    part = W / f"{n}.part.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", film, "-c:v", "libx264", "-preset", "medium", "-crf", "25", "-maxrate", "4M", "-bufsize", "8M",
                    "-g", "120", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", part], check=True)
    part.replace(small)
    print(f"{n}: {small.stat().st_size / 1e6:.1f} MB", flush=True)
