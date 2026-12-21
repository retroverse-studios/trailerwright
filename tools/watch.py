"""Write build/watch.html: every trailer made so far, on one page, to watch and compare.

    python3 tools/watch.py
"""
import html, json, pathlib, subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
B = ROOT / "build"
cards = []
for f in sorted(ROOT.glob("trailers/*/game.json")) + [ROOT / "trailers/last-spur/trailer.json"]:
    name = f.parent.name
    film, still = B / f"{name}.mp4", B / "watch" / f"{name}.jpg"
    if f.name.startswith("._") or not film.exists():
        continue
    still.parent.mkdir(exist_ok=True)
    if not still.exists() or still.stat().st_mtime < film.stat().st_mtime:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "44.5" if name != "last-spur" else "47.5", "-i", film, "-frames:v", "1", "-vf", "scale=640:-2", "-update", "1", still], check=True)
    title = json.loads(f.read_text())["title"].replace("\n", " ")
    if name.startswith("keepers-"):
        title = "Keepers: " + title
    cards.append(f'<figure><video controls preload="none" poster="watch/{name}.jpg" src="{name}.mp4"></video><figcaption>{html.escape(title)} <small>{name}</small></figcaption></figure>')
(B / "watch.html").write_text("""<!DOCTYPE html><meta charset="utf-8"><title>Trailers to watch</title>
<style>body{background:#0b0a0c;color:#ece2d0;font:16px system-ui;margin:2rem}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));gap:1.5rem}
figure{margin:0}video{width:100%;aspect-ratio:16/9;background:#000}figcaption{padding:.4rem 0}small{color:#9a8f80}</style>
<h1>""" + str(len(cards)) + """ trailers</h1><main>""" + "".join(cards) + """</main>
<script>document.addEventListener("play",e=>document.querySelectorAll("video").forEach(v=>v!==e.target&&v.pause()),true)</script>""")
print(B / "watch.html", len(cards))
