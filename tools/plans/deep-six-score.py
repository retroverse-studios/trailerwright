"""Join the score of The Deep Six's series trailer from its two halves and the cartridge's ping.

    python3 tools/plans/deep-six-score.py

build/music/deep-six/dark1.mp3 grows from almost nothing for 36 seconds, in D minor. It is cut dead at
40.5. bright1.mp3 comes in on its own biggest rise at 41.25, raised a tone, so that the same note is now
the home of a major key. The pings are the ones the Soundings cartridge makes as it is switched on, in a
large room; the last one is lower, further off and nobody's.

The words both halves were composed from are in trailers/deep-six/game.json, under "composed".
"""
import pathlib, subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
M, PING = ROOT / "build/music/deep-six", ROOT / "build/clips/deep-six-soundings/play.wav"
STOP, SKY, TONE = 40.5, 41.25, 2 ** (2 / 12)
DARK_ENDS, RISE = 35.95, 3.9                    # seconds in each half
ROOM = "aecho=0.8:0.7:180|390|720|1150:0.5|0.38|0.26|0.16"

start = STOP - DARK_ENDS
parts = [
    f"[0:a]atrim=0:{DARK_ENDS},afade=t=out:st={DARK_ENDS - 0.04}:d=0.04,aresample=48000,aformat=channel_layouts=stereo,adelay={int(start * 1000)}:all=1[dark]",
    f"[1:a]atrim=start={RISE},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,asetrate={round(48000 * TONE)},aresample=48000,atempo={1 / TONE:.5f},"
    f"afade=t=in:d=0.01,afade=t=out:st=6.4:d=1.2,volume=3dB,adelay={int(SKY * 1000)}:all=1[sky]",
]
for i, (at, loud, more) in enumerate([(0.7, 0.32, ""), (48.7, 0.32, ""), (50.0, 0.22, "asetrate=36000,aresample=48000,lowpass=f=900,")]):
    parts.append(f"[2:a]atrim=0:0.52,afade=t=out:st=0.47:d=0.05,aresample=48000,aformat=channel_layouts=stereo,{more}apad=pad_dur=2,lowpass=f=2600,{ROOM},volume={loud},"
                 f"adelay={int(at * 1000)}:all=1[p{i}]")
graph = ";".join(parts) + ";[dark][sky][p0][p1][p2]amix=inputs=5:normalize=0,apad=whole_dur=56,atrim=0:56,alimiter=limit=0.95:level=false[out]"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", M / "dark1.mp3", "-i", M / "bright1.mp3", "-i", PING, "-filter_complex", graph, "-map", "[out]",
                "-ar", "48000", M / "score.wav"], check=True)
print(M / "score.wav")
