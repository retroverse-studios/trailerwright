"""Voice the narration in trailer.json on a Voicebox server, one WAV per line.

    python3 tools/voice.py trailers/last-spur/trailer.json build/voice [--voice bm_lewis]

Reads VOICEBOX_URL and VOICE_TOKEN from the environment or .env. Uses a voice
profile that is already on the server; it makes and changes nothing there.
Then each line is lowered and given a big room, for the trailer sound.
"""
import json, os, pathlib, subprocess, sys, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
if (ROOT / ".env").exists():
    for line in (ROOT / ".env").read_text().splitlines():
        if "=" in line and not line.startswith("#"):
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip())

# Down in pitch by about three semitones, a little slower, warm, close, then a hall.
BIG = ("asetrate=24000*0.86,aresample=48000,atempo=1.04,highpass=f=60,"
       "bass=g=6:f=130,treble=g=2:f=4500,acompressor=threshold=-22dB:ratio=4:attack=8:release=180:makeup=6dB,"
       "aecho=0.9:0.5:55|110|190:0.22|0.15|0.09,apad=pad_dur=0.5,loudnorm=I=-15:TP=-1.5:LRA=7")


def call(method, path, body=None):
    headers = {"Accept": "application/json", "Content-Type": "application/json"}
    if os.environ.get("VOICE_TOKEN"):
        headers["Authorization"] = "Bearer " + os.environ["VOICE_TOKEN"]
    data = json.dumps(body).encode() if body is not None else None
    url = os.environ["VOICEBOX_URL"].rstrip("/") + path
    return urllib.request.urlopen(urllib.request.Request(url, data, headers, method=method), timeout=300)


def main():
    spec = json.loads(pathlib.Path(sys.argv[1]).read_text())
    out = pathlib.Path(sys.argv[2])
    voice = sys.argv[sys.argv.index("--voice") + 1] if "--voice" in sys.argv else spec["voice"]
    out.mkdir(parents=True, exist_ok=True)
    listed = json.load(call("GET", "/profiles"))
    listed = listed if isinstance(listed, list) else listed["profiles"]
    profile = next((p for p in listed if p.get("preset_voice_id") == voice), None)
    if not profile:
        sys.exit(f"No profile with voice {voice} on the server.")
    for name, text in spec["lines"].items():
        job = json.load(call("POST", "/generate", {"profile_id": profile["id"], "text": text, "language": "en",
                                                   "engine": "kokoro", "normalize": True}))
        if job.get("status") != "completed":
            with call("GET", f"/generate/{job['id']}/status") as r:
                for raw in r:
                    line = raw.decode().strip()
                    if line.startswith("data:"):
                        event = json.loads(line[5:])
                        if event.get("status") in ("failed", "error", "cancelled"):
                            sys.exit(f"{name}: {event}")
                        if event.get("status") == "completed":
                            break
        raw_file = out / f"{name}-raw.wav"
        raw_file.write_bytes(call("GET", f"/audio/{job['id']}").read())
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw_file, "-af", BIG, "-ar", "48000", out / f"{name}.wav"], check=True)
        secs = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out / f"{name}.wav"],
                              capture_output=True, text=True).stdout.strip()
        print(f"{name}: {float(secs):.1f} s  {text}")


main()
