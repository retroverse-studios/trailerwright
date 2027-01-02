#!/usr/bin/env node
// Let the page's own robot play a cartridge, and keep the whole film.
//   node tools/robot.mjs ROM OUTDIR [--cart 3E] [--seed 1] [--seconds 75] [--skip 235] [--keep 5.5] [--keeps '0-9 812.5-826'] [--left A] [--sheet]
// Writes OUTDIR/play.mkv, play.wav and play.json, with the moments it would cut from.
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { makeConsole, palette } from '../app/console.js';
import { robot, moments, change, flickers } from '../app/play.js';

const argv = process.argv.slice(2), opt = (n, d) => { const i = argv.indexOf('--' + n); return i < 0 ? d : argv.splice(i, 2)[1]; };
const cart = opt('cart', ''), seed = Number(opt('seed', 1)), seconds = Number(opt('seconds', 75)), steps = opt('steps', ''), wander = opt('wander', ''), left = opt('left', 'B'), skip = Math.round(Number(opt('skip', 0)) * 60), keep = Math.round(Number(opt('keep', 5.5)) * 60), keeps = opt('keeps', ''), si = argv.indexOf('--sheet'), sheet = si >= 0 && argv.splice(si, 1);
const [rom, out] = argv; fs.mkdirSync(out, { recursive: true });
const con = await makeConsole(new Uint8Array(fs.readFileSync(rom)), cart ? 'bankswitch_' + cart : '', 7, left), player = robot(seed * 31 + 5, { steps, wander }), frames = [];
let moved = 1;
const parts = keeps.trim().split(/\s+/).filter(Boolean).map((p) => p.split('-').map((v) => Math.round(v * 60)));      // only these parts of a long game are kept
if (parts.length) for (let f = 0, end = Math.max(...parts.map((p) => p[1])); f < end; f++) { const one = con.frame(player(f, 1)); if (parts.some(([a, b]) => f >= a && f < b)) frames.push(one); }
for (let f = 0; f < skip; f++) { const one = con.frame(player(f, 1)); if (f < keep) frames.push(one); }      // keep the opening, then jump ahead
for (let f = frames.length; f < seconds * 60 && !parts.length; f++) { frames.push(con.frame(player(f, moved))); if (f > 2) moved = change(frames[f].px, frames[f - 2].px); }
const { width: W, height: H } = con, film = { frames, width: W, height: H, start: 300 }, m = moments(film, palette, seed);
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb0', '-s', `${W}x${H}`, '-r', '60', '-i', '-', '-c:v', 'ffv1', '-g', '30', '-pix_fmt', 'bgr0', path.join(out, 'play.mkv')], { stdio: ['pipe', 'inherit', 'inherit'] }), closed = once(ff, 'close');
for (const { px } of frames) { const b = new Uint32Array(px.length); for (let i = 0; i < px.length; i++) b[i] = palette[px[i]]; if (!ff.stdin.write(Buffer.from(b.buffer))) await once(ff.stdin, 'drain'); }
ff.stdin.end(); await closed;
const n = frames.reduce((a, f) => a + f.pcm.length, 0), wav = Buffer.alloc(44 + n * 2), rate = Math.round(con.rate); let o = 44;
wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 2, 40);
for (const f of frames) for (const v of f.pcm) { wav.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), o); o += 2; }
fs.writeFileSync(path.join(out, 'play.wav'), wav);
fs.writeFileSync(path.join(out, 'play.json'), JSON.stringify({ frames: frames.length, width: W, height: H, marks: { hit: m.hit / 60 }, halves: flickers(frames), clips: m.clips.map((f) => f / 60), stills: m.stills.map((f) => f / 60), type: con.type }));
if (sheet) { const pick = [60, 220, ...m.clips.map((f) => f + 40), m.hit - 100, m.hit + 5]; execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(out, 'play.mkv'), '-vf', `select='${pick.map((f) => `eq(n,${f})`).join('+')}',scale=160:120,tile=15x1`, '-frames:v', '1', '-update', '1', path.join(out, 'sheet.png')]); }
console.log(`${path.basename(out)}: ${con.type}`);
