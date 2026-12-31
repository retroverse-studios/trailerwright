#!/usr/bin/env node
// Four readings in RUNON, for its trailer.
//   node build/plans/runon.mjs ROM SYM
// The draw is the cartridge's own and nothing here changes it. Which stone comes out depends on the frame the button is let
// go, so while the bag shakes the plan works out, from the console's random number, which one it would be now, and lets go
// when it is the one the story needs. A person can only do that by luck.
// The steps are printed, and what is on the screen, and when, goes to stderr.
import fs from 'node:fs';
import { makeConsole } from '../../app/console.js';
import { written } from './written.mjs';

const [romFile, symFile] = process.argv.slice(2), rom = new Uint8Array(fs.readFileSync(romFile));
const at = Object.fromEntries(fs.readFileSync(symFile, 'utf8').split('\n').map((l) => l.match(/^(\S+)\s+([0-9a-f]{4})/)).filter(Boolean).map((m) => [m[1], parseInt(m[2], 16)]));
const ROWS = ['FEHU URUZ THURISAZ ANSUZ RAIDO KAUNA GEBO WUNJO HAGALAZ NAUDIZ ISAZ JERA EIHWAZ PERTHO ALGIZ SOWILO TIWAZ BERKANAN EHWAZ MANNAZ LAGUZ INGWAZ OTHALA DAGAZ',
  'FE UR THURS OSS REID KAUN HAGALL NAUD IS AR SOL TYR BJARKAN MADR LOGR YR',
  'FEOH UR THORN OS RAD CEN GYFU WYNN HAEGL NYD IS GER EOH PEORTH EOLHX SIGEL TIR BEORC EH MANN LAGU ING ETHEL DAEG AC AESC YR IOR EAR'].map((r) => r.split(' '));
const FIRST = [0, 24, 40], [PICK, BAG, SHAKE, STONE, CUT, READ, ALL, END] = [0, 1, 2, 3, 4, 5, 6, 7], GAME = 3;

const con = await makeConsole(rom, 'bankswitch_3E', 1), held = [], p = (n, i = 0) => con.peek(at[n] + i);
const note = (what) => console.error(`${(held.length / 60).toFixed(2).padStart(7)} s  ${what}`);
const go = (keys, n = 1) => { while (n--) { const h = Object.fromEntries(keys.map((k) => [k, true])); con.frame(h); held.push(h); } }, see = (n) => go([], n);
const until = (s) => { let n = 0; while (!(p('room') === GAME && p('state') === s)) { see(1); if (n++ > 900) throw new Error(`waited too long for state ${s}: room ${p('room')}, state ${p('state')}`); } };
const press = (k) => { go([k], 5); see(5); };

// The random number, and what a frame does to it: eleven steps of a shift register
const bits = () => (p('rnd') | p('rnd', 1) << 8 | p('rnd', 2) << 16 | p('rnd', 3) << 24) >>> 0;
const stir = (v) => { for (let i = 0; i < 11; i++) v = (v >>> 1 ^ (v & 1 ? 0x80200003 : 0)) >>> 0; return v; };
const LATE = Number(process.env.LATE ?? 1);
const next = () => { let v = bits(); for (let i = 0; i < LATE; i++) v = stir(v); return v & 31; };

/** Hold fire for at least `long` frames, and let go when it is this one's turn. Then look at its words. */
function draw(row, name, long, look) {
  const want = ROWS[row].indexOf(name), k = p('drawn'); if (want < 0) throw new Error(name);
  until(BAG); see(30); note('hold fire'); go(['fire'], long); let n = 0;
  while (next() !== want) { go(['fire']); if (n++ > 3000) throw new Error('it never came'); }
  see(1); note(`let go, ${n} frames later than it might have`); until(READ);
  const got = p('stone', k) - FIRST[row]; if (got !== want) throw new Error(`it is ${ROWS[row][got]} and not ${name}`);
  note(`  the words of ${name}`); see(look);
}
function hand(row, names, longs, look) {
  names.forEach((n, i) => { draw(row, n, longs[i], look); press('fire'); });
  until(ALL); note('  all three'); see(150); press('fire'); until(END); note('  and what next'); see(90);
}
const bag = (n) => { note(`the bags: ${['stone', 'wood', 'bone'][n]}`); while (p('set') !== n) { press('right'); see(40); } see(60); press('fire'); };

see(420); note('fire, on the title'); press('fire'); until(PICK); see(60);
bag(2); hand(2, ['AESC', 'GER', 'CEN'], [130, 90, 90], 170);
press('right'); see(30); press('right'); see(30); press('fire'); until(PICK); see(40);
bag(1); hand(1, ['OSS', 'THURS', 'NAUD'], [110, 90, 90], 170);
press('right'); see(30); press('right'); see(30); press('fire'); until(PICK); see(40);
bag(0); hand(0, ['RAIDO', 'JERA', 'ISAZ'], [110, 90, 90], 170);
press('right'); see(30); press('right'); see(30); press('fire'); until(PICK); see(40);
bag(0); hand(0, ['PERTHO', 'LAGUZ', 'KAUNA'], [230, 90, 90], 240);
console.log(written(held));
