// The built-in trailer score, played by the browser itself: wind, a drone, drums that join and
// build, near silence, one huge hit. It is written to the same clock as the shots in cut.js.
// Then the mixer: score or your own music, the game's own sound, and the narrator.
import { LENGTH, HIT, FPS, VOICE_AT } from './cut.js';
import { dice } from './play.js';

const RATE = 48000, midi = (n) => 440 * 2 ** ((n - 69) / 12);
// Four chords, a bar each; the bass note and the notes above it.
export const MOODS = {
  epic: { name: 'Epic', root: 38, chords: [[0, 12, 15, 19], [-4, 8, 12, 15], [3, 10, 15, 19], [-2, 10, 14, 17]], tail: [0, 7, 12, 15, 19] },
  dark: { name: 'Dark', root: 36, chords: [[0, 12, 15, 18], [1, 13, 17, 20], [0, 12, 15, 19], [-1, 11, 14, 17]], tail: [0, 6, 12, 15, 18] },
  heroic: { name: 'Heroic', root: 38, chords: [[0, 12, 16, 19], [-3, 9, 12, 16], [5, 12, 17, 21], [7, 11, 14, 19]], tail: [0, 7, 12, 16, 19] },
};

function kit(c, out, hall, seed) {
  const roll = dice(seed), noise = c.createBuffer(1, RATE * 3, RATE), d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = roll() * 2 - 1;
  const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
  const send = (node, wet) => { node.connect(out); const g = gain(wet, hall); node.connect(g); };
  const env = (g, t, peak, a, len) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + len); };
  const hiss = (t, len, type, f, q, peak, a, wet) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; env(g, t, peak, a, len); s.connect(b).connect(g); send(g, wet); s.start(t, roll()); s.stop(t + a + len + 0.1); return b; };
  return {
    drum(t, v = 1, f = 52, len = 0.9) {
      const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f * 2.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.09); env(g, t, v, 0.003, len); o.connect(g); send(g, 0.5); o.start(t); o.stop(t + len + 0.1);
      hiss(t, 0.12, 'bandpass', 900, 0.7, v * 0.5, 0.002, 0.4);
    },
    tick(t, v) { hiss(t, 0.05, 'highpass', 5200, 0.7, v, 0.002, 0.2); },
    clash(t, v, len = 2.6) { hiss(t, len, 'highpass', 3800, 0.4, v, 0.004, 0.6); },
    wind(t, len, v) { const b = hiss(t, len * 0.45, 'bandpass', 420, 0.9, v, len * 0.5, 0.3); for (let k = 0; k < len; k += 2.2) b.frequency.linearRampToValueAtTime(280 + roll() * 420, t + k); },
    rise(t, len, v) { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = 1.4; b.frequency.setValueAtTime(300, t); b.frequency.exponentialRampToValueAtTime(7000, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + len); g.gain.linearRampToValueAtTime(0, t + len + 0.02); s.connect(b).connect(g); send(g, 0.4); s.start(t); s.stop(t + len + 0.1); },
    // Many slightly out of tune saws: strings when soft and slow, brass when loud and quick.
    saws(t, notes, len, { v = 0.1, a = 0.05, dark = 500, bright = 2500, wet = 0.5, spread = 9, fall = 0.4 }) {
      const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.Q.value = 0.8;
      f.frequency.setValueAtTime(dark, t); f.frequency.linearRampToValueAtTime(bright, t + Math.min(len * 0.6, a * 2 + 0.1)); f.frequency.linearRampToValueAtTime(dark, t + len + fall);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, Math.max(t + a, t + len)); g.gain.linearRampToValueAtTime(0, t + len + fall);
      for (const n of notes) for (const s of [-spread, 0, spread]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = s + (roll() - 0.5) * 4; o.connect(f); o.start(t); o.stop(t + len + fall + 0.05); }
      f.connect(g); send(g, wet);
    },
    // A low, twangy guitar note.
    pluck(t, n, v) { const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(300, t + 1.6); env(g, t, v, 0.004, 3.4); for (const [k, type] of [[1, 'sawtooth'], [1.003, 'triangle'], [2, 'triangle']]) { const o = c.createOscillator(); o.type = type; o.frequency.value = midi(n) * k; o.connect(f); o.start(t); o.stop(t + 3.6); } f.connect(g); send(g, 0.8); },
    choir(t, notes, len, v) { for (const n of notes) { const o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = midi(n); l.frequency.value = 5 + roll(); lg.gain.value = 5; l.connect(lg).connect(o.detune); f.type = 'bandpass'; f.frequency.value = 760; f.Q.value = 1.6; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.4); g.gain.setValueAtTime(v, t + len); g.gain.linearRampToValueAtTime(0, t + len + 0.7); o.connect(f).connect(g); send(g, 1); o.start(t); l.start(t); o.stop(t + len + 0.8); l.stop(t + len + 0.8); } },
  };
}

