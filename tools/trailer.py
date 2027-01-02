"""Make the trailer described in a trailer.json.

    python3 tools/trailer.py trailers/last-spur/trailer.json [--draft]

Reads clips, paintings, voice and music from build/, writes the finished MP4 to
build/. --draft makes a small, quick one. Shots are rendered side by side, and a shot
that has not changed since the last run is used again.

Each shot runs from its "at" time to the next shot's. Kinds:
  {"at": 0, "card": "BIG WORDS", "small": "a line under them"}
  {"at": 3, "clip": "ride", "from": 1.5}              gameplay, from 1.5 s into the clip
  {"at": 3, "clip": "duel", "sync": ["shot", 4.2]}    gameplay, its "shot" mark at 4.2 s
  {"at": 6, "art": "rider"}                           a painting
  {"at": 9, "film": "cartwright/walls"}               a full-screen recording of a program, shown as it is
Extras: "zoom": [1, 1.1] ("glide": true starts and stops it gently), "focus": [0.5, 0.5], "in"/"out": "fade" or "flash",
"over": words on top of a clip or painting, "bars": false to fill the screen with a painting, "sound": loudness of a clip's own sound,
"hush" in the music: [[20, 29]] silences the score for those seconds.
"strip": [0.84, 0.9]: only that band of a clip, from the top of its picture, as wide as the screen. "zoom" has to be 1.34 or more.
"follow": [66, 72, 200]: the camera keeps whatever is that colour in the middle of a clip, as far as the picture goes.
"hear": ["cartwright-tune/play", 0]: another clip's sound under this shot, from that second.
"""
import concurrent.futures as cf
import hashlib, json, os, pathlib, re, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
B = ROOT / "build"
FPS = 60
DRAFT = "--draft" in sys.argv
W, H = (960, 540) if DRAFT else (1920, 1080)
K = H / 1080
FONT = "/System/Library/Fonts/Supplemental/Copperplate.ttc"
GOLD, PALE = (244, 196, 98), (236, 226, 208)
LINES = 192                                   # TV lines shown of each game picture, unless the shot says otherwise


SHADE = Image.fromarray((np.clip((np.linspace(0, 1, H)[:, None] - 0.5) / 0.35, 0, 1) * np.full((1, W), 190)).astype(np.uint8))


