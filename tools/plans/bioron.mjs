#!/usr/bin/env node
// Two charts in BIORON, for its trailer.
//   node build/plans/bioron.mjs ROM SYM
// The birthday is the console's own, 11 September 1977. The first chart is for the end of 2026, alone and then with a friend,
// Pac-Man. The second begins a little before 18 November 2035, day 21,252, when all three waves start again together, and the
// paper runs down to it.
// The steps are printed, and what is on the screen, and when, goes to stderr.
import fs from 'node:fs';
import { makeConsole } from '../../app/console.js';
import { written } from './written.mjs';

const [romFile, symFile] = process.argv.slice(2), rom = new Uint8Array(fs.readFileSync(romFile));
const at = Object.fromEntries(fs.readFileSync(symFile, 'utf8').split('\n').map((l) => l.match(/^(\S+)\s+([0-9a-f]{4})/)).filter(Boolean).map((m) => [m[1], parseInt(m[2], 16)]));
const TITLE = 0, DATES = 1, CHART = 2, LINES = 96;

const con = await makeConsole(rom, 'bankswitch_3E', 1), held = [], p = (n, i = 0) => con.peek(at[n] + i);
const note = (what) => console.error(`${(held.length / 60).toFixed(2).padStart(7)} s  ${what}`);
const go = (keys, n = 1) => { while (n--) { const h = Object.fromEntries(keys.map((k) => [k, true])); con.frame(h); held.push(h); } }, see = (n) => go([], n);
const until = (test, what) => { let n = 0; while (!test()) { see(1); if (n++ > 3000) throw new Error(`waited too long for ${what}: room ${p('room')}, state ${p('state')}`); } };
const press = (k, rest = 4) => { go([k], 4); see(rest); }, all0 = (...n) => n.every((v) => !p(v));

const ready = () => until(() => p('room') === DATES && !p('state') && !p('clearing') && p('mon') && all0('dl', 'lhalf', 'dm', 'du') && p('dg') === p('dgend'), 'a date to change');
/** The date on show to d, m, y, with the stick. A long way is held, as a person would. */
function set(d, m, y, rest) {
  const long = [31, new Date(Date.UTC(y, 2, 0)).getUTCDate(), 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  for (const [field, name, want, n] of [[1, 'mon', m, 12], [2, 'yr', y - 1900, 200], [0, 'eday', d, long], [2, 'yr', y - 1900, 200]]) {
    while (p('field') !== field) press(p('field') < field ? 'right' : 'left', rest);
    const up = (((want - p(name)) % n) + n) % n, stick = up <= n - up ? 'up' : 'down';
    const left = () => Math.min((((want - p(name)) % n) + n) % n, (((p(name) - want) % n) + n) % n);
    if (left() > 6) { while (left() > 2) go([stick]); see(3); }
    while (p(name) !== want) press(stick, rest);
  }
}
const printed = () => until(() => p('room') === CHART && p('step') === 0x80 && p('paper') === LINES && all0('goal', 'left', 'dl', 'again'), 'the chart');
const words = () => until(() => !p('dl'), 'the words');
const page = (look, what) => { press('fire'); words(); note(`  ${what}`); see(look); };
function choose(i) { while (p('pick') !== i) press((i - p('pick') + 5) % 5 < 3 ? 'down' : 'up', 12); see(20); press('fire'); }

see(330); note('the title'); press('right'); see(70); note('  a chart for two'); press('left'); see(80); note('a coin'); press('fire');
ready(); note('the birthday'); set(11, 9, 1977, 6); see(70); note('  is 11 Sep 1977'); press('fire');
until(() => p('who') === 1, 'today'); ready(); set(30, 12, 2026, 4); see(50); note('  today is 30 Dec 2026'); press('fire');
note('the sums'); printed(); note('the chart is out'); see(120);
page(150, 'body'); page(150, 'feelings'); page(150, 'mind'); page(150, 'all three'); page(120, 'the sums that are sure'); page(60, 'what next');
choose(1); until(() => p('who') === 2, 'the friend'); ready(); note('the friend'); set(22, 5, 1980, 4); see(60); note('  born 22 May 1980'); press('fire');
printed(); note('two on one chart'); see(130); go(['down'], 70); printed(); note('  and later'); see(60); page(150, 'always so many days apart'); page(40, 'what next');
choose(4); note('another birthday'); ready(); set(11, 9, 1977, 2); see(20); press('fire'); until(() => p('who') === 1, 'today'); ready(); set(1, 11, 2035, 2); see(30); press('fire');
printed(); note('1 November 2035'); see(90); note('the paper runs');
const day = () => [p('eday') || p('day'), p('mon')];
while (!(day()[0] === 18 && day()[1] === 11)) { go(['down'], 4); until(() => all0('goal', 'left'), 'the paper to stop'); see(4); if (day()[1] !== 11) throw new Error('went past the day'); }
note('18 November 2035'); printed(); see(110);
page(40, 'body'); page(40, 'feelings'); page(40, 'mind'); press('fire'); note('ALL THREE CROSS TODAY'); words(); see(480);
console.log(written(held));