function hallFor(c, seconds = 3.6) {
  const b = c.createBuffer(2, RATE * seconds, RATE), roll = dice(5);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let low = 0; for (let i = 0; i < d.length; i++) { const k = i / d.length; low += (roll() * 2 - 1 - low) * (0.75 - 0.6 * k); d[i] = low * (1 - k) ** 2.6; } }
  const v = c.createConvolver(); v.buffer = b; return v;
}

function perform(c, out, hall, mood, seed) {
  const k = kit(c, out, hall, seed), { root, chords, tail } = MOODS[mood], bar = 2.5, step = bar / 16;
  const chord = (i, up = 0) => chords[i % 4].map((n) => root + n + up);
  k.wind(0, 24, 0.16);
  // Alone in the dark
  [[7.5, 12], [10, 7], [12.5, 8], [15, 12], [17.5, 15], [18.75, 14], [20, 7]].forEach(([t, n]) => k.pluck(t, root + n, 0.34));
  k.saws(7.5, [root, root + 7], 15, { v: 0.05, a: 5, dark: 120, bright: 420, fall: 0.2 });
  for (let i = 0; i < 48; i++) { const t = 15 + i * step; k.saws(t, [root + 12 + [0, 0, 3, 0][i % 4]], 0.05, { v: 0.02 + 0.05 * i / 48, a: 0.005, dark: 500, bright: 900 + i * 25, fall: 0.08, wet: 0.3 }); }
  [15, 17.5, 20, 21.25].forEach((t, i) => k.drum(t, 0.4 + i * 0.12, 46));
  k.rise(18.75, 3.75, 0.5);
  // Everyone arrives
  const parts = [[0, 1], [6, 0.7], [8, 1], [11, 0.6], [12, 0.85], [14, 0.6], [15, 0.5]];
  for (let b = 0; b < 6; b++) {
    const t = 22.5 + b * bar, up = b >= 4 ? 1.15 : 1;
    parts.forEach(([s, v]) => k.drum(t + s * step, v * 0.85 * up, s % 8 ? 74 : 50, s % 8 ? 0.5 : 1));
    for (let s = 0; s < 16; s++) { k.tick(t + s * step, (s % 4 ? 0.05 : 0.12) * (b > 1 ? 1.4 : 1)); k.saws(t + s * step, [chord(b)[1], chord(b)[1] + (s % 4 === 2 ? 7 : 12)], 0.06, { v: 0.085, a: 0.004, dark: 700, bright: 2300 + b * 250, fall: 0.07, wet: 0.35 }); }
    k.saws(t, chord(b), bar * 0.86, { v: 0.1 + b * 0.008, a: 0.05, dark: 350, bright: 1500 + b * 260, fall: 0.3 });
    if (b > 1) k.choir(t, chord(b, 12).slice(1), bar * 0.9, 0.12);
    if (b >= 4) for (let s = 0; s < 16; s += b === 5 ? 1 : 2) k.drum(t + s * step, 0.32 + 0.3 * s / 16, 96, 0.25);
  }
  [22.5, 26.25, 30].forEach((t) => { k.saws(t, [root - 12, root, root + 7], 0.9, { v: 0.2, a: 0.02, dark: 200, bright: 1500, spread: 16, fall: 0.6 }); k.drum(t, 1.2, 42, 1.6); k.clash(t, 0.22); });
  // Hold your breath
  k.drum(37.5, 1.1, 40, 1.8); k.clash(37.5, 0.18, 2);
  for (let t = 38.2; t < HIT - 0.3; t += 0.95) { k.drum(t, 0.4, 44, 0.3); k.drum(t + 0.2, 0.26, 42, 0.3); }
  k.saws(37.8, [root + 36, root + 37], HIT - 38, { v: 0.035, a: 2.6, dark: 900, bright: 3200, fall: 0.05, wet: 0.8 });
  k.rise(39.6, HIT - 39.6, 0.4);
  // The hit, then the name
  k.drum(HIT, 1.7, 36, 2.6); k.drum(HIT, 1.1, 60, 1.2); k.clash(HIT, 0.5, 3.2);
  k.saws(HIT, [root - 12, root, root + 7, root + 12], 1, { v: 0.26, a: 0.01, dark: 250, bright: 2600, spread: 18, fall: 0.4 });
  k.drum(42.5, 1.5, 38, 2.6); k.clash(42.5, 0.35, 3.4);
  k.saws(42.5, tail.map((n) => root + n), 3.4, { v: 0.17, a: 0.03, dark: 300, bright: 2400, spread: 12, fall: 2.2 });
  k.choir(42.5, tail.slice(2).map((n) => root + n + 12), 3.2, 0.16);
  k.pluck(47.5, root + 12, 0.3); k.pluck(48.75, root + 7, 0.24); k.wind(46.5, 5.8, 0.09);
}

