"""Make a whole trailer from one small file, or remake it after a change.

    python3 tools/make.py wake-diver [county-seat ...] [--draft] [--voice bm_lewis]
    python3 tools/make.py wake-diver --moments      a sheet of the robot's play, with times to pick from
    python3 tools/make.py wake-diver --parts        paint, compose and play what is missing, but do not cut the trailer
    python3 tools/make.py wake-diver --new music    throw one part away and make it again (play, voice or music)

The file is trailers/GAME/game.json. Change it and run this again: only the parts that
changed are remade. In it:

    title, maker, address      words for the cards; "end" is the last card
    name                       the title on one line, for the web page, when the card breaks it in the middle of a name
    halves                     true joins each pair of frames, for a game that draws two things in turn. Rail Ghost
                               draws the cart in one frame and the ghost in the next
    rom, cart, seed            the cartridge, its bank switching if it is not recognised, another robot run
    play                       direct the robot: {"steps": "_60 F6 (R40 F6)*3", "wander": "LRF", "seconds": 75}. Hold
                               U D L R (stick), F (fire), S (Select), X (Reset) or _ (nothing) for so many frames.
                               "skip": 60 keeps the title, then jumps ahead to that many seconds
                               ("keep": 28 keeps the first 28 seconds instead of just the title).
                               "keeps": "0-9 812.5-826" plays everything but keeps only those seconds, one after another,
                               for a long game. Times in "moments" are then seconds of what was kept
                               "steps": "steps.txt" reads them from a file beside this one (tools/plans writes those),
                               and "left": "A" sets the left difficulty switch
    story                      three lines: "say" is spoken (and shown, unless there is a "show")
    cards                      three short cards, spoken and shown
    art                        three pictures, as a path, or {"file", "focus": [x, y], "width": 0 to 1} for a part of one,
                               or {"paint": "what is in it"} to have Limn paint it (add "seed": 2 for another try).
                               "look": [0.5, 0] holds on the top of it, when the black bars would cut off a head
    sub                        the line under the title, if not "For the Atari 2600"
    voice                      a voice on the Voicebox server
    music                      {"file": "take1.mp3"} from build/music/GAME, or {"genre", "about"} to compose one
                               "hush": [[20, 29]] silences it for those seconds, for a shot with music of its own,
                               and "fill": false leaves the gaps empty, for a score with a silence in it
    credit                     what generative AI models made, for the last card
    unbroken                   true shows the ten seconds before the big moment in one shot, with no zoom, for a game
                               whose moves take time to see. It uses the first three moments and the hit
    steady                     true keeps every zoom under 8%, for a game with words along the top and the bottom of its picture.
                               A number is the most it may be: 1.02 for a picture that reaches both sides
    loud                       how loud the game's own sound is under the music, if not 0.4. Mawkin has to be heard
    focus                      which part of the game's picture to keep when it is cut to a wide screen: [0.5, 1.0] is the
                               bottom, [0.5, 0.0] the top
    lines                      how many TV lines tall the game's picture is, if it draws below line 192
    moments, hit, opening      times in seconds in the robot's play, to choose the gameplay yourself
    closing                    where the long shot before the big moment starts, if it does not run straight into it
    hit_look                   how the big moment is shown: {"zoom": [3, 3.2], "focus": [0.5, 0.9]} goes in close,
                               and "strip": [0.84, 0.9] shows only that band of the picture, for one line of words
    linger                     how many seconds longer the big moment stays up, for words that take time to read. The title
                               waits for it, and is up for that much less

A trailer for one of the Cartridge Worlds has "world" and "beats" in place of "rom", "story" and "cards": see tools/world.py.

A trailer that is not for one game can leave the formula, and lay out its own film:

    shots                      every shot, as tools/trailer.py takes them. "rom", "cards" and "story" can then be left out
    say                        every spoken line: {"name": [second, "words"]}
    length, noises             how long it is, and the booms and wind under it
    also                       more cartridges to play: {"NAME": {"rom", "play", "seed"}} becomes the clip GAME-NAME/play
"""
import hashlib, json, os, pathlib, shutil, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw
import world

