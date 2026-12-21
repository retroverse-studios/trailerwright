#!/usr/bin/env node
// Trailerwright on your own computer, with your own models:  npm start
//
// Serves the page at http://localhost:2600 and looks for helpers here:
//   words     WORDS_URL (any OpenAI-style address), or Ollama if it is running
//   pictures  the limn command, set up in ~/.limn.yaml
//   voice     VOICEBOX_URL and VOICE_TOKEN, with NARRATOR as the voice (am_adam)
//   music     the canturia command, set up in ~/.canturia.yaml
// These can also go in a .env file. The page is told which were found, by name. Addresses and
// keys stay in this program, and it answers only to this computer.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile), root = path.resolve(import.meta.dirname, '..'), site = path.join(root, 'site'), PORT = Number(process.env.PORT ?? 2600);
if (fs.existsSync(path.join(root, '.env'))) for (const l of fs.readFileSync(path.join(root, '.env'), 'utf8').split('\n')) { const m = /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(l); if (m) process.env[m[1]] ??= m[2].replace(/^["']|["']$/g, ''); }
const env = process.env, command = (c) => { try { return execFileSync('which', [c], { encoding: 'utf8' }).trim(); } catch { return null; } };
const limn = command('limn'), canturia = command('canturia'), OLLAMA = (env.WORDS_URL ?? 'http://127.0.0.1:11434/v1').replace(/\/+$/, '');

async function wordsModel() {
  if (env.WORDS_MODEL) return env.WORDS_MODEL;
  try { const j = await (await fetch(OLLAMA + '/models', { headers: auth(env.WORDS_KEY), signal: AbortSignal.timeout(1500) })).json(); return j.data?.find((m) => !/embed/i.test(m.id))?.id ?? null; } catch { return null; }
}
const auth = (k) => (k ? { authorization: 'Bearer ' + k } : {});
async function services() {
  const words = await wordsModel(), out = {};
  if (words) out.words = `${env.WORDS_URL ? 'Your words model' : 'Ollama'} (${words})`;
  if (limn) out.pictures = 'Limn';
  if (env.VOICEBOX_URL) out.voice = `Voicebox (${env.NARRATOR ?? 'am_adam'})`;
  if (canturia) { out.music = 'Canturía'; if (/stable/.test(env.MUSIC_ENGINE ?? 'stable-audio')) out.musicCredit = 'Music: Powered by Stability AI'; }
  return out;
}
const temp = async (work) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'trailerwright-')); try { return await work(d); } finally { fs.rmSync(d, { recursive: true, force: true }); } };
const voicebox = async (method, p, body) => { const r = await fetch(env.VOICEBOX_URL.replace(/\/+$/, '') + p, { method, headers: { 'content-type': 'application/json', ...auth(env.VOICE_TOKEN) }, body: body && JSON.stringify(body) }); if (!r.ok) throw new Error('Voicebox answered ' + r.status); return r; };
const text = (v, max) => { const s = String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max); if (!s) throw new Error('nothing was asked for'); return s; };