// Finds the biggest sudden hit in somebody's own music, so it can land on the big moment.
export function biggestHit(buffer) {
  const d = buffer.getChannelData(0), w = Math.floor(buffer.sampleRate / 50), e = [];
  for (let i = 0; i + w < d.length; i += w) { let s = 0; for (let j = i; j < i + w; j += 4) s += d[j] * d[j]; e.push(Math.sqrt(s * 4 / w)); }
  let best = 0, at = 0;
  for (let i = Math.floor(e.length * 0.3); i < e.length - 25; i++) { let before = 0, after = 0; for (let k = 1; k <= 25; k++) { before += e[i - k] ?? 0; after += e[i + k - 1]; } const v = after - before * 0.8; if (v > best) { best = v; at = i; } }
  return at * w / buffer.sampleRate;
}

// state: { film, shots, music (AudioBuffer or null), mood, voice: {story:[], cards:[], title}, gameSound }
export async function mix(state) {
  const c = new OfflineAudioContext(2, Math.ceil(LENGTH * RATE), RATE), { film } = state;
  const press = c.createDynamicsCompressor(); press.threshold.value = -14; press.ratio.value = 3.5; press.attack.value = 0.004; press.release.value = 0.22;
  const all = c.createGain(); all.connect(press); press.connect(c.destination);
  const hall = hallFor(c), wet = c.createGain(); wet.gain.value = 0.55; hall.connect(wet).connect(all);
  const music = c.createGain(); music.connect(all);
  if (state.music) {
    const s = c.createBufferSource(), shift = HIT - biggestHit(state.music); s.buffer = state.music; s.connect(music);
    s.start(Math.max(0, shift), Math.max(0, -shift));
    music.gain.setValueAtTime(1, LENGTH - 3); music.gain.linearRampToValueAtTime(0, LENGTH - 0.2);
  } else perform(c, music, hall, state.mood, 11);

  if (film && state.gameSound !== false) for (const s of state.shots) {
    if (s.kind !== 'clip') continue;
    const n = Math.round((s.until - s.at) * FPS), parts = [];
    for (let i = 0; i < n; i++) parts.push(film.frames[Math.max(0, Math.min(film.frames.length - 1, s.from + i))].pcm);
    const len = parts.reduce((a, b) => a + b.length, 0); if (!len) continue;
    const b = c.createBuffer(1, len, Math.round(film.rate)), d = b.getChannelData(0); let o = 0; for (const p of parts) { d.set(p, o); o += p.length; }
    const src = c.createBufferSource(), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), g = c.createGain(), v = (s.sound ?? 0.35) * 0.8;
    src.buffer = b; hp.type = 'highpass'; hp.frequency.value = 50; lp.type = 'lowpass'; lp.frequency.value = 9000;
    g.gain.setValueAtTime(0, s.at); g.gain.linearRampToValueAtTime(v, s.at + 0.02); g.gain.setValueAtTime(v, s.until - 0.12); g.gain.linearRampToValueAtTime(0, s.until);
    src.connect(hp).connect(lp).connect(g).connect(all); src.start(s.at);
  }
  const speak = (buffer, at) => {
    if (!buffer) return;
    const s = c.createBufferSource(), low = c.createBiquadFilter(), g = c.createGain(), room = c.createGain(), len = buffer.duration / 0.88;
    s.buffer = buffer; s.playbackRate.value = 0.88; low.type = 'lowshelf'; low.frequency.value = 160; low.gain.value = 6; g.gain.value = 1.5; room.gain.value = 0.35;
    s.connect(low).connect(g); g.connect(all); g.connect(room).connect(hall); s.start(at);
    music.gain.setTargetAtTime(0.42, Math.max(0, at - 0.1), 0.06); music.gain.setTargetAtTime(1, at + len, 0.25);
  };
  const v = state.voice ?? {};
  const said = [...VOICE_AT.story.map((t, i) => [v.story?.[i], t]), ...VOICE_AT.cards.map((t, i) => [v.cards?.[i], t]), [v.title, VOICE_AT.title]];
  said.forEach(([b, t]) => speak(b, t));
  const out = await c.startRendering();
  let peak = 0; for (let ch = 0; ch < 2; ch++) for (const x of out.getChannelData(ch)) if (Math.abs(x) > peak) peak = Math.abs(x);
  const k = peak ? 0.89 / peak : 1; for (let ch = 0; ch < 2; ch++) { const d = out.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] *= k; }
  return out;
}
