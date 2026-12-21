// Films Cartwright, the game maker, for its trailer: its starter game made from an empty project, with real clicks in the real app.
//   node tools/plans/cartwright.mjs [scene ...]       scenes: first player ghost walls rules music press; roms saves the cartridges
// Each frame of the film is one picture of the page, so the pointer is smooth however slow the computer is.
// Writes build/clips/cartwright/SCENE.mkv (1920 by 1080, 60 a second), and build/roms/cartwright-*.bin from the app's own Download ROM.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chrome } from '../chrome.mjs';

const URL = process.env.CARTWRIGHT || 'https://cartwright.retroverse.studio/app/';
const OUT = 'build/clips/cartwright', ROMS = 'build/roms', W = 1880, H = 900, EDGE = 300;     // the app is 1280 wide, with dark space each side for the camera
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(ROMS, { recursive: true });
const { starter, others } = JSON.parse(fs.readFileSync(new global.URL('./cartwright.json', import.meta.url)));
const bits = (rows, n) => [...rows, ...Array(n - rows.length).fill('.'.repeat(rows[0]?.length ?? 8))].map((r) => [...r].map((c) => c === '#'));
const blank = (w, h) => Array(h).fill('.'.repeat(w));

/** The starter as the app keeps it, with some parts swapped. */
function project(p = {}) {
  const s = structuredClone(starter), o = { ...s.look, ...p };
  const out = { ...s.rest, name: o.name, backgroundColor: o.sky, playfieldColor: o.wall, playfield: bits(o.walls, 11), rules: o.rules, song: o.song, playSong: !!o.playSong };
  out.player = { ...out.player, sprite: { rows: bits(o.player, 16), color: o.playerColor }, ...(o.playerAt ?? {}) };
  out.enemy = { ...out.enemy, name: o.enemyName, sprite: { rows: bits(o.enemy, 16), color: o.enemyColor }, ...(o.enemyAt ?? {}) };
  return out;
}
const quiet = { ...starter.look.song, channels: starter.look.song.channels.map((c) => ({ ...c, notes: c.notes.map(() => null) })) };

/** The app, open at a tab with this project in it. */
async function open(p, tab) {
  const c = await chrome('about:blank', { width: W, height: H });
  await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `delete window.showSaveFilePicker; if (!sessionStorage.began) { sessionStorage.began = 1; localStorage['cartwright.guide'] = 'done'; localStorage['cartwright.tab'] = ${JSON.stringify(tab)}; localStorage['cartwright.project.v1'] = ${JSON.stringify(JSON.stringify(p))}; }` });
  await c.send('Page.navigate', { url: URL });
  if (!await c.until(`!!document.querySelector('#panel-${tab} [role=grid], #panel-${tab} .cards')`, 30000)) throw new Error('the app did not open');
  await c.js(`document.body.style.padding = '0 ${EDGE}px', document.fonts.ready`); await c.wait(500);
  await c.js(`(() => { const d = document.createElement('div'); d.id = 'pointer'; d.style.cssText = 'position:fixed;left:0;top:0;width:26px;height:30px;z-index:99999;pointer-events:none;filter:drop-shadow(0 2px 3px #000a)';
    d.innerHTML = '<svg viewBox="0 0 26 30" width="26" height="30"><path d="M2 1 L2 23 L7.5 18 L11 26.5 L15 24.8 L11.5 16.5 L19 16 Z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>'; document.body.append(d); })()`);
  return c;
}

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const between = (a, b, t) => a + (b - a) * t;
/** The camera: [middle x, middle y, how wide], from one to the other. */
const look = (a, b) => (t) => { const s = smooth(t); return [0, 1, 2].map((i) => between(a[i], b[i], s)); };

