"""Write the list that channel 10 in Switchbox plays from: site/trailers.json, from trailers/gallery.json.

    python3 tools/tv.py

Run it when the games' own pages are online with their trailers. Each film is looked at where it is published,
so the list has only films that will play, each with its true length. Any that are not online yet are named and left out.
Once this repo is pushed, Switchbox finds the new list by itself. Switchbox needs no change.
"""
import json, pathlib, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "trailers.json"


def look(item):
    group, (name, title, line, page, *more) = item
    film = f"{page}trailer/{name}.mp4"
    try:
        r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", film], capture_output=True, text=True, timeout=60)
        long = round(float(r.stdout), 2)
    except (ValueError, subprocess.TimeoutExpired):
        return name, None
    go = more[0].get("go") if more else None
    return name, {"id": name, "title": title, "line": line, "group": group, "page": page, **({"go": go} if go else {}),
                  "film": film, "poster": f"{page}trailer/{name}.jpg", "seconds": long}


want = [(g["group"], f) for g in json.loads((ROOT / "trailers" / "gallery.json").read_text()) for f in g["films"]]
with ThreadPoolExecutor(8) as pool:
    found = list(pool.map(look, want))
films, missing = [f for _, f in found if f], [n for n, f in found if not f]
if len(films) < len(want) / 2:
    sys.exit(f"Only {len(films)} of {len(want)} answered. Is the network up? The list is as it was.")
OUT.write_text('{"films": [\n' + ",\n".join(json.dumps(f, ensure_ascii=False) for f in films) + "\n]}\n", encoding="utf-8")
print(f"{OUT.relative_to(ROOT)}: {len(films)} trailers, {sum(f['seconds'] for f in films) / 60:.0f} minutes")
if missing:
    print("Not online yet, so left out:", ", ".join(missing))
