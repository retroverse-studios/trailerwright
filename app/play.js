// Plays a cartridge it knows nothing about, then finds the moments worth showing.
export function dice(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// How much of the picture changed. Compared with two frames back, because many games
// draw things on every other frame.
export function change(a, b) { let n = 0; for (let i = 0; i < a.length; i += 3) if (a[i] !== b[i]) n++; return n / (a.length / 3); }

// A player: ask it each frame what to press. It watches the title, tries the choices,
// starts the game, then wanders and fires. If nothing moves for a while it pokes the switches.
// It can be directed. steps: what to hold and for how many frames, "_60 F6 _30 (R40 F6)*3", with
// U D L R for the stick, F fire, S Select, X Reset, _ nothing. wander: what it may press after that, "LRF".
const KEYS = { U: 'up', D: 'down', L: 'left', R: 'right', F: 'fire', S: 'select', X: 'reset' };
function directed(seed, steps, wander) {
  const roll = dice(seed), list = [];
  for (let was; was !== steps;) { was = steps; steps = steps.replace(/\(([^()]*)\)\*(\d+)/g, (_, a, n) => `${a} `.repeat(+n)); }
  for (const t of steps.trim().split(/\s+/)) { const [, k, n] = t.match(/^([UDLRFSX]+|_)(\d+)$/) ?? (() => { throw new Error('Cannot read the step ' + t); })(); list.push([Object.fromEntries([...k].filter((c) => c !== '_').map((c) => [KEYS[c], true])), +n]); }
  const sticks = [...(wander || 'LRUD')].filter((c) => c !== 'F'), shoots = /F/.test(wander || '');
  let i = 0, left = list[0]?.[1] ?? 0, dir = {}, until = 0, shoot = false;
  return (f) => {
    while (i < list.length && left <= 0) left = list[++i]?.[1] ?? 0;
    if (i < list.length) { left--; return list[i][0]; }
    if (f >= until) { until = f + 14 + Math.floor(roll() * 45); dir = roll() < 0.86 ? { [KEYS[sticks[Math.floor(roll() * sticks.length)]]]: true } : {}; shoot = shoots && roll() < 0.6; }
    return shoot && f % 22 < 5 ? { ...dir, fire: true } : dir;
  };
}
export function robot(seed, { steps, wander } = {}) {
  if (steps) return directed(seed, steps, wander);
  const roll = dice(seed);
  const opening = [[100, 'down'], [130, 'up'], [160, 'select'], [205, 'reset'], [245, 'fire']];
  let dir = {}, until = 0, still = 0, poke = 0;
  return (f, moved) => {
    if (f < 290) { const h = {}; for (const [at, b] of opening) if (f >= at && f < at + 6) h[b] = true; return h; }
    still = moved < 0.0006 ? still + 1 : Math.max(0, still - 4);
    if (still > 100) { still = 0; poke = (poke + 1) % 4; until = f + 12; dir = [{ fire: true }, { select: true }, { fire: true }, { reset: true }][poke]; return dir; }
    if (f >= until) {
      until = f + 12 + Math.floor(roll() * 45);
      const r = roll();
      dir = r < 0.28 ? { right: true } : r < 0.5 ? { up: true } : r < 0.68 ? { left: true } : r < 0.8 ? { down: true } : r < 0.88 ? { up: true, right: true } : r < 0.94 ? { up: true, left: true } : {};
      dir.shoot = roll() < 0.55;
    }
    const held = { ...dir };
    if (dir.shoot && f % 18 < 5) held.fire = true;
    delete held.shoot;
    return held;
  };
}

const rms = (a) => { let s = 0, m = 0; for (const v of a) m += v; m /= a.length || 1; for (const v of a) s += (v - m) * (v - m); return Math.sqrt(s / (a.length || 1)); };

// A tiny thumbnail (8 by 6 average colours), to tell scenes apart.
function look(px, w, h, palette) {
  const out = new Float32Array(8 * 6 * 3), n = new Float32Array(48);
  for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 4) {
    const c = palette[px[y * w + x]], k = Math.min(5, Math.floor(y * 6 / h)) * 8 + Math.floor(x * 8 / w);
    out[k * 3] += c & 255; out[k * 3 + 1] += (c >> 8) & 255; out[k * 3 + 2] += (c >> 16) & 255; n[k]++;
  }
  for (let i = 0; i < out.length; i++) out[i] /= 255 * n[Math.floor(i / 3)];
  return out;
}
const far = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };

export const HIT_LEAD = 225;      // frames of quiet before the big moment

