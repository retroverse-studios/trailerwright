#!/usr/bin/env node
// Play a 2600 cartridge from a script and save named clips, with sound.
//
//   node tools/record.mjs ROM PLAY.txt OUTDIR [--sym FILE.sym] [--sheet]
//
// Each clip becomes OUTDIR/<name>.mkv (lossless, the emulator's own pixels)
// and OUTDIR/<name>.wav (what the console's sound chip played).
// --sheet also saves OUTDIR/<name>.png, twelve frames of the clip at a glance.
//
// A play script has one step per line; # starts a comment.
//
//   cart 3E                      cartridge type, only if it is not recognised
//   wait 60                      let 60 frames pass (60 is one second)
//   press down                   push and let go; also: press down+fire
//   hold up 90                   hold for 90 frames
//   hold right until st_rx>=54   hold until a game variable gets there
//   wait until sh_state==2       (a name from the .sym file, or $CA)
//   clip title                   start a clip called "title"
//   mark shot                    note this moment, so the trailer can place it on a beat
//   cut                          end it
//
// Buttons: up down left right fire select reset.
// "until" gives up after 900 frames, or after "max N".

import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const unwrap = (m) => { while (m && typeof m === 'object' && 'default' in m) m = m.default; return m; };
const load = (p) => unwrap(require(`6502.ts/lib/machine/stella/${p}`));
const die = (m) => { console.error(m); process.exit(1); };

const argv = process.argv.slice(2);
const sheet = argv.includes('--sheet');
const symAt = argv.indexOf('--sym');
const symFile = symAt >= 0 ? argv[symAt + 1] : null;
const [romFile, playFile, outDir] = argv.filter((a, i) => !a.startsWith('--') && (symAt < 0 || i !== symAt + 1));
if (!outDir) die('usage: record.mjs ROM PLAY.txt OUTDIR [--sym FILE.sym] [--sheet]');

const symbols = new Map();
if (symFile) for (const l of fs.readFileSync(symFile, 'utf8').split('\n')) {
  const m = /^(\S+)\s+([0-9a-fA-F]{4})\b/.exec(l);
  if (m) symbols.set(m[1], parseInt(m[2], 16));
}
const steps = fs.readFileSync(playFile, 'utf8').split('\n')
  .map((l, i) => ({ n: i + 1, w: l.replace(/#.*/, '').trim().split(/\s+/).filter(Boolean) })).filter((s) => s.w.length);

// ---------- the console ----------
const Board = load('Board'), Config = load('Config');
const Factory = load('cartridge/CartridgeFactory'), Info = load('cartridge/CartridgeInfo');
const cartStep = steps.find((s) => s.w[0] === 'cart');
let type;
if (cartStep) {
  const want = cartStep.w[1].toLowerCase();
  type = Object.values(Info.CartridgeType).find((t) => typeof t === 'string' && [want, `bankswitch_${want}`].includes(t.toLowerCase()));
  if (!type) die(`Unknown cartridge type ${cartStep.w[1]}`);
}
const cart = await new Factory().createCartridge(new Uint8Array(fs.readFileSync(romFile)), type);
const board = new Board(Config.create({ tvMode: 0, pcmAudio: true }), cart);
const video = board.getVideoOutput(), bus = board.getBus();
const W = video.getWidth(), H = video.getHeight();
const pcm = board.getPCMChannel();
const RATE = Math.round(pcm.getSampleRate());

let picture = null, frames = 0, clip = null;
video.setSurfaceFactory(() => {
  const px = new Uint32Array(W * H);
  const s = { getWidth: () => W, getHeight: () => H, getBuffer: () => px, getByteOrder: () => 0, fill(v) { px.fill(v); return s; } };
  return s;
});
video.newFrame.addHandler((s) => { frames++; picture = Buffer.from(s.getBuffer().slice().buffer); });
pcm.setFrameBufferFactory(() => {
  const content = new Float32Array(64);
  return { getLength: () => 64, getContent: () => content, getSampleRate: () => RATE, replaceUnderlyingBuffer() {} };
});
pcm.newFrame.addHandler((b) => { if (clip) clip.sound.push(Float32Array.from(b.getContent())); });
board.setAudioEnabled(true);
pcm.setActive(true);
board.boot();

const joy = board.getJoystick0(), panel = board.getControlPanel();
const buttons = {
  left: joy.getLeft(), right: joy.getRight(), up: joy.getUp(), down: joy.getDown(), fire: joy.getFire(),
  select: panel.getSelectSwitch?.() ?? panel.getSelectButton(), reset: panel.getResetButton(),
};
async function frame(held = []) {
  for (const [name, b] of Object.entries(buttons)) b.toggle(held.includes(name));
  const was = frames;
  for (let i = 0; frames === was; i++) {
    if (i > 2000) die(`The game stopped drawing at frame ${frames}.`);
    board.tick(228);
  }
  if (clip && !clip.ff.stdin.write(picture)) await once(clip.ff.stdin, 'drain');
  if (clip) clip.n++;
}

// ---------- clips ----------
function start(name) {
  const file = path.join(outDir, `${name}.mkv`);
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb0', '-s', `${W}x${H}`, '-r', '60', '-i', '-',
    '-c:v', 'ffv1', '-pix_fmt', 'bgr0', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  clip = { name, ff, n: 0, marks: {}, sound: [], done: once(ff, 'close') };
}
async function cut() {
  const c = clip; clip = null;
  c.ff.stdin.end();
  const [code] = await c.done;
  if (code) die(`ffmpeg could not save ${c.name}`);
  const total = c.sound.reduce((n, b) => n + b.length, 0), pcm16 = Buffer.alloc(44 + total * 2);
  pcm16.write('RIFF', 0); pcm16.writeUInt32LE(36 + total * 2, 4); pcm16.write('WAVEfmt ', 8);
  pcm16.writeUInt32LE(16, 16); pcm16.writeUInt16LE(1, 20); pcm16.writeUInt16LE(1, 22); pcm16.writeUInt32LE(RATE, 24);
  pcm16.writeUInt32LE(RATE * 2, 28); pcm16.writeUInt16LE(2, 32); pcm16.writeUInt16LE(16, 34);
  pcm16.write('data', 36); pcm16.writeUInt32LE(total * 2, 40);
  let o = 44, peak = 0;
  for (const b of c.sound) for (const v of b) { peak = Math.max(peak, Math.abs(v)); pcm16.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), o); o += 2; }
  fs.writeFileSync(path.join(outDir, `${c.name}.wav`), pcm16);
  fs.writeFileSync(path.join(outDir, `${c.name}.json`), JSON.stringify({ frames: c.n, width: W, height: H, marks: c.marks }));
  if (sheet) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(outDir, `${c.name}.mkv`), '-vf',
    `select='not(mod(n,${Math.max(1, Math.floor(c.n / 12))}))',scale=320:${H}:flags=neighbor,tile=4x3`, '-frames:v', '1', '-update', '1', path.join(outDir, `${c.name}.png`)]);
  console.log(`${c.name}: ${(c.n / 60).toFixed(1)} s, sound peak ${peak.toFixed(2)}`);
}

