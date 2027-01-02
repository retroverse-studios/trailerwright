"""Put the trailers on the games' own pages, or put a remade one back.

    python3 tools/web.py                 first: the smaller films, captions and posters
    python3 tools/place.py               every page in trailers/pages.json
    python3 tools/place.py piton agar    only these trailers' pages

Films go in a "trailer" folder beside the page, with the small player from tools/player. What is added to
a page sits between comments, so running it again changes only that. Nothing is committed.
In pages.json: "on" is a hero with a painting, which gets a large play button; "beside" is the element
in a two-column hero that the card takes the place of, and "keep" how large that element stays under the card (0 drops it, "40%" is a width).
"top" moves the button down a painting; "first" puts it before the words, for a hero that cannot reorder them on a phone.
"button" is an element, in a hero's row of buttons, that a "Watch the trailer" button goes after; it takes "class" from
the page's own buttons, and the film plays in place of the element that starts with "stage".
"own" is for a page made by a program that writes the button itself: only the files are copied.
"from" is where the files already are, such as "../trailer", for a second page on the same site: nothing is copied.
"made" changes the line under the film, for a trailer with no cartridge in it. "url" is the live page, for tools/test-pages.mjs.
"""
import html, json, pathlib, re, shutil, subprocess, sys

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


def seconds(name):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", W / f"{name}.mp4"], capture_output=True, text=True, check=True)
    return round(float(out.stdout))


def card(name, many, kind, entry):
    g = json.loads((ROOT / "trailers" / name / "game.json").read_text())
    title = html.escape(g.get("name", g["title"].replace("\n", ": ")))
    words = f"{title.split(': ')[-1]}: the trailer" if many else "Watch the trailer"
    s = seconds(name)
    at = entry.get("from", "trailer")
    made = f' data-made="{html.escape(entry["made"])}"' if "made" in entry else ""
    link = f'data-trailer data-captions="{at}/{name}.vtt" href="{at}/{name}.mp4"{made} aria-label="Watch the {title.removeprefix("The ")} trailer, {s} seconds"'
    play = '<span class="rv-play" aria-hidden="true"></span>'
    if kind == "button":
        return f'<a class="{entry["class"]}" data-poster="{at}/{name}.jpg" {link}>{words} <span class="rv-time">0:{s}</span></a>'
    if kind == "on":
        return f'<a class="rv-go" data-poster="{at}/{name}.jpg" {link}>{play}<span class="rv-words">{words} <span>0:{s}</span></span></a>'
    return (f'<a class="rv-card" {link}><img src="{at}/{name}.jpg" width="1280" height="720" alt="">'
            f'{play}<span class="rv-label"><span>{words}</span><span>0:{s}</span></span></a>')


def place(entry):
    page = ALL / entry["page"]
    if "from" not in entry:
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
    if entry.get("own"):
        print(entry["page"], "(files only)")
        return
    s = page.read_text(encoding="utf-8")
    side = "beside" in entry
    kind = "button" if "button" in entry else "beside" if side else "on"
    cards = "".join(card(n, len(entry["trailers"]) > 1, kind, entry) for n in entry["trailers"])
    at = f' style="--rv-top:{entry["top"]}"' if "top" in entry else ""
    block = f'<!-- trailer --><div class="{"rv-side" if side else "rv-float"}"{at}>{cards}{"" if side else "</div>"}<!-- /trailer -->'
    if kind == "button":
        block = f"<!-- trailer -->{cards}<!-- /trailer -->"
    if "<!-- trailer -->" in s:
        s = re.sub(r"<!-- trailer -->.*?<!-- /trailer -->", lambda m: block, s, flags=re.S)
    elif kind == "button":
        i = s.index(entry["button"])
        s = s[:end_of(s, i)] + "\n" + block + s[end_of(s, i):]
    elif side:
        i = s.index(entry["beside"])
        j, k = end_of(s, i), entry["keep"]
        old = "" if not k else s[i:j] if k == 1 else f'<div style="{"width" if isinstance(k, str) else "width:100%;zoom"}:{k}">{s[i:j]}</div>'
        s = s[:i] + block + old + "<!-- trailer-end --></div><!-- /trailer-end -->" + s[j:]
    else:
        i = s.index(entry["on"])
        j = s.index(">", i) + 1 if entry.get("first") else s.rindex("</", i, end_of(s, i))
        s = s[:j] + "  " + block + "\n" + s[j:]
    if kind == "button" and "data-trailer-stage" not in s:
        i = s.index(entry["stage"])
        j = s.index(">", i)
        s = s[:j] + " data-trailer-stage" + s[j:]
    if "trailer/player.js" not in s:
        at = entry.get("from", "trailer")
        s = s.replace("</head>", f'<link rel="stylesheet" href="{at}/player.css">\n<script src="{at}/player.js" defer></script>\n</head>', 1)
    page.write_text(s, encoding="utf-8")
    print(entry["page"])


want = set(sys.argv[1:])
for e in json.loads((ROOT / "trailers" / "pages.json").read_text()):
    if not want or want & set(e["trailers"]):
        place(e)
