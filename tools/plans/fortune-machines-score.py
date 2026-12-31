"""Join the score of the Fortune Machines trailer from its two halves, and make its switch, its hum and its coin.

    python3 tools/plans/fortune-machines-score.py

build/music/fortune-machines/solemn1.mp3 is an organ and a choir in G minor. It is played louder as it goes, and is cut dead
at 40.5. lights1.mp3 comes in on its first beat at 41.25, in G major, and its last chord has died away by 50, when the last
machine speaks. The switch, the hum and the coin are made here, from sine waves and noise.

The words both halves were composed from are in trailers/fortune-machines/game.json, under "composed".
"""
import pathlib, subprocess
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
M, R, LONG = ROOT / "build/music/fortune-machines", 48000, 57
STOP, LIGHTS, SOLEMN, FIRST_BEAT = 40.5, 41.25, 35.0, 0.23      # seconds; the last two are in the two recordings
rnd, out = np.random.default_rng(7), np.zeros((LONG * R, 2))


def load(name):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", M / name, "-ac", "2", "-ar", str(R), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float)


def put(sound, at, loud=1.0, side=0.0):
    if sound.ndim == 1:
        sound = np.stack([sound * (1 - max(0, side)), sound * (1 + min(0, side))], 1)
    i = round(at * R)
    out[i:i + len(sound)] += sound * loud


def clink(pitch, last, seed):
    """A coin struck once: high partials that are not in tune with each other, and a click."""
    t, rs = np.arange(round(last * 5 * R)) / R, np.random.default_rng(seed)
    a = sum(g * np.sin(2 * np.pi * pitch * k * t + rs.uniform(0, 6)) * np.exp(-t / (last / k ** 0.6)) for k, g in ((1, 0.7), (1.52, 0.8), (2.31, 0.6), (2.87, 0.45), (3.9, 0.3)))
    click = rs.normal(0, 1, len(t)) * np.exp(-t / 0.0015)
    return (a + click * 0.7) * np.minimum(1, t / 0.0004) * 0.3


def thud(pitch, last):
    t = np.arange(round(last * 6 * R)) / R
    return (np.sin(2 * np.pi * pitch * t * (1 + 0.6 * np.exp(-t / 0.02))) + rnd.normal(0, 0.5, len(t)) * np.exp(-t / 0.006)) * np.exp(-t / last)


def room(x, wet=0.3):
    """A large empty hall."""
    y = np.concatenate([x, np.zeros(R)])
    for d, g in ((0.043, 0.6), (0.071, 0.5), (0.113, 0.42), (0.187, 0.34), (0.29, 0.24), (0.43, 0.15)):
        n = round(d * R)
        y[n:n + len(x)] += x * g * wet
    return y


# a heavy switch, and the hum of a building at night
put(room(thud(70, 0.09)), 0.55, 0.5); put(room(clink(900, 0.03, 1)), 0.56, 0.3)
t = np.arange(8 * R) / R
hum = sum(g * np.sin(2 * np.pi * f * t) for f, g in ((50, 0.5), (100, 1.0), (150, 0.3), (200, 0.35), (300, 0.12)))
put(hum * np.clip((t - 0.1) / 0.6, 0, 1) * np.clip((8 - t) / 3, 0, 1), 0.6, 0.045)

# the coin goes in, runs down inside, and lands on something heavy
for at, pitch, last, loud in ((9.72, 2900, 0.16, 0.8), (9.95, 3300, 0.07, 0.35), (10.07, 3150, 0.06, 0.3), (10.21, 3420, 0.06, 0.28), (10.33, 3000, 0.06, 0.26)):
    put(room(clink(pitch, last, int(pitch))), at, loud, 0.2)
put(room(thud(95, 0.07)), 10.5, 0.6); put(room(clink(1500, 0.08, 5)), 10.5, 0.3)

s = load("solemn1.mp3")[:round(SOLEMN * R)]
u = np.linspace(0, 1, len(s))[:, None]
s *= 10 ** ((-8 + 10 * u) / 20) * np.minimum(1, u * SOLEMN / 0.3) * np.minimum(1, (1 - u) * SOLEMN / 0.04)
put(s, STOP - SOLEMN)
b = load("lights1.mp3")[round(FIRST_BEAT * R):]
v = np.arange(len(b))[:, None] / R
put(b * np.minimum(1, v / 0.004) * np.clip((8.95 - v) / 0.6, 0, 1), LIGHTS, 10 ** (1.5 / 20))

# and the coin comes back, into a small brass tray
at, gap = 52.0, 0.25
for i in range(9):
    put(room(clink(2900 + 60 * (i % 3), 0.18 * 0.85 ** i, 30 + i), 0.15), at, 0.75 * 0.76 ** i, -0.1)
    at += gap; gap *= 0.7

out = np.tanh(out * 0.95 / max(1, np.abs(out).max()) * 1.02)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(R), "-ac", "2", "-i", "-", M / "score.wav"], input=out.astype(np.float32).tobytes(), check=True)
print(M / "score.wav")