async function film(name, c, frames, camera, act) {
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', '60', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '10', '-g', '30', '-pix_fmt', 'yuv420p', `${OUT}/${name}.mkv`], { stdio: ['pipe', 'inherit', 'inherit'] }), closed = once(ff, 'close');
  let at = [W * 0.6, H * 0.8], down = false, moving = null;
  const mouse = (type, more = {}) => c.send('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', buttons: down ? 1 : 0, clickCount: 1, ...more });
  const hand = {
    put(x, y) { at = [x, y]; },
    /** Glide to a place over so many frames. */
    go(to, n) { moving = { from: [...at], to, n, i: 0 }; },
    async press() { down = true; await mouse('mousePressed'); },
    async lift() { down = false; await mouse('mouseReleased'); },
    async click() { await this.press(); await this.lift(); },
    async jump(x, y) { at = [x, y]; await mouse('mouseMoved'); },
    get at() { return at; },
  };
  const scroll = await c.js('scrollY');              // pictures are cut from the page, and the pointer lives in the window
  for (let f = 0; f < frames; f++) {
    if (moving) { const s = smooth(++moving.i / moving.n); at = [between(moving.from[0], moving.to[0], s), between(moving.from[1], moving.to[1], s)]; await mouse('mouseMoved'); if (moving.i >= moving.n) moving = null; }
    await act(f, hand);
    await c.js(`(document.querySelector('#pointer').style.transform = 'translate(${at[0] - 2}px,${at[1] - 1}px)', new Promise((r) => requestAnimationFrame(() => r(1))))`);
    const [x, y, w] = camera(f / (frames - 1)), h = w * 9 / 16;
    const { data } = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, clip: { x: x - w / 2, y: Math.max(0, y - h / 2) + scroll, width: w, height: h, scale: 1920 / w } });
    if (!ff.stdin.write(Buffer.from(data, 'base64'))) await once(ff.stdin, 'drain');
  }
  ff.stdin.end(); await closed;
  fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ frames, width: 1920, height: 1080, marks: {} }));
  if (c.errors.length) throw new Error(name + ': ' + c.errors.join(' '));
  await c.close(); console.log(name, frames);
}

