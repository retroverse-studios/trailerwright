// Films Picture Cart as an album is made in it, and saves the cartridge that the trailer then plays.
//   node tools/plans/picture-cart.mjs [scene ...]       scenes: add slide dress rom
// The pictures in the album are small paintings, in build/art/photos.
import fs from 'node:fs';
import path from 'node:path';
import { page, film, box, glide } from '../film.mjs';
const PICS = ['cake2', 'car', 'dog', 'kite'].map((n) => path.resolve(`build/art/photos/${n}.png`));
async function open(files = PICS) {
  const c = await page('https://picture-cart.retroverse.studio/', { width: 1800, height: 1100 }); await c.wait(1500);
  c.add = async (list) => { const { root } = await c.send('DOM.getDocument'), { nodeId } = await c.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#file' }); await c.send('DOM.setFileInputFiles', { files: list, nodeId }); };
  c.set = (id, v, type = 'change') => c.js(`(() => { const e = document.getElementById('${id}'); e.value = ${JSON.stringify(v)}; for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true })); return e.value; })()`);
  c.ready = async () => { await c.wait(700); await c.until(`document.getElementById('tv').getAttribute('aria-busy') !== 'true'`, 30000); await c.wait(500); };
  if (files.length) { await c.add(files); await c.ready(); await c.wait(2500); }
  return c;
}
const first = (c, n = 0) => c.js(`document.querySelectorAll('#strip button')[${n}]?.click()`);
const dress = async (c) => { await c.js(`document.querySelector('#occasion').closest('details').open = true`); console.log(await c.js(`[...document.getElementById('occasion').options].map((o) => o.value + '=' + o.textContent).join(', ')`)); await c.set('occasion', await c.js(`[...document.getElementById('occasion').options].find((o) => /birthday/i.test(o.textContent)).value`)); await c.wait(200); await c.set('onumber', '21'); await c.set('oname', 'SAM'); };
const scenes = {
  async add() { const c = await open([]); const [x, y, w] = await box(c, '.two'); await film(c, 'picture-cart/add', 260, { camera: glide([x, 400, 1300], [x - 60, 500, 1120]), act: async (f) => { for (const [i, at] of [30, 60, 90, 120].entries()) if (f === at) { await c.add([PICS[i]]); await c.wait(1500); } } }); await c.close(); },
  async slide() { const c = await open([PICS[0]]); await first(c); await c.set('kind', 'wide'); await c.ready(); const [x, y, w, h] = await box(c, '#view'), mouse = (type, px, b) => c.send('Input.dispatchMouseEvent', { type, x: px, y, button: 'left', buttons: b, clickCount: 1 }), s = await box(c, '#split'); console.log('split', s);
    await mouse('mousePressed', s[0], 1); await film(c, 'picture-cart/slide', 260, { camera: glide([x, y, h * 16 / 9 + 60], [x, y, h * 16 / 9 - 40]), act: (f) => mouse('mouseMoved', x + (w / 2 - 6) * Math.cos(Math.min(1, Math.max(0, (f - 40) / 160)) * Math.PI), 1) }); await mouse('mouseReleased', x, 0); await c.close(); },
  async dress() { const c = await open(); await dress(c); const [x] = await box(c, '.two'); await film(c, 'picture-cart/dress', 220, { camera: glide([x, 520, 1240], [x - 40, 540, 1120]), act: async (f) => { if (f === 60) { await c.js('document.getElementById("dress").click()'); await c.wait(1500); } for (const [i, at] of [100, 130, 160, 190].entries()) if (f === at) { await first(c, i + 1); await c.wait(500); } } }); await c.close(); },
  async rom() { const c = await open(); for (let i = 0; i < 4; i++) { await first(c, i); await c.set('kind', 'wide'); await c.set('caption', ['MAKE A WISH', 'ROAD TRIP', 'BEST DOG', 'WINDY DAY'][i]); await c.ready(); } await dress(c); await c.js('document.getElementById("dress").click()'); await c.ready(); await c.set('seconds', '3'); await c.wait(500);
    await c.shot('build/clips/picture-cart-page.png', true); await c.js('document.getElementById("save").click()'); let got; for (let i = 0; i < 60 && !got; i++) { await c.wait(250); got = fs.readdirSync(c.saved).find((f) => /\.(bin|a26)$/.test(f)); } if (!got) throw new Error('nothing saved: ' + await c.js('document.getElementById("msg").textContent')); fs.mkdirSync('build/roms', { recursive: true }); fs.copyFileSync(path.join(c.saved, got), 'build/roms/picture-cart.bin'); console.log('rom', fs.statSync('build/roms/picture-cart.bin').size); await c.close(); },
};
const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(scenes);
const queue = [...want]; await Promise.all(Array.from({ length: 2 }, async () => { while (queue.length) await scenes[queue.shift()](); }));
