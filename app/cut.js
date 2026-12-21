// The formula: which shot is on screen when, and how to draw it.
import { palette } from './console.js';
import { HIT_LEAD } from './play.js';

export const LENGTH = 52.5, HIT = 41.25, FPS = 60;
export const VOICE_AT = { story: [8.1, 15.5, 19.2], cards: [22.6, 26.35, 30.1], title: 42.8 };

export function shotList(m) {
  const c = m.clips, S = [];
  const add = (at, shot) => S.push({ at, ...shot });
  add(0, { kind: 'card', words: 'studio', small: 'Presents', size: 64, fadeIn: 1, fadeOut: 0.6 });
  add(2.5, { kind: 'clip', from: m.opening, fadeIn: 0.6, zoom: [1, 1], sound: 0.3 });
  add(7.5, { kind: 'still', n: 0, words: 'story0', fadeIn: 0.5, zoom: [1, 1.16] });
  add(12.5, { kind: 'clip', from: c[0], sound: 0.35 });
  add(15, { kind: 'still', n: 1, words: 'story1', fadeIn: 0.4, zoom: [1.05, 1.22] });
  add(18.75, { kind: 'still', n: 2, words: 'story2', fadeIn: 0.4, zoom: [1.02, 1.2] });
  add(22.5, { kind: 'card', words: 'card0', flash: true, size: 138 });
  add(23.75, { kind: 'clip', from: c[1] });
  add(26.25, { kind: 'card', words: 'card1', flash: true, size: 138 });
  add(27.5, { kind: 'clip', from: c[2] });
  add(28.75, { kind: 'clip', from: c[3], zoom: [1.1, 1.2] });
  add(30, { kind: 'card', words: 'card2', flash: true, size: 138 });
  add(31.25, { kind: 'clip', from: c[4] });
  add(32.5, { kind: 'clip', from: c[5], zoom: [1.12, 1.02] });
  add(33.75, { kind: 'clip', from: c[6] });
  for (let i = 0; i < 4; i++) add(35 + i * 0.625, { kind: 'clip', from: c[7 + i], flash: true, zoom: [1.05, 1.12] });
  add(37.5, { kind: 'clip', from: m.hit - HIT_LEAD, zoom: [1, 1.25], sound: 0.5, fadeIn: 0.3 });
  add(HIT, { kind: 'clip', from: m.hit, zoom: [1.25, 1.05], sound: 1.2, flash: true });
  add(42.5, { kind: 'still', n: 0, words: 'title', small: 'For the Atari 2600', dim: 0.42, size: 230, zoom: [1.16, 1], flash: true, fadeOut: 0.6 });
  add(47.5, { kind: 'card', words: 'end', smallWords: 'address', size: 84, fadeIn: 0.4, fadeOut: 1, credits: true });
  S.forEach((s, i) => { s.until = S[i + 1]?.at ?? LENGTH; });
  return S;
}

const GOLD = '#f4c462', PALE = '#ece2d0', FONT = '"Cinzel", Georgia, serif';
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tiny = canvasOf(20, 12), tinyX = tiny.getContext('2d');
let game = null, gameX = null, gameData = null, gamePx = null;

// Draws one game frame on a small canvas, at its own size.
// both: lay the next frame over it, for games that draw half of things on each frame.
function develop(film, f, both) {
  const { width: w, top, lines } = film;
  if (!game || game.width !== w || game.height !== lines) { game = canvasOf(w, lines); gameX = game.getContext('2d'); gameData = gameX.createImageData(w, lines); gamePx = new Uint32Array(gameData.data.buffer); }
  const n = Math.max(0, Math.min(film.frames.length - 2, Math.round(f))), px = film.frames[n].px, next = (film.frames[n + 1] ?? film.frames[n]).px;
  for (let i = 0, o = top * w; i < gamePx.length; i++) {
    const a = palette[px[o + i] ?? 0], b = both ? palette[next[o + i] ?? 0] : a;
    gamePx[i] = a === b ? a : (0xff000000 | Math.max(a & 0xff0000, b & 0xff0000) | Math.max(a & 0xff00, b & 0xff00) | Math.max(a & 255, b & 255)) >>> 0;
  }
  gameX.putImageData(gameData, 0, 0);
  return game;
}
// Where, from top (0) to bottom (1), the wide crop of this picture has the most in it.
function busiest() {
  const w = game.width, h = game.height, keep = Math.round(h * 0.578), rows = new Float32Array(h);
  for (let y = 1; y < h; y++) for (let i = 1; i < w; i++) if (gamePx[y * w + i] !== gamePx[y * w + i - 1] || gamePx[y * w + i] !== gamePx[(y - 1) * w + i]) rows[y]++;
  let best = -1, at = 0, sum = 0; for (let y = 0; y < h; y++) { sum += Math.min(rows[y], w / 3); if (y >= keep) sum -= Math.min(rows[y - keep], w / 3); if (y >= keep - 1 && sum > best) { best = sum; at = y - keep + 1; } }
  return h > keep ? at / (h - keep) : 0;
}
export function drawGame(x, W, H, film, f, zoom = 1) {
  const g = develop(film, f, film.halves);
  tinyX.imageSmoothingEnabled = true; tinyX.drawImage(g, 0, 0, 20, 12);
  x.imageSmoothingEnabled = true; x.globalAlpha = 0.38; x.drawImage(tiny, 0, 0, W, H); x.globalAlpha = 1;
  const pw = H * 4 / 3, sw = g.width / zoom, sh = g.height / zoom;
  x.imageSmoothingEnabled = false;
  x.drawImage(g, (g.width - sw) / 2, g.height - sh, sw, sh, (W - pw) / 2, 0, pw, H);   // pushes in on the bottom, where captions sit
}