ROOT = pathlib.Path(__file__).resolve().parent.parent
B = ROOT / "build"
LENGTH, HIT, LEAD = 52.5, 41.25, 3.75
END = "Low drums join and build. Then huge orchestral hits, choir and brass at full power, ending on one final massive hit that rings out"


def run(*args, **more):
    subprocess.run([str(a) for a in args], check=True, cwd=ROOT, **more)


def stale(mark, *what):
    """True when these things have changed since the last run; call the returned function when remade."""
    now = hashlib.sha256(json.dumps(what, sort_keys=True).encode()).hexdigest()
    if mark.exists() and mark.read_text() == now:
        return None
    return lambda: (mark.parent.mkdir(parents=True, exist_ok=True), mark.write_text(now))


def play(name, g, folder=None):
    out, rom, how = B / "clips" / name, (ROOT / g["rom"]).resolve(), g.get("play", {})
    if how.get("steps", "").endswith(".txt"):
        how = {**how, "steps": " ".join((ROOT / "trailers" / (folder or name) / how["steps"]).read_text().split())}
    done = stale(out / ".made", hashlib.sha256(rom.read_bytes()).hexdigest(), g.get("cart"), g.get("seed", 1), how, (ROOT / "app/play.js").read_text(), (ROOT / "tools/robot.mjs").read_text())
    if done:
        run("node", B / "robot.mjs", rom, out, "--seed", g.get("seed", 1), *(["--cart", g["cart"]] if g.get("cart") else []),
            *[x for k, v in how.items() for x in (f"--{k}", v)])
        done()
    meta = json.loads((out / "play.json").read_text())
    if g.get("halves") and not meta.get("halves"):
        meta["halves"] = True
        (out / "play.json").write_text(json.dumps(meta))
    return meta


