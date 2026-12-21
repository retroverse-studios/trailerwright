"""Put the trailers on the games' own pages, or put a remade one back.

    python3 tools/web.py                 first: the smaller films, captions and posters
    python3 tools/place.py               every page in trailers/pages.json
    python3 tools/place.py piton agar    only these trailers' pages

Films go in a "trailer" folder beside the page, with the small player from tools/player. What is added to
a page sits between comments, so running it again changes only that. Nothing is committed.
In pages.json: "on" is a hero with a painting, which gets a large play button; "beside" is the element
in a two-column hero that the card takes the place of, and "keep" how large that element stays under the card (0 drops it, "40%" is a width).
"top" moves the button down a painting; "first" puts it before the words, for a hero that cannot reorder them on a phone.
"""
import html, json, pathlib, re, shutil, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
ALL, W, P = ROOT.parent, ROOT / "build" / "web", ROOT / "tools" / "player"


def end_of(s, i):
    """Where the element that starts at i ends."""
    tag = re.match(r"<(\w+)", s[i:])[1]
    if tag == "img":
        return s.index(">", i) + 1
    deep = 0
    for m in re.finditer(rf"<(/?){tag}\b[^>]*>", s[i:]):
        deep += -1 if m[1] else 1
        if not deep:
            return i + m.end()
    raise ValueError("no end to " + s[i:i + 60])


def card(name, many, on_painting):
    g = json.loads((ROOT / "trailers" / name / "game.json").read_text())
    title = html.escape(g["title"].replace("\n", ": "))
    words = f"{title.split(': ')[-1]}: the trailer" if many else "Watch the trailer"
    link = f'data-trailer data-captions="trailer/{name}.vtt" href="trailer/{name}.mp4" aria-label="Watch the {title} trailer, 52 seconds"'
    play = '<span class="rv-play" aria-hidden="true"></span>'
    if on_painting:
        return f'<a class="rv-go" data-poster="trailer/{name}.jpg" {link}>{play}<span class="rv-words">{words} <span>0:52</span></span></a>'
    return (f'<a class="rv-card" {link}><img src="trailer/{name}.jpg" width="1280" height="720" alt="">'
            f'{play}<span class="rv-label"><span>{words}</span><span>0:52</span></span></a>')


def place(entry):
    page = ALL / entry["page"]
    out = page.parent / "trailer"
    out.mkdir(exist_ok=True)
    for n in entry["trailers"]:
        for ext in ("mp4", "vtt", "jpg"):
            if (W / f"{n}.{ext}").exists():
                shutil.copyfile(W / f"{n}.{ext}", out / f"{n}.{ext}")
            else:
                print(f"  not made yet: {n}.{ext}")
    for f in ("player.css", "player.js"):
        shutil.copyfile(P / f, out / f)
    s = page.read_text(encoding="utf-8")
    side = "beside" in entry
    cards = "".join(card(n, len(entry["trailers"]) > 1, not side) for n in entry["trailers"])
    at = f' style="--rv-top:{entry["top"]}"' if "top" in entry else ""
    block = f'<!-- trailer --><div class="{"rv-side" if side else "rv-float"}"{at}>{cards}{"" if side else "</div>"}<!-- /trailer -->'
    if "<!-- trailer -->" in s:
        s = re.sub(r"<!-- trailer -->.*?<!-- /trailer -->", lambda m: block, s, flags=re.S)
    elif side:
        i = s.index(entry["beside"])
        j, k = end_of(s, i), entry["keep"]
        old = "" if not k else s[i:j] if k == 1 else f'<div style="{"width" if isinstance(k, str) else "width:100%;zoom"}:{k}">{s[i:j]}</div>'
        s = s[:i] + block + old + "<!-- trailer-end --></div><!-- /trailer-end -->" + s[j:]
    else:
        i = s.index(entry["on"])
        j = s.index(">", i) + 1 if entry.get("first") else s.rindex("</", i, end_of(s, i))
        s = s[:j] + "  " + block + "\n" + s[j:]
    if "trailer/player.js" not in s:
        s = s.replace("</head>", '<link rel="stylesheet" href="trailer/player.css">\n<script src="trailer/player.js" defer></script>\n</head>', 1)
    page.write_text(s, encoding="utf-8")
    print(entry["page"])


want = set(sys.argv[1:])
for e in json.loads((ROOT / "trailers" / "pages.json").read_text()):
    if not want or want & set(e["trailers"]):
        place(e)
