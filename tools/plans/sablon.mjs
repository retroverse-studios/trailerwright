#!/usr/bin/env node
// Two readings in SABLON, for its trailer.
//   node build/plans/sablon.mjs ROM SYM
// Nothing here is luck. The number of marks in each row is all that counts, so the plan pokes the rows that make the
// figures the story needs, as a person could who cheated and counted. The first is Nell's, from the book for beginners
// (SHALL I GET A DOG?). In the second a temper was lost, there is lots of energy and no plan, and the answer is no.
// The steps are printed, and what is on the screen, and when, goes to stderr.
import fs from 'node:fs';
import { makeConsole } from '../../app/console.js';
import { written } from './written.mjs';

const [romFile, symFile] = process.argv.slice(2), rom = new Uint8Array(fs.readFileSync(romFile));
const at = Object.fromEntries(fs.readFileSync(symFile, 'utf8').split('\n').map((l) => l.match(/^(\S+)\s+([0-9a-f]{4})/)).filter(Boolean).map((m) => [m[1], parseInt(m[2], 16)]));
const [POKE, RUN, JUDGE, READ, ALL, END] = [2, 4, 5, 6, 7, 8], TITLE = 0, GAME = 3;

const con = await makeConsole(rom, 'bankswitch_3E', 1), held = [], p = (n, i = 0) => con.peek(at[n] + i);
const note = (what) => console.error(`${(held.length / 60).toFixed(2).padStart(7)} s  ${what}`);
const go = (keys, n = 1) => { while (n--) { const h = Object.fromEntries(keys.map((k) => [k, true])); con.frame(h); held.push(h); } }, see = (n) => go([], n);
const until = (test, what) => { let n = 0; while (!test()) { see(1); if (n++ > 3000) throw new Error(`waited too long for ${what}: room ${p('room')}, state ${p('state')}`); } };
const press = (k) => { go([k], 4); see(4); }, state = (s) => until(() => p('room') === GAME && p('state') === s, 'state ' + s);

const figure = (i) => p('figs', i) & 15, bits = (marks) => marks.reduce((v, m) => v * 2 + m % 2, 0);

/** Sixteen rows of marks. slow: how many rows are poked at a person's speed, and end by themselves; the rest go faster. */
function sand(marks, slow) {
  state(POKE); see(50); let k = 0;
  marks.forEach((m, row) => {
    note(`  row ${row + 1}: ${m} marks`);
    for (let i = 0; i < m; i++) { go(['fire'], 4); see(row < slow ? 5 + (k * 7 + row) % 8 : 2 + k % 2); k++; }
    if (row >= slow) press('down');
    until(() => p('row') > row || p('state') !== POKE, 'the next row');
    if (row < slow) see(25);
  });
}
function chart(marks) {
  state(RUN); note('the chart'); const seen = [];
  until(() => { if (p('step') % 4 === 0 && !seen.includes(p('step'))) { seen.push(p('step')); note(`  step ${p('step')}`); } return p('state') === JUDGE; }, 'the Judge');
  note('the Judge is there');
  for (let i = 0; i < 4; i++) if (figure(i) !== bits(marks.slice(i * 4, i * 4 + 4))) throw new Error(`figure ${i + 1} is ${figure(i)}`);
}
function read(look, all) {
  ['past', 'next', 'the Judge', 'the last sum', 'you'].forEach((what, i) => { press('fire'); state(READ); until(() => !p('bigq'), 'the large figure'); note(`  ${what}`); see(look[i]); });
  press('fire'); state(ALL); see(20); note('  all of it, and the answer'); see(all); press('fire'); state(END); see(50);
}

see(330); note('the title'); press('right'); see(70); note('  the jerboa could do it'); press('left'); see(60); press('fire');
const nell = [7, 5, 8, 9, 6, 10, 7, 5, 8, 7, 9, 6, 4, 11, 6, 8];
sand(nell, 5); chart(nell); see(120); read([120, 120, 120, 120, 120], 240);
if (figure(14) !== 0b0101) throw new Error('the Judge is not Gain');
note('and again'); press('right'); see(16); press('right'); see(16); press('right'); see(40); note('  a new question'); press('fire');
until(() => p('room') === TITLE || p('state') === POKE, 'a new question'); if (p('room') === TITLE) { see(150); press('fire'); }
const no = [5, 3, 6, 7, 6, 10, 7, 4, 8, 6, 5, 11, 9, 4, 6, 8];
sand(no, 2); chart(no); if (figure(14) !== 0b1001) throw new Error('the Judge is not The Prison'); see(150); read([150, 150, 150, 100, 150], 300);
console.log(written(held));
