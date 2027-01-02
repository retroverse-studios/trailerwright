"""The shape of a trailer for one of the Cartridge Worlds. tools/make.py uses it for a game.json with "world" in it.

These have no cartridge footage. The pictures are the project's own paintings, and the words name no game.
In the game.json:

    world         which one: worlds/NAME.json in ../cartridge-world
    beats         the story, in order: {"art", "say"}. "show" is for words that are spelled another way than they are said,
                  "card": true puts the words on black with no picture, "wait" adds seconds after them, and a beat with no "say"
                  is a picture alone for "wait" seconds. "zoom", "focus" and "y" are as in tools/trailer.py
    crop          which part of a tall painting is kept: 0 is the top, 1 is the bottom, and 0.4 if it is not given.
                  A painting needed two ways has a second name with a ~ in it, such as year-2~shark
    quick         the pictures that go by fast before the big moment. Without it, every painting in the beats
    closing, hit  the picture the camera goes in on, and the one on the big moment
    over, sub     the picture behind the title, and the line under the title

Each beat lasts as long as its words take to say and a breath more, and the whole story is stretched to fill
the time before the quick pictures. So the voice has to be made first.
"""
START, QUICK, CLOSE, HIT, NAME, LAST, LENGTH = 2.5, 35.75, 38.5, 41.25, 43.25, 48, 52.5
FOOT = "An unofficial fan project. There are no games to download\nPaintings, music and voice made with generative AI models\nMusic: Powered by Stability AI"
HOLD = 0.45                                         # a picture is up this long before its words begin


def pictures(g):
    """Every painting it uses, once each."""
    names = [b["art"] for b in g["beats"] if "art" in b] + g.get("quick", []) + [g["closing"], g["hit"], g["over"]]
    return list(dict.fromkeys(names))


def said(g):
    return {f"beat{i:02d}": b["say"] for i, b in enumerate(g["beats"]) if "say" in b} | {"title": g.get("say_title", g["title"].replace("\n", " ")) + "."}


def shown(g):
    """The captions: as the words are spelled."""
    return {f"beat{i:02d}": b.get("show", b["say"]) for i, b in enumerate(g["beats"]) if "say" in b} | {"title": g["title"].replace("\n", " ")}


def cut(name, g, long):
    """long: how many seconds each line takes to say. Gives the shots, and when each line starts."""
    need = [HOLD + long[f"beat{i:02d}"] + 0.25 + b.get("wait", 0) if "say" in b else b["wait"] for i, b in enumerate(g["beats"])]
    spare = (QUICK - START - sum(need)) / len(need)
    if spare < 0:
        raise SystemExit(f"{name}: the story is {-spare * len(need):.1f} seconds too long")
    S, at, t = [{"at": 0, "card": "RETROVERSE STUDIOS", "small": "PRESENTS A CARTRIDGE WORLD", "size": 76, "small_size": 32, "in": "fade", "in_time": 1.0, "out": "fade"}], {}, START
    pic = lambda a: f"{name}/{a}"                   # noqa: E731
    last = None
    for i, (b, n) in enumerate(zip(g["beats"], need)):
        words = b.get("show", b.get("say", "")).rstrip(".").upper().replace(". ", ".\n", 1)
        if "card" in b:
            S.append({"at": round(t, 3), "card": words, "size": b.get("size", 110), "in": "flash"})
        else:
            zoom = b.get("zoom", [1.02, 1.14] if i % 2 == 0 else [1.15, 1.03])
            s = {"at": round(t, 3), "art": pic(b["art"]), "zoom": zoom, "in": "fade", "in_time": 0.8 if i == 0 else 0.25}
            if words:
                s |= {"over": words, "caption": True, "size": 66, "y": b.get("y", 0.79)}
            if "focus" in b:
                s["focus"] = b["focus"]
            if b.get("art") == last:                # the same painting again: a straight cut, closer
                s.pop("in"), s.pop("in_time")
            S.append(s)
        last = b.get("art")
        if "say" in b:
            at[f"beat{i:02d}"] = round(t + HOLD, 2)
        t += n + spare
    quick = g.get("quick") or pictures(g)
    many = 11
    steps = [1.3 - 0.9 * k / (many - 1) for k in range(many)]       # faster and faster
    t = QUICK
    for k, d in enumerate(steps):
        S.append({"at": round(t, 3), "art": pic(quick[k % len(quick)]), "zoom": [1.35, 1.5], "focus": [(0.5, 0.35), (0.25, 0.6), (0.78, 0.55)][k % 3], **({"in": "flash"} if k % 3 == 0 else {})})
        t += d / sum(steps) * (CLOSE - QUICK)
    S.append({"at": CLOSE, "art": pic(g["closing"]), "zoom": [1.0, 1.5], "focus": g.get("closing_focus", [0.5, 0.5]), "glide": True, "in": "fade", "in_time": 0.2})
    S.append({"at": HIT, "art": pic(g["hit"]), "zoom": [1.12, 1.0], "in": "flash", "bars": False})
    S.append({"at": NAME, "art": pic(g["over"]), "dim": 0.38, "zoom": [1.0, 1.08], "over": g["title"].upper(), "small": g["sub"].upper(), "size": 150, "small_size": 42,
              "in": "flash", "out": "fade", "bars": False})
    S.append({"at": LAST, "card": "BRING YOUR OWN CARTRIDGES", "small": g["address"], "size": 70, "small_size": 46, "in": "fade", "in_time": 0.4, "out": "fade", "out_time": 0.9, "foot": FOOT})
    at["title"] = NAME + 0.25
    booms = [{"kind": "boom", "at": s["at"], "volume": 0.55} for s in S[1:] if "card" in s and s["at"] < QUICK]
    noises = [{"kind": "wind", "at": 0, "for": 14, "volume": g.get("wind", 0.35)}, *booms, {"kind": "boom", "at": QUICK, "volume": 0.6}, {"kind": "boom", "at": HIT, "volume": 0.9},
              {"kind": "boom", "at": NAME, "volume": 0.9}, {"kind": "wind", "at": 45.5, "for": 7, "volume": 0.3}]
    return S, at, noises