def text(words, size, colour, spacing=0.12):
    """One or more lines of spaced capitals, centred, on a clear background."""
    font = ImageFont.truetype(FONT, int(size * K), index=2)
    rows = []
    for row in words.split("\n"):
        gap = size * K * spacing
        width = sum(font.getlength(c) + gap for c in row) - gap
        im = Image.new("RGBA", (int(width) + 8, int(size * K * 1.25)), (0, 0, 0, 0))
        d, x = ImageDraw.Draw(im), 4
        for c in row:
            d.text((x, 0), c, font=font, fill=colour + (255,))
            x += font.getlength(c) + gap
        rows.append(im)
    out = Image.new("RGBA", (max(r.width for r in rows), sum(r.height for r in rows)), (0, 0, 0, 0))
    y = 0
    for r in rows:
        out.paste(r, ((out.width - r.width) // 2, y))
        y += r.height
    return out


def words_layer(shot):
    """The shot's words with a soft glow, on a clear full-size layer."""
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    big = shot.get("card") or shot.get("over")
    if big:
        size = shot.get("size", 118)
        colour = PALE if shot.get("caption") else GOLD
        if shot.get("caption") and len(big) > 34 and "\n" not in big:    # two lines, broken near the middle
            gaps = [i for i, c in enumerate(big) if c == " "]
            i = min(gaps, key=lambda i: abs(i - len(big) / 2))
            big = big[:i] + "\n" + big[i + 1:]
        t = text(big, size, colour, 0.06 if shot.get("caption") else 0.12)
        if t.width > W * 0.88:
            t = text(big, size * W * 0.88 / t.width, colour)
        y = int(H * shot.get("y", 0.5)) - t.height // 2 - (int(34 * K) if shot.get("small") else 0)
        layer.alpha_composite(t, ((W - t.width) // 2, y))
        if shot.get("small"):
            s = text(shot["small"], shot.get("small_size", 38), PALE, 0.18)
            layer.alpha_composite(s, ((W - s.width) // 2, y + t.height + int(22 * K)))
    if shot.get("foot"):
        f = text(shot["foot"], 30, (165, 154, 138), 0.05)
        layer.alpha_composite(f, ((W - f.width) // 2, H - f.height - int(70 * K)))
    glow = layer.filter(ImageFilter.GaussianBlur(16 * K))
    shade = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    shade.putalpha(glow.getchannel("A").point(lambda a: min(255, int(a * 2.2))))
    if "card" in shot:
        return Image.alpha_composite(glow, layer)
    return Image.alpha_composite(shade, layer)   # dark halo, so words read over a picture


def window(p, zoom, focus, w, h, glide=False):
    """The part of a w by h picture seen at time p (0 to 1) of a slow push."""
    z = zoom[0] * (zoom[1] / zoom[0]) ** (p * p * (3 - 2 * p)) if glide else zoom[0] + (zoom[1] - zoom[0]) * p
    bw, bh = w / z, h / z
    x, y = (w - bw) * focus[0], (h - bh) * focus[1]
    return (x, y, x + bw, y + bh)


def follow(film, colour):
    """Where the thing of one colour is in each frame, as parts of the picture, smoothed over half a second."""
    at, last = [], None
    for picture in film:
        y, x = np.nonzero((np.abs(picture.astype(int) - colour) < 6).all(-1))
        last = ((x.mean() + 0.5) / film.shape[2], (y.mean() + 0.5) / film.shape[1]) if len(x) else last
        at.append(last)
    first = next((a for a in at if a), (0.5, 0.5))
    path = np.array([a or first for a in at])
    bell = np.hanning(FPS // 2 + 1)
    side = len(bell) // 2
    wide = np.pad(path, ((side, side), (0, 0)), mode="edge")
    return np.stack([np.convolve(wide[:, k], bell / bell.sum(), "valid") for k in (0, 1)], 1)


def centred(p, zoom, middle, w, h, glide=False):
    """The same slow push, with one point in the middle of what is seen."""
    x, y, x2, y2 = window(p, zoom, (0, 0), w, h, glide)
    x, y = (min(max(m * size - s / 2, 0), size - s) for m, s, size in ((middle[0], x2 - x, w), (middle[1], y2 - y, h)))
    return (x, y, x + x2, y + y2)


def clip_frames(shot, n):
    meta = json.loads((B / "clips" / f"{shot['clip']}.json").read_text())
    w, h = meta["width"], meta["height"]
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{shot['from']:.4f}", "-i", B / "clips" / f"{shot['clip']}.mkv",
                          "-frames:v", str(n + 1), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    film = np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3)[:, :shot.get("lines", LINES)]
    if meta.get("halves") and len(film) > 1:         # half the picture on each frame: join them, as a television's glow does
        film = np.concatenate([np.maximum(film[:-1], film[1:]), np.maximum(film[-2:-1], film[-1:])])
    return film


def render(job):
    i, shot, done = job
    out = done.with_suffix(f".{os.getpid()}.part.mp4")   # another trailer may be making the same shot
    n = shot["frames"]
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
                           "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "15", "-pix_fmt", "yuv420p", out], stdin=subprocess.PIPE)
    zoom, focus = shot.get("zoom", [1.0, 1.07]), shot.get("focus", [0.5, 0.5])
    words = words_layer(shot) if any(k in shot for k in ("card", "over", "foot")) else None
    if "clip" in shot:
        film = clip_frames(shot, n)
        path = follow(film, shot["follow"]) if "follow" in shot else None
    elif "film" in shot:
        reel = subprocess.Popen(["ffmpeg", "-v", "error", "-ss", f"{shot.get('from', 0):.4f}", "-i", B / "clips" / f"{shot['film']}.mkv", "-frames:v", str(n),
                                 "-vf", f"scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    elif "art" in shot:
        art = Image.open(B / "art" / f"{shot['art']}.png").convert("RGB")
        trim = 14                                    # paintings have rough edges
        art = art.crop((trim, trim, art.width - trim, art.height - trim))
        bar = 0 if shot.get("bars") is False else int(H * 0.115)
        dim = shot.get("dim", 1.0)
    for f in range(n):
        p = f / max(1, n - 1)
        if "clip" in shot:
            small = Image.fromarray(film[min(f, len(film) - 1)])
            back = small.resize((20, 12), Image.BOX).resize((W, H), Image.BICUBIC).point(lambda v: v * 0.38)
            pw = H * 4 // 3
            tall = small.resize((1440, small.height * 6), Image.NEAREST)
            if "strip" in shot:                          # one line of words, across the whole screen, and black round it
                top, foot = (v * tall.height for v in shot["strip"])
                z = zoom[0] + (zoom[1] - zoom[0]) * p
                wide, high = W / (pw * z) * 1440, round((foot - top) / tall.height * H * z)
                line = tall.resize((W, high), Image.BILINEAR, box=((1440 - wide) * focus[0], top, (1440 - wide) * focus[0] + wide, foot))
                back = Image.new("RGB", (W, H))
                back.paste(line, (0, (H - high) // 2))
            else:
                seen = (window(p, zoom, focus, 1440, tall.height, shot.get("glide")) if path is None else
                        centred(p, zoom, path[min(f, len(path) - 1)], 1440, tall.height, shot.get("glide")))
                game = tall.resize((pw, H), Image.BILINEAR, box=seen)
                back.paste(game, ((W - pw) // 2, 0))
            frame = back
        elif "film" in shot:
            if len(raw := reel.stdout.read(W * H * 3)) == W * H * 3:      # the last picture is held if the film is short
                still = Image.frombytes("RGB", (W, H), raw)
            frame = still.copy()
        elif "art" in shot:
            frame = art.resize((W, H), Image.BICUBIC, box=window(p, zoom, focus, art.width, art.height, shot.get("glide")))
            if dim < 1:
                frame = frame.point(lambda v: v * dim)
            if shot.get("caption"):                  # darker towards the bottom, so the words read
                frame.paste((0, 0, 0), (0, 0), SHADE)
            if bar:
                frame.paste((0, 0, 0), (0, 0, W, bar))
                frame.paste((0, 0, 0), (0, H - bar, W, H))
        else:
            frame = Image.new("RGB", (W, H), (0, 0, 0))
        if words:
            if "card" in shot:                       # cards grow slowly towards you
                z = 1.0 + 0.05 * p
                layer = words.resize((W, H), Image.BILINEAR, box=window(1, [1, z], [0.5, 0.5], W, H))
            else:
                layer = words
            frame.paste(layer, (0, 0), layer)
        t, left = f / FPS, (n - 1 - f) / FPS
        level, white = 1.0, 0.0
        if shot.get("in") == "fade":
            level = min(level, t / shot.get("in_time", 0.6))
        if shot.get("in") == "flash":
            white = max(0.0, 1 - t / 0.28) ** 2 * 0.85
        if shot.get("out") == "fade":
            level = min(level, left / shot.get("out_time", 0.6))
        if level < 1 or white > 0:
            frame = frame.point(lambda v: v * level + (255 - v * level) * white)
        ff.stdin.write(frame.tobytes())
    ff.stdin.close()
    if ff.wait():
        raise SystemExit(f"shot {i} failed")
    out.rename(done)
    return i


def sound(spec, shots, total, out):
    """Mix music, voice, the game's own sound, and the extra noises."""
    inputs, parts, voices, beds = [], [], [], []

    def add(args, chain, group):
        inputs.extend(args)
        name = f"a{len(parts)}"
        parts.append(f"[{len(parts)}:a]aresample=48000,aformat=channel_layouts=stereo,{chain}[{name}]")
        group.append(f"[{name}]")

    m = spec["music"]
    add(["-ss", str(m.get("from", 0)), "-i", B / "music" / m["file"]], f"volume={m.get('volume', 0.9)},adelay={int(m.get('at', 0) * 1000)}:all=1"
        + "".join(f",volume='1-min(1,max(0,min((t-{a})/0.25,({b}-t)/0.25)))':eval=frame" for a, b in m.get("hush", [])), beds)
    for at, d in m.get("fill", []):                  # the quiet opening again, under a gap
        add(["-ss", str(m["fill_from"]), "-t", str(d), "-i", B / "music" / m["file"]],
            f"volume={m['fill_volume']},afade=t=in:d=1.5,afade=t=out:st={max(0, d - 2)}:d=2,adelay={int(at * 1000)}:all=1", beds)
    for s in shots:
        if "clip" in s and s.get("sound", 0.5) > 0:
            d = s["frames"] / FPS
            add(["-ss", f"{s['from']:.4f}", "-t", f"{d:.4f}", "-i", B / "clips" / f"{s['clip']}.wav"],
                f"lowpass=f=9000,volume={s.get('sound', 0.5)},afade=t=in:d=0.02,afade=t=out:st={max(0, d - 0.12):.3f}:d=0.12,"
                f"adelay={int(s['at'] * 1000)}:all=1", beds)
    for s in shots:
        if "hear" in s:
            d, (name, start) = s["frames"] / FPS, s["hear"]
            add(["-ss", f"{start:.4f}", "-t", f"{d:.4f}", "-i", B / "clips" / f"{name}.wav"],
                f"lowpass=f=9000,volume={s.get('sound', 0.5)},afade=t=out:st={max(0, d - 0.12):.3f}:d=0.12,adelay={int(s['at'] * 1000)}:all=1", beds)
    for at, name in spec["voice_at"]:
        add(["-i", B / "voice" / f"{name}.wav"], f"volume=1.25,adelay={int(at * 1000)}:all=1", voices)
    for e in spec.get("noises", []):
        at = int(e["at"] * 1000)
        if e["kind"] == "wind":
            add(["-f", "lavfi", "-t", str(e["for"]), "-i", "anoisesrc=color=brown:amplitude=0.6:seed=4"],
                f"bandpass=f=420:w=380,tremolo=f=0.13:d=0.7,volume={e.get('volume', 0.5)},afade=t=in:d=2,"
                f"afade=t=out:st={e['for'] - 3}:d=3,adelay={at}:all=1", beds)
        elif e["kind"] == "boom":
            add(["-f", "lavfi", "-t", "3", "-i", "aevalsrc='sin(2*PI*(38*t+9*(1-exp(-7*t))))*exp(-1.6*t)':s=48000"],
                f"volume={e.get('volume', 0.9)},adelay={at}:all=1", beds)
        elif e["kind"] == "blip":                   # a square wave, as the console makes
            add(["-f", "lavfi", "-t", "0.16", "-i", f"aevalsrc='(2*gt(sin(2*PI*{e['hz']}*t),0)-1)*exp(-18*t)':s=48000"],
                f"lowpass=f=6000,aecho=0.8:0.5:90|180:0.3|0.15,volume={e.get('volume', 0.12)},adelay={at}:all=1", beds)
        elif e["kind"] == "clicks":                 # a telegraph sounder: clack down, click up
            hits = "+".join(f"between(t,{c:.3f},{c + 0.03:.3f})*exp(-160*(t-{c:.3f}))*(sin(2*PI*2300*t)+sin(2*PI*3710*t)+0.6*sin(2*PI*950*t))"
                            for a, long in e["taps"] for c in (a, a + (0.24 if long else 0.09)))
            add(["-f", "lavfi", "-t", "4", "-i", f"aevalsrc='{hits}':s=48000"],
                f"aecho=0.8:0.6:38|90:0.25|0.12,volume={e.get('volume', 0.5)},adelay={at}:all=1", beds)
    graph = ";".join(parts)
    graph += f";{''.join(voices)}amix=inputs={len(voices)}:normalize=0,apad=whole_dur={total},atrim=0:{total},asplit[v][key]"
    graph += f";{''.join(beds)}amix=inputs={len(beds)}:normalize=0,apad=whole_dur={total},atrim=0:{total}[bed]"
    graph += ";[bed][key]sidechaincompress=threshold=0.04:ratio=5:attack=40:release=450[low]"
    graph += f";[low][v]amix=inputs=2:normalize=0,afade=t=out:st={total - 1.2}:d=1.2[out]"
    subprocess.run(["ffmpeg", "-v", "error", "-y", *map(str, inputs), "-filter_complex", graph, "-map", "[out]", "-ar", "48000",
                    "-c:a", "pcm_f32le", out], check=True)


def lift(mix):
    """One steady gain that brings the whole mix to -15 LUFS, so quiet parts stay quiet."""
    said = subprocess.run(["ffmpeg", "-i", mix, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    return -15 - float(re.findall(r"I:\s+(-?[\d.]+) LUFS", said)[-1])


def main():
    path = pathlib.Path(sys.argv[1])
    spec = json.loads(path.read_text())
    shots, total = spec["shots"], spec["length"]
    work = B / "shots"
    work.mkdir(exist_ok=True)
    out = path.parent.name                         # several trailers can be made at once
    for a, b in zip(shots, shots[1:] + [{"at": total}]):
        a["frames"] = round(b["at"] * FPS) - round(a["at"] * FPS)
        if "clip" in a:
            meta = json.loads((B / "clips" / f"{a['clip']}.json").read_text())
            if "sync" in a:
                mark, when = a["sync"]
                a["from"] = meta["marks"][mark] - (when - a["at"])
            a.setdefault("from", 0)
            need = a["from"] + a["frames"] / FPS
            if a["from"] < 0 or need > meta["frames"] / FPS + 0.02:
                print(f"note: {a['clip']} at {a['at']} runs {a['from']:.2f} to {need:.2f} s, but the clip is {meta['frames'] / FPS:.2f} s long")
                a["from"] = max(0, a["from"])
    code = pathlib.Path(__file__).read_text().split("\ndef sound(")[0].encode()
    jobs, files = [], []
    for i, s in enumerate(shots):
        look = {k: v for k, v in s.items() if k not in ("at", "sound", "sync", "hear")}
        source = B / "clips" / f"{s.get('clip') or s['film']}.mkv" if "clip" in s or "film" in s else B / "art" / f"{s['art']}.png" if "art" in s else None
        seen = hashlib.sha256(code + json.dumps([look, W, H]).encode() + (source.read_bytes() if source else b"")).hexdigest()[:16]
        files.append(work / f"{seen}.mp4")
        if not files[-1].exists():
            jobs.append((i, s, files[-1]))
    print(f"{len(jobs)} of {len(shots)} shots to render")
    with cf.ProcessPoolExecutor(6) as pool:
        for _ in pool.map(render, sorted(jobs, key=lambda j: -j[1]["frames"])):
            pass
    sound(spec, shots, total, work / f"{out}-mix.wav")
    (work / f"{out}-list.txt").write_text("".join(f"file '{f.name}'\n" for f in files))
    film = B / f"{path.parent.name}{'-draft' if DRAFT else ''}.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-i", work / f"{out}-list.txt", "-i", work / f"{out}-mix.wav", "-c:v", "copy",
                    "-af", f"volume={lift(work / (out + '-mix.wav')):.2f}dB,alimiter=limit=0.84:level=false", "-ar", "48000", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", film], check=True)
    print(film)


if __name__ == "__main__":
    main()