const box = (c, sel, n = 0) => c.js(`(() => { const r = document.querySelectorAll(${JSON.stringify(sel)})[${n}].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height]; })()`);
/** Where each square of a grid is, from the corners of the first and the last. */
async function grid(c, n, rows, cols, cell = '[data-r="0"][data-c="0"]', last = `[data-r="${rows - 1}"][data-c="${cols - 1}"]`) {
  const g = `[role=grid]`, find = (s) => c.js(`(() => { const r = document.querySelectorAll('.tab-panel:not([hidden]) ${g}')[${n}].querySelector(${JSON.stringify(s)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  const a = await find(cell), b = await find(last);
  return (r, k) => [between(a[0], b[0], cols > 1 ? k / (cols - 1) : 0), between(a[1], b[1], rows > 1 ? r / (rows - 1) : 0)];
}
/** The squares to fill, row by row, turning at each end as a hand would. */
const cells = (rows) => rows.flatMap((row, r) => { const on = [...row].flatMap((v, k) => (v === '#' ? [[r, k]] : [])); return r % 2 ? on.reverse() : on; });
const S = starter.look;

const scenes = {
  // An empty grid, a pointer, and the first few squares.
  async first() {
    const c = await open(project({ player: blank(8, 1), enemy: blank(8, 1), walls: blank(32, 11), rules: [], song: quiet }), 'sprites');
    const at = await grid(c, 0, 16, 8), todo = cells(S.player).slice(0, 6), when = [140, 172, 200, 222, 244, 264], mid = at(3.2, 3.5);
    await film('first', c, 300, look([mid[0] + 70, mid[1] + 20, 560], [mid[0] + 10, mid[1] - 25, 350]), async (f, hand) => {
      if (f === 0) { hand.put(mid[0] + 330, mid[1] + 210); }
      if (f === 40) hand.go(at(...todo[0]), 85);
      const i = when.indexOf(f);
      if (i >= 0) { await hand.click(); if (todo[i + 1]) hand.go(at(...todo[i + 1]), when[i + 1] - f - 5); }
    });
  },
  // The rest of the player.
  async player() {
    const all = cells(S.player), begun = blank(8, 8).map((r) => [...r]); for (const [r, k] of all.slice(0, 6)) begun[r][k] = '#';
    const c = await open(project({ player: begun.map((r) => r.join('')), enemy: blank(8, 1), walls: blank(32, 11), rules: [], song: quiet }), 'sprites');
    await sweep(c, 'player', 0, 16, all.slice(6), 150, 4, (m) => look([m[0] + 10, m[1] - 95, 350], [m[0] + 110, m[1] - 55, 560]));
  },
  async ghost() {
    const c = await open(project({ enemy: blank(8, 1), walls: blank(32, 11), rules: [], song: quiet }), 'sprites');
    await c.js(`window.scrollTo(0, document.querySelectorAll('#panel-sprites .panel')[1].getBoundingClientRect().top - 90)`); await c.wait(200);
    await sweep(c, 'ghost', 1, 16, cells(S.enemy), 120, 4, (m) => look([m[0] + 60, m[1] - 90, 420], [m[0] + 130, m[1] - 60, 620]));
  },
  async walls() {
    const c = await open(project({ walls: blank(32, 11), rules: [], song: quiet }), 'screen');
    const line = (r0, k0, r1, k1) => { const n = Math.max(Math.abs(r1 - r0), Math.abs(k1 - k0)); return Array.from({ length: n + 1 }, (_, i) => [r0 + (r1 - r0) * i / (n || 1), k0 + (k1 - k0) * i / (n || 1)]); };
    const todo = [...line(0, 0, 0, 31), ...line(1, 31, 10, 31), ...line(10, 30, 10, 0), ...line(9, 0, 1, 0), ...line(3, 8, 3, 11), ...line(3, 20, 3, 23), ...line(7, 23, 7, 20), ...line(7, 11, 7, 8)];
    const at = await grid(c, 0, 11, 32), mid = at(5, 15.5);
    await film('walls', c, 150, look([mid[0] - 40, mid[1] - 10, 540], [mid[0] + 10, mid[1], 610]), await painter(c, todo, at, 150, 6));
  },
  async rules() {
    const c = await open(project({ rules: [] }), 'rules');
    const set = (sel, v) => c.js(`(() => { const all = [...document.querySelectorAll('#panel-rules article')], e = all.at(-1).querySelectorAll('${sel}'); const s = e[e.length - 1]; s.value = ${JSON.stringify(v)}; if (s.value !== ${JSON.stringify(v)}) { const o = [...s.options].find((o) => o.__value === ${JSON.stringify(v)} || o.textContent === ${JSON.stringify(v)} || String(o.__value) === ${JSON.stringify(v)}); if (o) s.value = o.value; } s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    const add = `[...document.querySelectorAll('#panel-rules .cards > button')].at(-1)`, more = `[...document.querySelectorAll('#panel-rules article')].at(-1).querySelector('button.add')`, last = `(() => { const s = [...document.querySelectorAll('#panel-rules article')].at(-1).querySelectorAll('.then select[aria-label="Do this"]'); return s[s.length - 1]; })()`;
    const where = (js) => c.js(`(() => { const r = ${js}.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
    // [what the pointer goes to, then what happens there]
    const click = (hand) => hand.click(), pick = (v) => () => set('.then select[aria-label="Do this"]', v), when = (v) => () => set('select[aria-label="When this happens"]', v), whenBox = `[...document.querySelectorAll('#panel-rules article')].at(-1).querySelector('select')`;
    const todo = [[add, click], [last, pick('lose-life')], [more, click], [last, pick('sound')], [last, () => set('select[aria-label="Sound"]', 'boom')], [more, click], [last, pick('player-home')],
      [add, click], [whenBox, when('timer')], [last, pick('score')], [add, click], [whenBox, when('no-lives')], [last, pick('game-over')]];
    const start = await where(add), step = 12;
    await film('rules', c, 165, look([start[0] + 190, start[1] + 20, 560], [start[0] + 260, start[1] + 180, 800]), async (f, hand) => {
      if (f === 0) hand.put(start[0] + 120, start[1] + 90);
      const i = Math.floor(f / step), k = f % step; if (!todo[i]) return;
      if (k === 0) hand.go(await where(todo[i][0]), step - 3);
      if (k === step - 2) await todo[i][1](hand);
    });
  },
  // One note for each two steps of the tune, so the pictures keep time with the cartridge's own sound.
  async music() {
    const c = await open(project({ song: quiet }), 'music');
    await c.js(`(() => { const a = [...document.querySelectorAll('#panel-music label')].find((l) => /Let me hear/.test(l.textContent)).querySelector('input'); if (a.checked) a.click(); window.scrollTo(0, document.querySelector('#panel-music .roll').getBoundingClientRect().top - 110); })()`); await c.wait(300);
    const notes = S.song.channels[0].notes.flatMap((n, s) => (n ? [[n, s]] : [])).slice(0, 12);
    const spots = JSON.parse(await c.js(`(() => { const rolls = document.querySelector('#panel-music .roll'); return JSON.stringify(${JSON.stringify(notes)}.map(([n, s]) => { const id = ${JSON.stringify(names())}[n.audc + ':' + n.audf]; const row = [...rolls.querySelectorAll('.label')].findIndex((l) => l.textContent.replace(/[+−]\\d+$/, '').trim() === id); const e = rolls.querySelector('[data-row="' + row + '"][data-step="' + s + '"]'); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })); })()`));
    if (spots.some((s) => !s)) throw new Error('a note has no row');
    const mid = [(spots[0][0] + spots.at(-1)[0]) / 2, (Math.min(...spots.map((s) => s[1])) + Math.max(...spots.map((s) => s[1]))) / 2];
    await film('music', c, 165, look([mid[0] - 60, mid[1], 480], [mid[0] + 10, mid[1] + 10, 600]), async (f, hand) => {
      const i = Math.floor(f / 14), k = f % 14;
      if (f === 0) { await hand.jump(...spots[0]); }
      if (k === 0 && spots[i]) { await hand.click(); if (spots[i + 1]) hand.go(spots[i + 1], 12); }
    });
  },
  // Everything is there. The pointer goes to Play and presses it on the last frames.
  async press() {
    const c = await open(project({}), 'screen'), play = await box(c, 'header button.primary, .topbar button.primary, button.primary');
    await film('press', c, 225, look([EDGE + 640, 360, 1280], [play[0] - 10, play[1] + 60, 330]), async (f, hand) => {
      if (f === 0) hand.put(EDGE + 520, 560);
      if (f === 50) hand.go([play[0] + 12, play[1] + 4], 120);
      if (f === 215) await hand.press();
    });
  },
  // The app's own cartridges: the starter with its tune in it, the tune alone, and other games made the same way.
  async roms() {
    const save = async (name, p, tab) => {
      const c = await open(p, tab);
      await c.js(`[...document.querySelectorAll('button')].find((b) => /Download ROM/.test(b.textContent)).click()`);
      let got; for (let i = 0; i < 150 && !got; i++) { await c.wait(200); got = fs.readdirSync(c.saved).find((f) => /\.(bin|a26)$/.test(f)); }
      if (!got) throw new Error(name + ': nothing was saved. ' + await c.js(`document.querySelector('.play')?.innerText`));
      fs.copyFileSync(path.join(c.saved, got), `${ROMS}/cartwright-${name}.bin`); console.log(name, fs.statSync(`${ROMS}/cartwright-${name}.bin`).size, 'bytes'); await c.close();
    };
    await save('starter', project({ playSong: true }), 'sprites'); await save('tune', project({}), 'music');
    for (const [name, p] of Object.entries(others)) await save(name, project(p), 'sprites');
  },
};
/** Which row of the grid each pitch is on, by the app's own names for them. */
function names() { return { '4:29': 'C5', '4:23': 'E5', '4:19': 'G5', '4:14': 'C6', '12:11': 'A4', '12:14': 'F4', '4:26': 'D5' }; }

/** Fill squares quickly: the pointer visits them all, evenly, between the first frames and the last. */
async function painter(c, todo, at, frames, lead) {
  let done = 0; const end = frames - 14;
  return async (f, hand) => {
    if (f === 0) await hand.jump(...at(...todo[0]));
    const want = Math.min(todo.length, Math.floor((f - lead) / (end - lead) * todo.length));
    for (; done < want; done++) { await hand.jump(...at(...todo[done])); await hand.click(); }
  };
}
async function sweep(c, name, n, rows, todo, frames, lead, camera) {
  const at = await grid(c, n, rows, 8);
  await film(name, c, frames, camera(at(6, 3.5)), await painter(c, todo, at, frames, lead));
}

const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(scenes);
for (const bad of want.filter((w) => !scenes[w])) throw new Error('no scene called ' + bad);
const queue = [...want]; await Promise.all(Array.from({ length: 3 }, async () => { while (queue.length) await scenes[queue.shift()](); }));
