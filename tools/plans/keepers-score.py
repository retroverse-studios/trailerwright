"""Join the score of the Keepers trailer from its two halves, and make its two small sounds.

    python3 tools/plans/keepers-score.py

build/music/keepers/tend2.mp3 plays from the first picture. It is fullest when the arcade is, and has nearly gone when the
crowds have. Then nothing but a light switch, at 40.55, and open2.mp3 comes in at 41.25. The bell over a shop door rings
before the last words. The switch and the bell are made here, from noise and sine waves.

The words both halves were composed from are in trailers/keepers/game.json, under "composed".
"""
import pathlib, subprocess
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
M, R, LONG = ROOT / "build/music/keepers", 48000, 57
IN, OUT, BACK, SWITCH, BELL = 1.9, 39.0, 41.25, 40.55, 49.55
out = np.zeros((LONG * R, 2))


def load(name):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", M / name, "-ac", "2", "-ar", str(R), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float)


def put(sound, at, loud=1.0):
    if sound.ndim == 1:
        sound = np.stack([sound, sound], 1)
    i = round(at * R)
    n = min(len(sound), len(out) - i)
    out[i:i + n] += sound[:n] * loud


m = load("tend2.mp3")[:round((OUT - IN + 0.8) * R)]
t = IN + np.arange(len(m)) / R
dB = np.interp(t, [IN, 12, 24, 30, 35, OUT], [4, 3, 1, 0, 1, -2])
put(m * (10 ** (dB / 20) * np.interp(t, [IN, IN + 0.3, OUT - 0.6, OUT + 0.8], [0, 1, 1, 0]))[:, None], IN)

t = np.arange(round(0.2 * R)) / R
for at, loud in ((0, 0.5), (0.035, 1.0)):                                   # the switch: the lever, then the snap
    snap = np.random.default_rng(round(at * 1000)).normal(0, 1, len(t)) * np.exp(-t / 0.0025) + 0.8 * np.sin(2 * np.pi * 320 * t) * np.exp(-t / 0.018)
    put(snap * 0.32 * loud, SWITCH + at)

r = load("open2.mp3")
v = np.arange(len(r)) / R
put(r * (np.minimum(1, v / 0.004) * np.interp(v, [0, 0.6, 1.5, 9.6, 11], [2.0, 1.6, 1.3, 1.25, 0]))[:, None], BACK)

t = np.arange(round(2.5 * R)) / R
for at, loud in ((0, 1.0), (0.13, 0.7), (0.31, 0.45)):                      # the bell, swinging on its spring
    ring = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in ((2093, 1, 0.7), (4186 * 1.01, 0.5, 0.4), (6010, 0.35, 0.25), (8720, 0.2, 0.12)))
    put(ring * np.minimum(1, t / 0.001) * 0.11 * loud, BELL + at)

out = np.tanh(out * 0.95 / max(1, np.abs(out).max()))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(R), "-ac", "2", "-i", "-", M / "score.wav"], input=out.astype(np.float32).tobytes(), check=True)
print(M / "score.wav")