function spaced(x, text, cx, y, gap) {
  const widths = [...text].map((c) => x.measureText(c).width), total = widths.reduce((a, b) => a + b + gap, -gap);
  let at = cx - total / 2;
  x.textAlign = 'left';
  [...text].forEach((c, i) => { x.fillText(c, at, y); at += widths[i] + gap; });
}
const wide = (x, text, gap) => [...text].reduce((a, c) => a + x.measureText(c).width + gap, -gap);
function lines(x, text, max, gap) {
  const out = []; let row = '';
  for (const word of text.split(/\s+/)) { const next = row ? row + ' ' + word : word; if (row && wide(x, next, gap) > max) { out.push(row); row = word; } else row = next; }
  return row ? [...out, row] : out;
}
function words(x, W, H, text, { size, y = 0.5, colour = GOLD, small, max = 0.86, rows = 1, scale = 1, halo }) {
  const K = H / 1080; let px = size * K * scale, gap, set;
  for (;;) { x.font = `800 ${px}px ${FONT}`; gap = px * 0.07; set = lines(x, text, W * max, gap); if ((set.length <= rows && set.every((r) => wide(x, r, gap) <= W * max)) || px < 12) break; px *= 0.94; }
  x.textBaseline = 'middle';
  const step = px * 1.18, top = H * y - (set.length - 1) * step / 2 - (small ? px * 0.32 : 0);
  if (halo) { x.shadowColor = 'rgba(0,0,0,.95)'; x.shadowBlur = 26 * K; } else { x.shadowColor = 'rgba(244,196,98,.45)'; x.shadowBlur = 22 * K; }
  x.fillStyle = colour;
  for (let again = halo ? 3 : 1; again--;) set.forEach((r, i) => spaced(x, r, W / 2, top + i * step, gap));
  if (small) { const s = Math.max(26, size * 0.2) * K * scale; x.font = `600 ${s}px ${FONT}`; x.fillStyle = PALE; for (let again = halo ? 2 : 1; again--;) spaced(x, small, W / 2, top + (set.length - 1) * step + px * 0.62 + s, s * 0.16); }
  x.shadowBlur = 0;
}

// state: { film, moments, shots, words, pictures, credits }
export function drawAt(x, W, H, t, state) {
  const { film, shots, words: w, pictures } = state;
  const s = shots.findLast((k) => k.at <= t) ?? shots[0], long = s.until - s.at, into = t - s.at, p = into / long;
  const z = s.zoom ? s.zoom[0] + (s.zoom[1] - s.zoom[0]) * p : 1 + 0.07 * p;
  const say = (k) => (k.startsWith('story') ? w.story[+k[5]] : k.startsWith('card') ? w.cards[+k[4]] : w[k]) || '';
  x.globalAlpha = 1; x.filter = 'none'; x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  if (s.kind === 'clip') drawGame(x, W, H, film, s.from + into * FPS, z);
  if (s.kind === 'still') {
    const pic = pictures[s.n] ?? pictures.find(Boolean), bar = H * 0.115;
    x.save(); x.beginPath(); x.rect(0, bar, W, H - 2 * bar); x.clip();
    const src = pic ?? develop(film, state.moments.stills[s.n] ?? state.moments.stills[0], true);
    const zz = pic ? z : z * 1.06, k = Math.max(W / src.width, pic ? H / src.height : (W * 0.75) / src.height) * zz;
    x.imageSmoothingEnabled = !!pic; x.imageSmoothingQuality = 'high';
    if (pic) x.drawImage(src, (W - src.width * k) / 2, (H - src.height * k) / 2, src.width * k, src.height * k);
    else { const gw = W * zz, gh = gw * 0.75; x.drawImage(src, (W - gw) / 2, bar - (gh - (H - 2 * bar)) * busiest(), gw, gh); }
    const shade = x.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, W * 0.62);
    shade.addColorStop(0, `rgba(0,0,0,${pic ? 0 : 0.25})`); shade.addColorStop(1, `rgba(0,0,0,${pic ? 0.45 : 0.9})`);
    x.fillStyle = shade; x.fillRect(0, 0, W, H);
    if (s.dim) { x.fillStyle = `rgba(0,0,0,${1 - s.dim})`; x.fillRect(0, 0, W, H); }
    x.restore();
  }
  if (s.words) {
    const text = say(s.words), grow = s.kind === 'card' ? 1 + 0.05 * p : 1, story = s.words.startsWith('story');
    if (text) words(x, W, H, text, { size: s.size ?? 58, rows: story || s.words === 'title' ? 2 : 1, y: story ? 0.74 : 0.5, colour: story ? PALE : GOLD, halo: s.kind === 'still', scale: grow, small: s.smallWords ? w[s.smallWords] : s.small });
  }
  if (s.credits) { const K = H / 1080; x.fillStyle = '#a89d8e'; x.font = `600 ${25 * K}px ${FONT}`; x.textBaseline = 'middle'; const c = state.credits(); c.forEach((r, i) => spaced(x, r, W / 2, H * 0.93 - (c.length - 1 - i) * 40 * K, 1.2 * K)); }
  let dark = 0; if (s.fadeIn) dark = Math.max(dark, 1 - into / s.fadeIn); if (s.fadeOut) dark = Math.max(dark, 1 - (s.until - t) / s.fadeOut);
  if (dark > 0) { x.fillStyle = `rgba(0,0,0,${Math.min(1, dark)})`; x.fillRect(0, 0, W, H); }
  if (s.flash && into < 0.28) { x.fillStyle = `rgba(255,255,255,${(1 - into / 0.28) ** 2 * 0.85})`; x.fillRect(0, 0, W, H); }
}
