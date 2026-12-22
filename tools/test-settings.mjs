// Tries playing by hand, and the settings window with a pretend AI service.   node tools/test-settings.mjs
import http from 'node:http'; import fs from 'node:fs'; import { spawn } from 'node:child_process'; import { chrome, mine } from './chrome.mjs';
let bad = 0; const check = (ok, what) => { console.log(`${ok ? 'ok ' : 'BAD'} ${what}`); if (!ok) bad++; };
const asked = [], wav = () => { const n = 24000, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(24000, 24); b.writeUInt32LE(48000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.sin(i / 20) * 9000, 44 + i * 2); return b; };
const fake = http.createServer(async (q, r) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }; if (q.method === 'OPTIONS') { r.writeHead(204, cors); return r.end(); }
  let b = ''; for await (const c of q) b += c; asked.push({ url: q.url, auth: q.headers.authorization, body: JSON.parse(b) });
  if (q.url.endsWith('/chat/completions')) { r.writeHead(200, { ...cors, 'content-type': 'application/json' }); return r.end(JSON.stringify({ choices: [{ message: { content: '```json\n{"story":["One","Two","Three"],"cards":["A","B","C"],"pictures":["x","y","z"]}\n```' } }] })); }
  if (q.url.endsWith('/audio/speech')) { r.writeHead(200, { ...cors, 'content-type': 'audio/wav' }); return r.end(wav()); }
  if (q.url.endsWith('/images/generations')) { r.writeHead(200, { ...cors, 'content-type': 'application/json' }); return r.end(JSON.stringify({ data: [{ b64_json: fs.readFileSync('site/example/wire.jpg').toString('base64') }] })); }
  r.writeHead(500, cors); r.end();
}).listen(0, '127.0.0.1'); await new Promise((r) => fake.on('listening', r));
const port = 3100 + Math.floor(Math.random() * 200), srv = mine(spawn('node', ['tools/serve.mjs'], { env: { ...process.env, PORT: port }, stdio: 'ignore' })); await new Promise((r) => setTimeout(r, 900));
const c = await chrome(`http://localhost:${port}/`, { width: 1440, height: 1400 }), phone = await chrome(`http://localhost:${port}/`, { width: 375, height: 1900, mobile: true });
const js = (s) => c.js(s), says = () => js('document.getElementById("message").textContent');
try {
  await c.wait(1500); check(await phone.js('document.documentElement.scrollWidth<=innerWidth'), 'no sideways scrolling on a phone'); await phone.shot('build/test/phone.png');
  await c.choose('site/example/last-spur.bin'); await js('document.getElementById("type").value="bankswitch_3E"');
  check(await c.until('document.getElementById("play").textContent==="Pause"', 240000), 'a trailer from a chosen file');
  await js('document.getElementById("settings-open").click()'); await c.wait(300); await c.shot('build/test/settings.png');
  const url = `http://127.0.0.1:${fake.address().port}/v1`;
  await js(`(()=>{for(const k of ["words","pictures","voice"]){document.querySelector('[name="'+k+'-url"]').value="${url}";document.querySelector('[name="'+k+'-key"]').value="test-key"}document.querySelector('#settings button[value=keep]').click()})()`); await c.wait(200);
  check(await js('!!sessionStorage.getItem("trailerwright-services")&&!localStorage.getItem("trailerwright-services")'), 'without Remember, settings last only as long as the tab');
  await js('document.getElementById("about").value="A cowboy game."');
  const press = (n) => js(`[...document.querySelectorAll("#ai button")].find(b=>b.textContent===${JSON.stringify(n)}).click()`), idle = () => c.until('[...document.querySelectorAll("#ai button")].every(b=>!b.disabled)', 60000);
  await press('Write the words'); await idle(); check(await js('document.getElementById("w-story1").value') === 'Two', 'words: ' + await says());
  await press('Paint the pictures'); await idle(); check(await js('document.querySelectorAll(".pic.has").length') === 3, 'pictures: ' + await says());
  await press('Speak the lines'); await idle(); check(asked.filter((a) => a.url.endsWith('speech')).length === 7, 'voice: ' + await says());
  check(asked.length > 9 && asked.every((a) => a.auth === 'Bearer test-key'), 'the key goes only to the address it was given for');
  check(!c.asked.some((u) => u.includes('test-key')), 'and is never in a web address');
  await js('document.getElementById("seek").value=49;document.getElementById("seek").dispatchEvent(new Event("input"))'); await js('document.getElementById("make").scrollIntoView()'); await c.shot('build/test/credits.png');
  await js('document.getElementById("self").click()'); await c.wait(1500); await c.key(' ', 'Space', 32); for (let i = 0; i < 8; i++) { await c.key('ArrowUp', 'ArrowUp', 38, 1200); await c.key('ArrowRight', 'ArrowRight', 39, 700); } await c.key('Enter', 'Enter', 13);
  check(await c.until('document.getElementById("play").textContent==="Pause"', 180000), 'a trailer from playing by hand ' + await says());
  await js('document.getElementById("settings-open").click();document.getElementById("forget").click()'); check(await js('!sessionStorage.getItem("trailerwright-services")'), 'Forget everything does');
  check(!c.errors.length && !phone.errors.length, 'no errors on the page ' + c.errors.join('|').slice(0, 300));
} finally { await c.close(); await phone.close(); srv.kill(); fake.close(); }
process.exit(bad ? 1 : 0);
