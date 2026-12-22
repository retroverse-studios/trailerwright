// Tries the page in a real Chrome: load a cartridge, get a trailer, save it, look at the file.
//   node tools/test-app.mjs [ROM ...]        (default: the Last Spur example)
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chrome, mine } from './chrome.mjs';

const out = path.resolve('build/test'); fs.mkdirSync(out, { recursive: true });
const port = 2700 + Math.floor(Math.random() * 200), server = mine(spawn('node', ['tools/serve.mjs'], { env: { ...process.env, PORT: port }, stdio: 'ignore' }));
let bad = 0; const check = (ok, what) => { console.log(`${ok ? 'ok ' : 'BAD'} ${what}`); if (!ok) bad++; };
const roms = process.argv.slice(2);
try {
  for (let i = 0; i < 40; i++) { try { await fetch(`http://localhost:${port}/`); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  if (!roms.length) {
    const no = await fetch(`http://localhost:${port}/api/services`); check(no.status === 403, 'the local server refuses a request that is not from its page');
  }
  await Promise.all((roms.length ? roms : [null]).map(async (rom) => {
    const c = await chrome(`http://localhost:${port}/`, { width: 1440, height: 900 }), name = rom ? path.basename(rom).replace(/\.[^.]+$/, '') : 'last-spur', began = Date.now();
    try {
      if (!rom) await c.shot(`${out}/page-start.png`);
      if (rom) await c.choose(rom); else await c.js('document.getElementById("try").click()');
      const ready = await c.until('!document.getElementById("deck").hidden && document.getElementById("busy").hidden', 240000);
      check(ready, `${name}: a trailer in ${((Date.now() - began) / 1000).toFixed(1)} s ${await c.js('document.getElementById("message").textContent')}`);
      if (!ready) return;
      check(await c.until('document.getElementById("play").textContent==="Pause"', 20000), `${name}: it plays by itself`);
      if (!rom) await c.shot(`${out}/page-ready.png`);
      await c.js('document.getElementById("size").value="720";document.getElementById("save").click()'); const t = Date.now();
      await c.until('/^Saved|cannot|failed/i.test(document.getElementById("message").textContent)', 240000);
      let f; for (let i = 0; i < 50 && !f; i++) { f = fs.readdirSync(c.saved).find((n) => n.endsWith('.mp4')); if (!f) await c.wait(100); }
      check(!!f, `${name}: ${await c.js('document.getElementById("message").textContent')} in ${((Date.now() - t) / 1000).toFixed(1)} s`);
      if (f) {
        const to = `${out}/${name}.mp4`; fs.copyFileSync(path.join(c.saved, f), to);
        const info = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name:format=duration', '-of', 'csv=p=0', to], { encoding: 'utf8' }).trim().split('\n').join(' '); check(/h264.*aac.*52\.5/.test(info), `${name}: ${info}`);
        execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', to, '-vf', 'fps=1/1.46:start_time=0.5,scale=320:-2,tile=6x6', '-frames:v', '1', '-update', '1', `${out}/${name}.png`]);
      }
      const errors = c.errors.filter((e) => !/favicon/.test(e)); check(!errors.length, `${name}: no errors on the page ${errors.join(' | ').slice(0, 400)}`);
    } finally { await c.close(); }
  }));
} finally { server.kill(); }
process.exit(bad ? 1 : 0);
