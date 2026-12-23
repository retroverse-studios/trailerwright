// Films Switchbox for its trailer: the real page, with its buttons hidden so that only the room shows.
//   node tools/plans/switchbox.mjs [scene ...]       scenes: room switch channels radio lights shelf ride still
import fs from 'node:fs';
import { page, film } from '../film.mjs';
const URL_ = process.env.SWITCHBOX || 'https://switchbox.retroverse.studio/';
const CSS = 'header,#bar,#tip,#pad,#panel,#tools,#sleeve{display:none!important}';
// The song on the radio is the one heard in the trailer. The rest of the station's answer is as it comes.
const SONG = `const f0 = fetch; fetch = async (u, o) => { const r = await f0(u, o); if (!/now-playing/.test(u)) return r; const d = await r.json(); d.show = 'Afternoon'; d.now = { kind: 'song', title: 'Pole Ten', game: 'Last Spur', about: '', started: Date.now() / 1000 - 20 }; return new Response(JSON.stringify(d)); };`;
async function open(hash, more = {}) {
  const c = await page(URL_ + '#' + hash, { css: CSS, before: SONG, ...more });
  if (!await c.until(`window.switchbox && document.querySelectorAll('#names li').length > 20`, 30000)) throw new Error('the room did not open');
  await c.wait(3000); return c;
}
const R = 'switchbox.room', lean = (c, x, y = 0) => c.js(`document.getElementById('stage').dispatchEvent(new PointerEvent('pointermove', { clientX: ${x}, clientY: ${y}, pointerType: 'pen' }))`);
/** Move the programme's clock on, to a film worth seeing. */
async function tune(c, id, into) { const at = await c.js(`f0('https://picture-house.retroverse.studio/schedule.json').then((r) => r.json()).then((l) => { const e = l.find((x) => x.id.startsWith('${id}') && Date.parse(x.starts) > Date.now()); return e ? Date.parse(e.starts) : 0; })`); if (!at) throw new Error('not on the programme: ' + id); c.cue = () => c.js(`(__clock.skip += ${at + into * 1000} - Date.now() - 2000)`); await c.cue(); await c.wait(4000); }
const channel = (c, n) => c.js(`document.querySelector('#channels [data-n="${n}"]').click()`);
const turn = (c, to) => c.js(`document.querySelector('input[value=${to}]').click()`);

const scenes = {
  async still() { const c = await open('tv'); await tune(c, 'a-trip', 371); await c.cue(); await c.wait(1500); await c.shot('build/art/switchbox/room.png'); await c.js(`${R}.look('console')`); await c.wait(1500); await c.shot('build/art/switchbox/table.png'); await c.close(); },
  // Dark, then the television warms up
  async room() { const c = await open('tv'); await tune(c, 'a-trip', 366.5); await c.js(`(${R}.state.wanted = 0, ${R}.state.night = true)`); await c.wait(1800);
    await c.cue(); await film(c, 'switchbox/room', 320, { act: async (f) => { await lean(c, 300 + f * 4, 500 - f * 0.6); if (f === 45) await c.js(`${R}.state.wanted = 1`); if (f === 130) await c.js(`${R}.state.night = false`); } }); await c.close(); },
  async switch() { const c = await open('tv'); await tune(c, 'a-trip', 371); await c.js(`${R}.look('console')`); await c.wait(1500);
    await film(c, 'switchbox/switch', 260, { act: async (f) => { if (f === 70 || f === 160) { await turn(c, f === 70 ? 'radio' : 'tv'); await c.js(`${R}.look('console')`); } if (f === 230) await c.js(`${R}.look('couch')`); await lean(c, 960 + f * 2, 500); } , camera: (t) => [1240 - 230 * t, 700 - 130 * t, 1300 + 460 * t] }); await c.close(); },
  async channels() { const c = await open('tv'); await tune(c, 'a-trip', 366); for (const n of [5, 6, 7, 8, 10, 4]) { await channel(c, n); await c.wait(900); } await c.js(`${R}.look('tv')`); await c.wait(1500);
    const at = { 100: 5, 160: 6, 220: 7, 280: 8 }; await c.cue(); await film(c, 'switchbox/channels', 360, { act: async (f) => { if (at[f]) { await channel(c, at[f]); await c.js(`${R}.look('tv')`); } } }); await c.close(); },
  async radio() { const c = await open('tv'); await turn(c, 'radio'); if (!await c.until('switchbox.state().radio', 20000)) throw new Error('no stream'); await c.js(`${R}.look('couch')`); await c.wait(2500);
    await film(c, 'switchbox/radio', 330, { act: async (f) => { if (f === 12) await c.js(`${R}.look('radio')`); await lean(c, 700 + f * 2, 540); } }); await c.close(); },
  async lights() { const c = await open('tv'); await turn(c, 'radio'); if (!await c.until('switchbox.state().radio', 20000)) throw new Error('no stream'); await c.js(`[...document.querySelectorAll('#do button')].find((b) => /Full/.test(b.textContent)).click()`); await c.wait(4000);
    await film(c, 'switchbox/lights', 330, { act: async (f) => { if (f && f % 80 === 0) await c.js('document.getElementById("next").click()'); } }); await c.close(); },
  // Along the shelf, one cartridge out, into the console, and on
  async shelf() { const c = await open('games'); await c.wait(1500); const ids = ['wake-diver', 'numeron', 'dot-and-dash', 'county-seat', 'still-life', 'lot-and-block', 'last-spur'];
    await film(c, 'switchbox/shelf', 640, { act: async (f) => { if (f < 70 && f % 10 === 0) await c.js(`${R}.point('${ids[f / 10]}')`); if (f === 80) await c.js(`(()=>{const b=[...document.querySelectorAll('#names li')].find((l) => l.dataset.id === 'last-spur').querySelector('button'); b.click();})()`); if (f === 165) await c.js(`[...document.querySelectorAll('#do button')].find((b) => /Plug/.test(b.textContent)).click()`); } });
    console.log(await c.js('JSON.stringify(switchbox.state())')); await c.close(); },
  // Last Spur, played with the page's own keys
  async ride() { const c = await open('play/last-spur'); await c.js(`[...document.querySelectorAll('#do button')].find((b) => /Plug/.test(b.textContent)).click()`); await c.wait(6500);
    const tap = async (k, f, a, b) => { if (f === a || f === b) await c.js(`switchbox.play.press('${k}', ${f === a})`); };
    await film(c, 'switchbox/ride', 900, { act: async (f) => { await tap('fire', f, 40, 48); await tap('fire', f, 160, 168); await tap('fire', f, 280, 288); await tap('right', f, 340, 760); if (f === 600) await c.js(`${R}.look('full')`); } }); await c.close(); },
};
fs.mkdirSync('build/art/switchbox', { recursive: true });
const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(scenes);
const queue = [...want]; await Promise.all(Array.from({ length: 3 }, async () => { while (queue.length) await scenes[queue.shift()](); }));
