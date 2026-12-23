// Films 2600 Goggles and two of its tools for the trailer.
//   node tools/plans/goggles.mjs [scene ...]       scenes: horse cards photo song file
import fs from 'node:fs';
import { page, film, box, glide } from '../film.mjs';
const at = (n) => `https://${n}.retroverse.studio/`, V = { width: 1280, height: 900 }, WIDE = { width: 1800, height: 1000 };
const scenes = {
  // The horse as it was photographed. Then the goggles go on
  async horse() { const c = await page(at('2600-goggles'), V); await c.wait(1500); await c.js('document.getElementById("goggles").click()'); const [x, y] = await box(c, '#tv');
    await film(c, 'goggles/horse', 345, { camera: glide([x, y, 640], [x, y, 560]), act: (f) => f === 160 && c.js('document.getElementById("goggles").click()') }); await c.close(); },
  async cards() { const c = await page(at('2600-goggles'), V); await c.js(`document.querySelectorAll('img').forEach((i) => { i.loading = 'eager'; })`); await c.wait(1500); await c.js('document.getElementById("goggles").click()'); await c.wait(800); const [x, y, w, h] = await box(c, '#tools .cards'), top = y - h / 2;
    await film(c, 'goggles/cards', 200, { camera: glide([x, top + h * 0.22, w + 60], [x, top + h * 0.74, w + 60]), act: (f) => f === 95 && c.js('document.getElementById("goggles").click()') }); await c.close(); },
  async photo() { const c = await page(at('picture-cart'), WIDE); await c.until(`document.getElementById('tv').getAttribute('aria-busy') !== 'true'`, 20000); await c.wait(1500); const [x, y, w, h] = await box(c, '#view'), mouse = (type, px, b) => c.send('Input.dispatchMouseEvent', { type, x: px, y, button: 'left', buttons: b, clickCount: 1 });
    await mouse('mousePressed', x, 1); await film(c, 'goggles/photo', 210, { camera: glide([x, y, h * 16 / 9 + 40], [x, y, h * 16 / 9 - 60]), act: (f) => mouse('mouseMoved', x + (w / 2 - 8) * Math.cos(Math.min(1, Math.max(0, (f - 25) / 140)) * Math.PI), 1) }); await mouse('mouseReleased', x, 0); await c.close(); },
  async song() { const c = await page(at('song-to-atari'), V); await c.wait(2500); await c.js('document.getElementById("wav").click()'); await c.wait(3000); const got = fs.readdirSync(c.saved).find((f) => /wav$/.test(f)); if (!got) throw new Error('no sound saved'); fs.mkdirSync('build/clips/goggles-song', { recursive: true }); fs.copyFileSync(c.saved + '/' + got, 'build/clips/goggles-song/play.wav');
    const [x, y] = await box(c, `(document.getElementById('play').closest('section') ?? document.getElementById('play').parentElement.parentElement)`), [, py] = await box(c, '#play'); await film(c, 'goggles/song', 300, { camera: glide([600, py + 190, 1180], [560, py + 170, 900]), act: (f) => f === 6 && c.js('document.getElementById("play").click()') }); await c.close(); },
  async file() { const c = await page(at('binary-to-atari'), WIDE); await c.wait(1500); await c.choose('build/art/photos/cake-small.jpg'); await c.wait(2500); const [x, y, w, h] = await box(c, '#cv');
    await film(c, 'goggles/file', 200, { camera: glide([x + 200, y - 40, 1200], [x, y, h * 16 / 9 + 60]) }); await c.close(); },
};
const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(scenes);
const queue = [...want]; await Promise.all(Array.from({ length: 3 }, async () => { while (queue.length) await scenes[queue.shift()](); }));