def moments(name, meta):
    """Every two and a half seconds of the robot's play, with the time under each."""
    step, across = 2.5, 6
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", B / "clips" / name / "play.mkv", "-vf", f"fps=1/{step}:start_time=0:round=up,scale=240:180",
                          "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    film = np.frombuffer(raw, np.uint8).reshape(-1, 180, 240, 3)
    sheet = Image.new("RGB", (across * 246, -(-len(film) // across) * 200))
    pen = ImageDraw.Draw(sheet)
    for i, f in enumerate(film):
        x, y = i % across * 246, i // across * 200
        sheet.paste(Image.fromarray(f), (x, y))
        pen.text((x + 4, y + 182), f"{i * step:.1f} s", fill="white", font_size=15)
    out = B / f"{name}-moments.png"
    sheet.save(out)
    print(out)


def lines(g):
    if "world" in g:
        return world.said(g)
    if "say" in g:
        return {k: words for k, (_, words) in g["say"].items()}
    said = {f"story{i}": s["say"] for i, s in enumerate(g["story"])}
    said |= {f"card{i}": c if c[-1] in ".?!" else c + "." for i, c in enumerate(g["cards"])}
    return said | {"title": g.get("say_title", g["title"]) + "."}


def voice(name, g):
    work, said = B / "make" / name, lines(g)
    out, changed = B / "voice" / name, {}
    marks = {k: stale(out / f".{k}", v, g["voice"], (ROOT / "tools/voice.py").read_text()) for k, v in said.items()}
    changed = {k: said[k] for k, m in marks.items() if m}
    if changed:
        (work / "lines.json").write_text(json.dumps({"voice": g["voice"], "lines": changed}))
        run("python3", "tools/voice.py", work / "lines.json", out)
        for k in changed:
            marks[k]()


def paint(out, i, a):
    f = out / f"painted-{i}.png"
    done = stale(out / f".painted-{i}", a["paint"], a.get("seed"))
    if done or not f.exists():
        with open(out / f"painted-{i}.log", "w") as log:
            run("limn", "generate", "-s", os.environ.get("PICTURE_SIZE", "1344x768"), "-o", f, *(["--seed", a["seed"]] if "seed" in a else []), "--", a["paint"], stdout=log, stderr=log)
        if done:
            done()
    return f


def art(name, g):
    """Cut each picture to the shape of the screen."""
    out = B / "art" / name
    out.mkdir(parents=True, exist_ok=True)
    if "world" in g:                                 # its paintings are in the worlds' own repo
        for a in world.pictures(g):
            im = Image.open(ROOT.parent / "cartridge-world" / "art-src" / f"{a.split('~')[0]}.png").convert("RGB")
            im = im.crop((8, 8, im.width - 8, im.height - 20))          # rough edges, and a scrawl in the corner
            h = min(im.height, im.width * 9 / 16)
            w, y = h * 16 / 9, (im.height - h) * g.get("crop", {}).get(a, 0.4)
            x = (im.width - w) / 2
            im.resize((1920, 1080), Image.LANCZOS, box=(x, y, x + w, y + h)).save(out / f"{a}.png")
        return
    for i, a in enumerate(g["art"]):
        a = a if isinstance(a, dict) else {"file": a}
        im = Image.open(paint(out, i, a) if "paint" in a else ROOT / a["file"]).convert("RGB")
        if "paint" in a:                             # paintings have rough edges
            im = im.crop((14, 14, im.width - 14, im.height - 14))
        w = im.width * a.get("width", 1)
        h = w * 9 / 16
        if h > im.height:
            w, h = im.height * 16 / 9, im.height
        fx, fy = a.get("focus", [0.5, 0.5])
        x, y = (im.width - w) * fx, (im.height - h) * fy
        im.crop((round(x), round(y), round(x + w), round(y + h))).resize((1920, 1080), Image.LANCZOS).save(out / f"{i}.png")


def music(name, g):
    """The score, and how far to shift it so that its biggest hit lands on ours."""
    out, m = B / "music" / name, g["music"]
    out.mkdir(parents=True, exist_ok=True)
    f = out / m.get("file", "composed.mp3")
    if "file" not in m:
        done = stale(out / ".made", m)
        if done or not f.exists():
            engine = os.environ.get("MUSIC_ENGINE", "stable-audio")
            with open(out / "composed.log", "w") as log:
                run("canturia", "topic", "-g", m["genre"], "--instrumental", "-e", engine, "-t", "56", "-o", f, "--", f"{m['about']}. {m.get('ending', END)}", stdout=log, stderr=log)
            if done:
                done()
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ac", "1", "-ar", "8000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    d = np.frombuffer(raw, np.float32)
    e = np.sqrt((d[: len(d) // 160 * 160].reshape(-1, 160) ** 2).mean(1))
    first, last = int(36 * 50), min(len(e) - 25, int(52 * 50))
    rise = [e[i:i + 25].sum() - 0.8 * e[i - 25:i].sum() for i in range(first, last)]
    hit = m.get("hit", (first + int(np.argmax(rise))) / 50)
    at, start = max(0, HIT - hit), max(0, hit - HIT)
    # If it starts late or dies away before the last card, its own quiet opening fills the gap.
    late = e[int((start + 47 - at) * 50):int((start + 51 - at) * 50)]
    fill = [[0, round(at + 1.5, 2)]] if at > 1 else []
    if m.get("fill") is False:
        fill = []
    elif len(late) < 150 or np.sqrt((late ** 2).mean()) < 0.03:
        fill.append([44.5, 8.0])
    open_from = next((i for i, v in enumerate(e) if v > 0.006), 0) / 50
    quiet = np.sqrt((e[int(open_from * 50):int(open_from * 50) + 400] ** 2).mean())
    return {"hush": m.get("hush", []), "file": f"{name}/{f.name}", "volume": m.get("volume", 1.25), "at": at, "from": start,
            "fill": fill, "fill_from": open_from, "fill_volume": round(float(np.clip(0.07 / max(quiet, 1e-4), 0.5, 6)), 2)}


def cut(name, g, meta, score):
    c = g.get("moments") or meta["clips"]
    c = (c * 11)[:11]
    hit, opening = g.get("hit", meta["marks"]["hit"]), g.get("opening", 0.5)
    show = [s.get("show", s["say"].rstrip(".")).upper() for s in g["story"]]
    film, S = f"{name}/play", []
    low = g.get("focus", [0.5, 1.0])

    def clip(at, start, **k):
        if g.get("steady") and not (at == HIT and "hit_look" in g):
            k["zoom"] = [min(z, 1.08 if g["steady"] is True else g["steady"]) for z in k.get("zoom", [1.0, 1.08])]
        S.append({"at": at, "clip": film, "from": round(start, 4), "focus": low, "sound": g.get("loud", 0.4), "zoom": [1.0, 1.08], **({"lines": g["lines"]} if "lines" in g else {}), **k})

    def still(at, n, words, **k):
        look = g["art"][n].get("look") if isinstance(g["art"][n], dict) else None
        S.append({"at": at, "art": f"{name}/{n}", "over": words, "caption": True, "size": 66, "y": 0.79, **({"focus": look} if look else {}), **k})

    def card(at, n):
        S.append({"at": at, "card": g["cards"][n].upper(), "size": 140, "in": "flash"})

    S.append({"at": 0, "card": g["maker"].upper(), "small": "PRESENTS", "size": 76, "small_size": 32, "in": "fade", "in_time": 1.0, "out": "fade"})
    clip(2.5, opening, **{"in": "fade", "zoom": [1.0, 1.0], "sound": 0.28})
    still(7.5, 0, show[0], zoom=[1.0, 1.14], **{"in": "fade", "in_time": 0.4})
    clip(12.5, c[0], sound=0.3)
    still(15, 1, show[1], zoom=[1.04, 1.18], **{"in": "fade", "in_time": 0.3})
    still(18.75, 2, show[2], zoom=[1.02, 1.16], **{"in": "fade", "in_time": 0.3})
    if g.get("unbroken"):                            # longer looks, and the last eleven seconds in one shot
        whole = {"zoom": [1.0, 1.0]}
        card(22.5, 0)
        clip(23.75, c[1], **whole)
        card(26.25, 1)
        clip(27.5, c[2], **whole)
        card(30, 2)
        clip(31.25, hit - 10, **whole)
        clip(HIT, hit, sound=1.2, **whole)
    else:
        card(22.5, 0)
        clip(23.75, c[1])
        card(26.25, 1)
        clip(27.5, c[2])
        clip(28.75, c[3], zoom=[1.1, 1.2])
        card(30, 2)
        clip(31.25, c[4])
        clip(32.5, c[5], zoom=[1.12, 1.02])
        clip(33.75, c[6])
        for i in range(4):
            clip(35 + i * 0.625, c[7 + i], zoom=[1.05, 1.12], **{"in": "flash"})
        clip(37.5, g.get("closing", hit - LEAD), zoom=[1.0, 1.25], sound=0.6, **{"in": "fade", "in_time": 0.3})
        clip(HIT, hit, **{"zoom": [1.25, 1.05], "sound": 1.2, "in": "flash", **g.get("hit_look", {})})
    name_at = 42.5 + g.get("linger", 0)
    S.append({"at": name_at, "art": f"{name}/0", "dim": 0.42, "zoom": [1.14, 1.0], "over": g["title"].upper(), "small": g.get("sub", "For the Atari 2600").upper(),
              "size": 150 if "\n" in g["title"] else 230, "small_size": 50, "in": "flash", "out": "fade"})
    S.append({"at": 47.5, "card": g.get("end", "Play it now in your browser").upper(), "small": g["address"], "size": 60, "small_size": 46,
              "in": "fade", "in_time": 0.4, "out": "fade", "out_time": 0.9,
              "foot": "Game footage recorded from the cartridge\n" + g["credit"]})
    at = {"story0": 8.1, "story1": 15.5, "story2": 19.2, "card0": 22.6, "card1": 26.35, "card2": 30.1, "title": round(name_at + 0.3, 2)}
    return {"title": g["title"], "length": LENGTH, "music": score, "voice_at": [[t, f"{name}/{k}"] for k, t in at.items()],
            "noises": [{"kind": "wind", "at": 0, "for": 23, "volume": 0.4}, {"kind": "boom", "at": 22.5, "volume": 0.6}, {"kind": "boom", "at": HIT, "volume": 0.9},
                       {"kind": "boom", "at": name_at, "volume": 0.9}, {"kind": "wind", "at": 45.5, "for": 7, "volume": 0.3}], "shots": S}, at


def seconds(f):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(f)], capture_output=True, text=True).stdout)


def captions(name, g, at):
    stamp = lambda t: f"00:{int(t // 60):02d}:{t % 60:06.3f}"
    said, starts, rows = {**(world.shown(g) if "world" in g else lines(g)), "title": g.get("name", g["title"]).replace("\n", " ")}, sorted(at.values()), ["WEBVTT", ""]     # as it is spelled, not as it is said
    for k, t in at.items():
        until = min([t + seconds(B / "voice" / name / f"{k}.wav") - 0.3] + [s - 0.05 for s in starts if s > t])
        rows += [f"{stamp(t)} --> {stamp(until)}", said[k], ""]
    (B / f"{name}.vtt").write_text("\n".join(rows))


def one(name, flags):
    g = json.loads((ROOT / "trailers" / name / "game.json").read_text())
    g["voice"] = flags.get("--voice", g.get("voice", "am_adam"))
    if new := flags.get("--new"):
        old = {"play": B / "clips", "voice": B / "voice", "music": B / "music"}[new] / name
        for m in old.glob(".*"):
            if not m.name.startswith("._"):
                m.unlink()
    meta = play(name, g) if "rom" in g else {}
    for k, more in g.get("also", {}).items():
        play(f"{name}-{k}", more, name)
    if "--moments" in flags:
        return moments(name, meta)
    work = B / "make" / name
    work.mkdir(parents=True, exist_ok=True)
    art(name, g)
    score = music(name, g)
    if "--parts" in flags:
        return
    voice(name, g)
    if "world" in g:
        shots, at, noises = world.cut(name, g, {k: seconds(B / "voice" / name / f"{k}.wav") - 0.5 for k in lines(g)})     # half a second of quiet is added to each
        spec = {"title": g["title"], "length": world.LENGTH, "music": score, "voice_at": [[t, f"{name}/{k}"] for k, t in at.items()], "noises": noises, "shots": shots}
    elif "shots" in g:
        at = {k: t for k, (t, _) in g["say"].items()}
        spec = {"title": g["title"], "length": g["length"], "music": score, "voice_at": [[t, f"{name}/{k}"] for k, t in at.items()], "noises": g["noises"], "shots": g["shots"]}
    else:
        spec, at = cut(name, g, meta, score)
    (work / "trailer.json").write_text(json.dumps(spec, indent=1))
    run("python3", "tools/trailer.py", work / "trailer.json", *(["--draft"] if "--draft" in flags else []))
    captions(name, g, at)


def main():
    flags, names, args = {}, [], sys.argv[1:]
    while args:
        a = args.pop(0)
        if a in ("--voice", "--new"):
            flags[a] = args.pop(0)
        elif a.startswith("--"):
            flags[a] = True
        else:
            names.append(a)
    if not names:
        sys.exit(__doc__)
    B.mkdir(exist_ok=True)
    run("npx", "esbuild", "tools/robot.mjs", "--bundle", "--platform=node", "--format=esm", "--log-level=warning", f"--outfile={B / 'robot.mjs'}",
        "--banner:js=import{createRequire}from'module';const require=createRequire(import.meta.url);")
    for n in names:
        one(n, flags)


main()
