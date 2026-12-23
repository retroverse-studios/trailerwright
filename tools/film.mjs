// Films a web page one frame at a time, however slowly the page draws. The page's clock is ours: its timers, animation
// frames, Date.now and performance.now move on by a sixtieth of a second for each picture taken, in its workers too.
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chrome } from './chrome.mjs';

const CLOCK = `(() => {
  const G = globalThis, main = typeof document !== 'undefined', P = performance, pn = P.now.bind(P), dn = Date.now.bind(Date), st = G.setTimeout.bind(G), si = G.setInterval.bind(G), raf = main && G.requestAnimationFrame.bind(G);
  const v = G.__clock = { held: false, t: 0, skip: 0, raf, workers: [] }; let off = 0, id = 1e6, list = new Map(), frames = new Map();
  const now = () => (v.held ? v.t : pn() + off), epoch = dn() - pn();
  P.now = now; Date.now = () => epoch + now() + v.skip;
  G.setTimeout = (f, ms = 0, ...a) => { list.set(++id, { f, a, due: now() + Math.max(0, +ms || 0) }); return id; };
  G.setInterval = (f, ms = 0, ...a) => { ms = Math.max(4, +ms || 0); list.set(++id, { f, a, due: now() + ms, ms }); return id; };
  G.clearTimeout = G.clearInterval = (i) => { list.delete(i); };
  const run = (f, a) => { try { typeof f === 'function' ? f(...a) : (0, eval)(f); } catch (e) { st(() => { throw e; }); } };
  const due = () => { const n = now(); for (const [i, x] of [...list].sort((a, b) => a[1].due - b[1].due)) if (x.due <= n && list.has(i)) { if (x.ms) x.due = Math.max(x.due + x.ms, n - x.ms); else list.delete(i); run(x.f, x.a); } };
  if (main) { G.requestAnimationFrame = (f) => { frames.set(++id, f); return id; }; G.cancelAnimationFrame = (i) => { frames.delete(i); };
    const paint = () => { const all = [...frames.values()]; frames.clear(); const n = now(); for (const f of all) run(f, [n]); };
    const pump = () => { if (!v.held) paint(); raf(pump); }; raf(pump);
    const ct = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime').get, at = new WeakMap();      // sound keeps the page's time too
    Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { configurable: true, get() { const real = ct.call(this); if (!v.held || this instanceof OfflineAudioContext) return real; if (!at.has(this)) at.set(this, real - v.t / 1000); return at.get(this) + v.t / 1000; } });
    v.hold = () => { v.t = now(); v.held = true; for (const w of v.workers) w.postMessage({ __tick: 0 }); };
    v.step = (ms) => { v.t += ms; due(); paint(); for (const w of v.workers) w.postMessage({ __tick: ms }); };
    const W = G.Worker; G.Worker = function (url, o) { const src = new URL(url, location.href).href, w = new W(URL.createObjectURL(new Blob([G.__clocksrc + ';importScripts(' + JSON.stringify(src) + ');'], { type: 'text/javascript' })), o); v.workers.push(w); return w; };
  } else G.addEventListener('message', (e) => { if (e.data && e.data.__tick !== undefined) { e.stopImmediatePropagation(); if (!v.held) { v.t = now(); v.held = true; } const end = v.t + e.data.__tick; while (v.t < end - 0.001) { v.t = Math.min(end, v.t + 4); due(); } } });
  si(() => { if (!v.held) due(); }, 4);
})()`;

export async function page(url, { width = 1920, height = 1080, css = '', before = '', dark = false } = {}) {
  const c = await chrome('about:blank', { width, height });
  if (dark) await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await c.send('Page.setBypassCSP', { enabled: true });      // so the clock can go into the page's workers
  await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `globalThis.__clocksrc = ${JSON.stringify(CLOCK)}; ${CLOCK}; ${before}` });
  await c.send('Page.navigate', { url }); await c.wait(300);
  if (!await c.until('document.readyState === "complete"', 30000)) throw new Error(url + ' did not open');
  await c.js(`(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify('::-webkit-scrollbar{display:none}' + css)}; document.head.append(s); return document.fonts.ready.then(() => 1); })()`);
  return c;
}
/** The middle of an element, and its size, on the page. */
export const box = (c, find) => c.js(`(() => { const e = ${find.startsWith('(') ? find : `document.querySelector(${JSON.stringify(find)})`}, r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2 + scrollY, r.width, r.height]; })()`);

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** The camera, [middle x, middle y, how wide], from one place to another. */
export const glide = (a, b) => (t) => { const s = smooth(t); return a.map((v, i) => v + (b[i] - v) * s); };

/** Take so many frames. act(f) runs before each one. Writes build/clips/NAME.mkv and .json. */
export async function film(c, name, frames, { camera, act = () => {}, prefix = [] } = {}) {
  const out = 'build/clips/' + name; fs.mkdirSync(out.replace(/\/[^/]*$/, ''), { recursive: true });
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', '60', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-g', '30', '-pix_fmt', 'yuv420p', '-s', '1920x1080', out + '.mkv'], { stdio: ['pipe', 'inherit', 'inherit'] }), closed = once(ff, 'close'), t0 = Date.now();
  await c.js('__clock.hold()');
  for (let f = 0; f < frames; f++) {
    await act(f);
    await c.js('(__clock.step(1000 / 60), new Promise((r) => __clock.raf(() => r(1))))');
    let clip; if (camera) { const [x, y, w] = camera(f / Math.max(1, frames - 1)), h = w * 9 / 16; clip = { x: Math.max(0, x - w / 2), y: Math.max(0, y - h / 2), width: w, height: h, scale: 1920 / w }; }
    const { data } = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 94, ...(clip && { clip, captureBeyondViewport: true }) });
    if (!ff.stdin.write(Buffer.from(data, 'base64'))) await once(ff.stdin, 'drain');
  }
  ff.stdin.end(); await closed;
  fs.writeFileSync(out + '.json', JSON.stringify({ frames, width: 1920, height: 1080, marks: {} }));
  console.log(name, frames, `${((Date.now() - t0) / frames).toFixed(0)} ms a frame`, c.errors.slice(0, 2).join(' '));
}
