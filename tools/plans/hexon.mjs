#!/usr/bin/env node
// Three readings in HEXON, for its trailer.
//   node build/plans/hexon.mjs ROM SYM
// The coins are the cartridge's own and nothing here changes them. How they land depends on the frame the button is let
// go, so the plan reads the console's random number while they shake, works out how they would land, and lets go when
// that is the line the story needs. A person can only do that by luck.
// The steps are printed, and what is on the screen, and when, goes to stderr.
import fs from 'node:fs';
import { makeConsole } from '../../app/console.js';
import { written } from './written.mjs';

const [romFile, symFile] = process.argv.slice(2), rom = new Uint8Array(fs.readFileSync(romFile));
const at = Object.fromEntries(fs.readFileSync(symFile, 'utf8').split('\n').map((l) => l.match(/^(\S+)\s+([0-9a-f]{4})/)).filter(Boolean).map((m) => [m[1], parseInt(m[2], 16)]));
const [WAIT, SHAKE, THROW, COUNT, READ, TURN, AFTER, TITLE, END] = [0, 1, 2, 3, 4, 5, 6, 7, 8];

const con = await makeConsole(rom, 'bankswitch_3E', 1), held = [], p = (n, i = 0) => con.peek(at[n] + i);
const note = (what) => console.error(`${(held.length / 60).toFixed(2).padStart(7)} s  ${what}`);
const go = (keys, n = 1) => { while (n--) { const h = Object.fromEntries(keys.map((k) => [k, true])); con.frame(h); held.push(h); } }, see = (n) => go([], n);
const until = (test, what) => { let n = 0; while (!test()) { see(1); if (n++ > 600) throw new Error('waited too long for ' + what); } };
const state = (s) => until(() => p('state') === s && p('clock') > 1, 'state ' + s), press = (k) => { go([k], 4); see(4); };
// the 32 bits, and what a frame does to them: eleven steps of a shift register
const bits = () => (p('rnd') | p('rnd', 1) << 8 | p('rnd', 2) << 16 | p('rnd', 3) << 24) >>> 0;
const stir = (v) => { for (let i = 0; i < 11; i++) v = (v >>> 1 ^ (v & 1 ? MASK : 0)) >>> 0; return v; };
const MASK = (1 << 31 | 1 << 21 | 1 << 1 | 1) >>> 0;
const lands = (v) => 9 - (v & 1) - (v >> 1 & 1) - (v >> 2 & 1);
let lag = null;                                 // how many frames pass between letting go and the coins being read

function shake(want, least) {
  state(WAIT); see(14); go(['fire'], least);
  if (lag === null) {                           // the first throw is only to find that out
    const was = bits(); go([], 1); let n = 0; while (p('state') !== THROW) { if (n++ > 5) throw new Error('never let go'); see(1); }
    const got = 9 - p('faces') - p('faces', 1) - p('faces', 2); let v = was; const seen = []; for (let k = 0; k < 5; k++) { seen.push(lands(v)); v = stir(v); }
    return { got, seen };
  }
  for (let n = 0; ; n++) { let v = bits(); for (let k = 0; k < lag; k++) v = stir(v); if (lands(v) === want) break; if (n > 400) throw new Error('no ' + want); go(['fire'], 1); }
  see(1); until(() => p('state') === THROW, 'the throw');
  const got = 9 - p('faces') - p('faces', 1) - p('faces', 2); if (got !== want) throw new Error(`it is ${got} and not ${want}`);
  state(COUNT); note(`  ${want}`);
}
/** lines: six numbers from the bottom. read: how long to look at each page. */
function reading(name, lines, read) {
  note(name); lines.forEach((l, i) => shake(l, i ? 26 : 70)); state(READ);
  const page = (what, n) => { note('  ' + what); see(n); }, next = () => { until(() => p('clock') >= 21, 'the page'); press('fire'); };
  page('its halves', read); next(); page('its name', read); next(); page('how things are', read * 1.6 | 0); next();
  for (const l of lines.filter((l) => l === 6 || l === 9)) { page('a line that changes, ' + l, read); next(); }
  note('  THE TURN'); state(AFTER); page('the new name', read * 1.5 | 0); next(); page('what it is turning into', read * 2); next(); state(END); see(40);
}

// Which frame is it? Try five throws on a console of their own, and see which lag explains them all.
if (process.argv[4] === 'lag') {
  see(200); press('fire'); const all = [];
  for (let i = 0; i < 6; i++) { const t = shake(0, 20 + i * 3); all.push(t); if (i < 5) state(WAIT); }
  console.log([0, 1, 2, 3, 4].filter((k) => all.every((t) => t.seen[k] === t.got))); process.exit();
}
lag = Number(process.env.LAG ?? 1);
state(TITLE); see(200); note('the title'); press('right'); see(50); press('right'); see(50); press('right'); see(50); note('fire'); press('fire');
reading('THUNDER UNDER THE MOUNTAIN, to FIRE OVER THE LAKE', [7, 6, 8, 6, 8, 7], 100); press('fire');
reading('FIRE OVER THE LAKE, to HEAVEN', [7, 7, 6, 7, 6, 7], 80); press('fire');
reading('THE EARTH, to FIRE', [6, 8, 6, 6, 8, 6], 60); see(120);
console.log(written(held));