const jobs = {
  async words(b) {
    const r = await fetch(OLLAMA + '/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', ...auth(env.WORDS_KEY) }, body: JSON.stringify({ messages: b.messages, temperature: b.temperature, stream: false, model: await wordsModel(), reasoning_effort: 'none' }) });
    if (!r.ok) throw new Error('the words model answered ' + r.status);
    return ['application/json', Buffer.from(await r.arrayBuffer())];
  },
  pictures: (b) => temp(async (d) => {
    const f = path.join(d, 'p.png'), a = ['generate', '-s', env.PICTURE_SIZE ?? '1344x768', '-o', f]; if (env.PICTURE_MODEL) a.push('-m', env.PICTURE_MODEL);
    await run(limn, [...a, '--', text(b.prompt, 900)], { timeout: 400000 });
    return ['image/png', fs.readFileSync(f)];
  }),
  async voice(b) {
    const want = env.NARRATOR ?? 'am_adam', list = await (await voicebox('GET', '/profiles')).json(), p = (Array.isArray(list) ? list : list.profiles).find((x) => x.preset_voice_id === want || x.name === want);
    if (!p) throw new Error(`Voicebox has no voice called ${want}`);
    const job = await (await voicebox('POST', '/generate', { profile_id: p.id, text: text(b.text, 300), language: 'en', engine: p.preset_engine ?? 'kokoro', normalize: true }));
    const j = await job.json();
    if (j.status !== 'completed') { const r = await voicebox('GET', `/generate/${j.id}/status`); let seen = ''; for await (const c of r.body) { seen += Buffer.from(c).toString(); if (/"status":\s*"(failed|error|cancelled)"/.test(seen)) throw new Error('Voicebox could not say it'); if (/"status":\s*"completed"/.test(seen)) break; } }
    return ['audio/wav', Buffer.from(await (await voicebox('GET', `/audio/${j.id}`)).arrayBuffer())];
  },
  music: (b) => temp(async (d) => {
    const f = path.join(d, 'm.mp3'), engine = env.MUSIC_ENGINE ?? 'stable-audio';
    await run(canturia, ['topic', '-g', 'cinematic orchestral trailer', '--instrumental', '-e', engine, '-t', '56', '-o', f, '--', `epic movie trailer score for a story about ${text(b.about, 300)}. Opens very quiet and lonely, low drums join and build, then huge orchestral hits, choir and brass at full power, ending on one final massive hit that rings out`], { timeout: 900000 });
    return ['audio/mpeg', fs.readFileSync(f)];
  }),
};

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.vtt': 'text/vtt', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' };
const server = http.createServer(async (q, r) => {
  const say = (code, body, type = 'text/plain; charset=utf-8', more = {}) => { r.writeHead(code, { 'content-type': type, 'content-length': Buffer.byteLength(body), ...more }); r.end(body); };
  try {
    const host = (q.headers.host ?? '').replace(/:\d+$/, ''), p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) return say(403, 'This server answers only to this computer.');
    if (p.startsWith('/api/')) {
      // Another website open in the same browser must not be able to use these.
      if (q.headers['x-trailerwright'] !== '1' || (q.headers.origin && new URL(q.headers.origin).host !== q.headers.host)) return say(403, 'Not from this page.');
      const kind = p.slice(5);
      if (kind === 'services') return say(200, JSON.stringify(await services()), 'application/json');
      if (!Object.hasOwn(jobs, kind) || q.method !== 'POST') return say(404, 'No such thing.');
      if (!(await services())[kind]) return say(503, 'Not set up on this computer.');
      let body = ''; for await (const c of q) { body += c; if (body.length > 20000) return say(413, 'Too long.'); }
      const [type, bytes] = await jobs[kind](JSON.parse(body)); return say(200, bytes, type);
    }
    const f = path.join(site, p.endsWith('/') ? p + 'index.html' : p);
    if (!f.startsWith(site + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return say(404, 'Not here.');
    const n = fs.statSync(f).size, h = { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'no-cache' }, m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? '');
    if (m && +m[1] < n) { const a = +m[1], b = m[2] ? Math.min(+m[2], n - 1) : n - 1; r.writeHead(206, { ...h, 'content-range': `bytes ${a}-${b}/${n}`, 'content-length': b - a + 1 }); return fs.createReadStream(f, { start: a, end: b }).pipe(r); }
    r.writeHead(200, { ...h, 'content-length': n }); fs.createReadStream(f).pipe(r);
  } catch (e) {
    // The full reason goes to this window; the page gets a short one with no addresses in it.
    console.error(e.stderr || e); if (!r.headersSent) say(500, e.cmd ? 'The command failed. See the window where Trailerwright is running.' : String(e.message).replace(/https?:\/\/\S+/g, 'the server'));
  }
});
server.listen(PORT, '127.0.0.1', async () => { const s = await services(); console.log(`Trailerwright: http://localhost:${PORT}\nFound here: ${Object.entries(s).filter(([k]) => k !== 'musicCredit').map(([, v]) => v).join(', ') || 'no helpers. The page still works.'}`); });