// film: { frames: [{px, pcm}], width, height, start }. Returns frame numbers to cut from.
export function moments(film, palette, seed = 1) {
  const { frames, width: w, height: h } = film, N = frames.length, roll = dice(seed * 977);
  const act = new Float32Array(N), loud = new Float32Array(N);
  for (let i = 0; i < N; i++) { act[i] = i > 1 ? change(frames[i].px, frames[i - 2].px) : 0; loud[i] = rms(frames[i].pcm); }
  const mean = (a, from, to) => { let s = 0; from = Math.max(0, from); to = Math.min(N, to); for (let i = from; i < to; i++) s += a[i]; return s / Math.max(1, to - from); };
  const start = Math.min(film.start ?? 0, Math.max(0, N - 600));
  const lit = (px) => { let n = 0; for (let i = 0; i < px.length; i += 7) if (palette[px[i]] & 0xffffff) n++; return n / (px.length / 7); };

  // How good one frame is to look at: lit, colourful, full of edges. Text menus and blanks score low.
  const title = look(frames[Math.min(N - 1, 60)].px, w, h, palette);
  const looks = (f) => {
    const px = frames[Math.min(N - 1, f)].px, seen = look(px, w, h, palette), colours = new Set(px).size, light = lit(px); let edges = 0;
    for (let y = 2; y < h - 2; y += 2) for (let x = 1; x < w; x++) if (px[y * w + x] !== px[y * w + x - 1] || px[y * w + x] !== px[(y - 2) * w + x]) edges++;
    edges /= w * h / 2;
    return { look: seen, light, edges, bad: (light < 0.02 ? 2.5 : 0) + (colours <= 4 && light < 0.22 ? 1.4 : 0) + (far(seen, title) < 0.012 ? 1.6 : 0) };
  };
  const wins = [];
  for (let f = start; f + 150 <= N; f += 20) {
    const a = mean(act, f, f + 75), mid = looks(f + 40), bad = Math.max(mid.bad, looks(f + 4).bad, looks(f + 74).bad);
    wins.push({ f, ...mid, score: Math.min(1, a / 0.05) + Math.min(0.5, mean(loud, f, f + 75) * 3) + Math.min(0.8, mid.light) - (a < 0.002 ? 1 : 0) - bad + roll() * 0.35 });
  }
  const pick = (count, gap, value) => {
    const got = [];
    while (got.length < count && got.length < wins.length) {
      let best = null, bestV = -1e9;
      for (const x of wins) {
        if (got.includes(x)) continue;
        let near = 1, close = 0;
        for (const g of got) { near = Math.min(near, far(x.look, g.look)); if (Math.abs(g.f - x.f) < gap) close = 1; }
        const v = value(x) + (got.length ? Math.min(0.25, near) * 6 : 0) - close * 3;
        if (v > bestV) { bestV = v; best = x; }
      }
      got.push(best);
    }
    return got;
  };
  const clips = pick(11, 80, (x) => x.score).map((x) => x.f).sort((a, b) => a - b);
  const stills = pick(3, 120, (x) => Math.min(1, x.light) + Math.min(1, x.edges * 5) * 1.6 - x.bad).map((x) => x.f + 40).sort((a, b) => a - b);

  const quiet = (i) => Math.max(looks(i + 20).bad, looks(i - 60).bad, looks(i - 130).bad, looks(i - 200).bad) * 2;
  // The big moment: a sudden sound with something happening on screen.
  let hit = Math.min(N - 80, start + HIT_LEAD), best = -9;
  for (let i = Math.max(HIT_LEAD, start + 60); i < N - 80; i++) {
    const v = Math.max(0, mean(loud, i, i + 8) - mean(loud, i - 40, i) * 1.2) * 4 + mean(act, i, i + 10) * 2 + (loud[i] > 0.02 ? 0.1 : 0);
    if (v > best && v - (quiet(i)) * 0.4 > best) { best = v - (quiet(i)) * 0.4; hit = i; }
  }
  while (clips.length < 11) clips.push(clips[clips.length % Math.max(1, clips.length)] ?? start);
  return { opening: 0, clips, stills, hit };
}

// Some games draw half the picture on each frame and leave a television's glow to join the halves.
export function flickers(frames) {
  let n = 0, yes = 0;
  for (let f = 300; f + 2 < frames.length; f += 45) { const one = change(frames[f].px, frames[f + 1].px), two = change(frames[f].px, frames[f + 2].px); n++; if (one > 0.02 && two < one * 0.4) yes++; }
  return n > 0 && yes / n > 0.4;
}