// ---------- the script ----------
function condition(text, n) {
  const m = /^(\$?\w+)(==|!=|>=|<=|>|<)(\d+)$/.exec(text ?? '');
  if (!m) die(`Line ${n}: "until" needs something like room==3`);
  const at = m[1][0] === '$' ? parseInt(m[1].slice(1), 16) : symbols.get(m[1]);
  if (at === undefined) die(`Line ${n}: no variable called ${m[1]}`);
  const v = Number(m[3]);
  const ops = { '==': (a) => a === v, '!=': (a) => a !== v, '>=': (a) => a >= v, '<=': (a) => a <= v, '>': (a) => a > v, '<': (a) => a < v };
  return () => ops[m[2]](bus.peek(at));
}
async function run(held, rest, n) {
  if (rest[0] !== 'until') { for (let i = Number(rest[0]); i > 0; i--) await frame(held); return; }
  const ok = condition(rest[1], n), max = rest[2] === 'max' ? Number(rest[3]) : 900;
  for (let i = 0; !ok(); i++) {
    if (i >= max) { console.log(`line ${n}: gave up waiting for ${rest[1]}`); return; }
    await frame(held);
  }
}
fs.mkdirSync(outDir, { recursive: true });
for (const { n, w } of steps) {
  const [verb, ...rest] = w;
  const held = () => rest[0].split('+').map((b) => (b in buttons ? b : die(`Line ${n}: unknown button ${b}`)));
  if (verb === 'wait') await run([], rest, n);
  else if (verb === 'hold') await run(held(), rest.slice(1), n);
  else if (verb === 'press') { const h = held(); for (let i = 0; i < 4; i++) await frame(h); for (let i = 0; i < 4; i++) await frame(); }
  else if (verb === 'clip') { if (clip) await cut(); start(rest[0]); }
  else if (verb === 'mark') { if (!clip) die(`Line ${n}: mark needs a clip`); clip.marks[rest[0]] = clip.n / 60; }
  else if (verb === 'cut') await cut();
  else if (verb !== 'cart') die(`Line ${n}: unknown step "${verb}"`);
}
if (clip) await cut();
console.log(`${frames} frames played`);
