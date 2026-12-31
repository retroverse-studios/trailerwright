"""Join the score of the Hands-on Labs trailer from its two halves, and make its clock.

    python3 tools/plans/hands-on-labs-score.py

build/music/hands-on-labs/curious1.mp3 plays under the questions, and nearly stops each time there is something to guess, so
that the clock is heard. The clock has the last three seconds to itself and stops at 40.5. road2.mp3 comes in at 41.25 on its
own first swell. The clock is made here, from noise and sine waves, and at the very end it is the ant's feet.

The words both halves were composed from are in trailers/hands-on-labs/game.json, under "composed".
"""
import pathlib, subprocess
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
M, R, LONG = ROOT / "build/music/hands-on-labs", 48000, 56
IN, OUT, FROM, STOP, ROAD, SWELL = 4.2, 37.35, 5.0, 40.5, 41.25, 2.0        # FROM and SWELL are seconds into the two recordings
GUESS = [(12.9, 14.0), (31.6, 32.5)]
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


def tick(tock=False, last=0.02):
    t = np.arange(round(0.25 * R)) / R
    p = 1450 if tock else 1900
    wood = np.sin(2 * np.pi * p * t) * np.exp(-t / last) + 0.5 * np.sin(2 * np.pi * p * 2.71 * t) * np.exp(-t / (last * 0.6))
    body = 0.35 * np.sin(2 * np.pi * p / 6 * t) * np.exp(-t / 0.035)
    noise = np.random.default_rng(tock).normal(0, 1, len(t)) * np.exp(-t / 0.0016)
    return (wood + body + noise) * np.minimum(1, t / 0.0003) * 0.3


def clock(a, b, loud):
    n = int(np.ceil(a * 2))
    while n / 2 < b:
        put(tick(n % 2 == 1), n / 2, loud(n / 2) if callable(loud) else loud)
        n += 1


m = load("curious1.mp3")[round(FROM * R):round((FROM + OUT - IN + 0.6) * R)]
t = IN + np.arange(len(m)) / R
dB = np.interp(t, [IN, 20, 30, OUT], [10, 5, 3, -1])
for a, b in GUESS:
    dB += np.interp(t, [a - 0.25, a, b - 0.02, b], [0, -20, -20, 0])
put(m * (10 ** (dB / 20) * np.interp(t, [IN, IN + 0.4, OUT, OUT + 0.6], [0, 1, 1, 0]))[:, None], IN)

clock(0.5, IN, 0.5)
for a, b in GUESS:
    clock(a, b, 0.7)
clock(OUT + 0.1, STOP - 0.01, lambda s: 0.5 + 0.12 * (s - OUT))

r = load("road2.mp3")[round(SWELL * R):]
v = np.arange(len(r)) / R
put(r * (np.minimum(1, v / 0.004) * np.interp(v, [0, 1.2, 7.6, 8.6], [1.5, 1.25, 1.2, 0]))[:, None], ROAD)
for i in range(16):                                                         # small quick feet, going away
    put(tick(i % 2 == 1, 0.008), 50.75 + i * 0.105, 0.26 * 0.87 ** i)

out = np.tanh(out * 0.95 / max(1, np.abs(out).max()))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(R), "-ac", "2", "-i", "-", M / "score.wav"], input=out.astype(np.float32).tobytes(), check=True)
print(M / "score.wav")
