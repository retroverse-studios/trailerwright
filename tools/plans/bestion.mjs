#!/usr/bin/env node
// Three turns of the wheel in BESTION, for its trailer.
//   node build/plans/bestion.mjs ROM SYM [biscuit]
// The first birthday is the console's own, 11 September 1977, which makes it a Snake. Its friend is Pac-Man, 22 May 1980, a Monkey.
// The last is 5 February 1985, a Rat that many lists call an Ox, and the wheel is left to stop by itself.
// "biscuit" is the series trailer's: the same Snake, and a friend born in June 1978, a Horse whose element is earth. Fire feeds
// earth, so the friend owes the Snake a biscuit.
// The steps are printed, and what is on the screen, and when, goes to stderr.
import fs from 'node:fs';
import { makeConsole } from '../../app/console.js';
import { written } from './written.mjs';

const [romFile, symFile, biscuit] = process.argv.slice(2), rom = new Uint8Array(fs.readFileSync(romFile));
const at = Object.fromEntries(fs.readFileSync(symFile, 'utf8').split('\n').map((l) => l.match(/^(\S+)\s+([0-9a-f]{4})/)).filter(Boolean).map((m) => [m[1], parseInt(m[2], 16)]));
const TITLE = 0, DATES = 1, QR = 3, DATE = 0, SPIN = 2, READ = 3, MENU = 4, PHONE = 1, FRIEND = 2, ANOTHER = 4;

const con = await makeConsole(rom, 'bankswitch_3E', 1), held = [], p = (n, i = 0) => con.peek(at[n] + i);
const note = (what) => console.error(`${(held.length / 60).toFixed(2).padStart(7)} s  ${what}`);
const go = (keys, n = 1) => { while (n--) { const h = Object.fromEntries(keys.map((k) => [k, true])); con.frame(h); held.push(h); } }, see = (n) => go([], n);
const until = (test, what) => { let n = 0; while (!test()) { see(1); if (n++ > 3000) throw new Error(`waited too long for ${what}: room ${p('room')}, state ${p('state')}`); } };
const press = (k, rest = 4) => { go([k], 4); see(rest); }, all0 = (...n) => n.every((v) => !p(v));
const drawn = () => all0('dl', 'lhalf', 'du') && p('dg') === p('dgend') && p('dm') === p('dmend');

const ready = () => until(() => p('room') === DATES && p('state') === DATE && !p('clearing') && p('mon') && drawn(), 'a date to change');
/** The date on show to d, m, y, with the stick. A long way is held, as a person would. */
function set(d, m, y, rest) {
  const long = new Date(Date.UTC(y, m, 0)).getUTCDate();
  for (const [field, name, want, n] of [[1, 'mon', m, 12], [2, 'yr', y - 1900, 200], [0, 'eday', d, long], [2, 'yr', y - 1900, 200]]) {
    while (p('field') !== field) press(p('field') < field ? 'right' : 'left', rest);
    const left = () => Math.min((((want - p(name)) % n) + n) % n, (((p(name) - want) % n) + n) % n);
    const up = (((want - p(name)) % n) + n) % n, stick = up <= n - up ? 'up' : 'down';
    if (left() > 6) { while (left() > 2) go([stick]); see(3); }
    while (p(name) !== want) press(stick, rest);
  }
}
/** The whole wheel, and it stops by itself. */
function wheel(animal) {
  press('fire'); until(() => p('state') === SPIN, 'the wheel'); note('the wheel turns');
  let was = -1;
  while (p('state') === SPIN) { see(1); if (p('shown') !== was) { was = p('shown'); if (p('spin') < 7) note(`    ${p('spin')} to go`); } }
  until(() => p('state') === READ && drawn(), 'the reading'); note(`  it stops at ${animal}`);
  if (p('beast') !== 'RAT OX TIGER RABBIT DRAGON SNAKE HORSE GOAT MONKEY ROOSTER DOG PIG'.split(' ').indexOf(animal)) throw new Error(`not ${animal}`);
}
const page = (look, what) => { press('fire'); until(drawn, 'the words'); note(`  ${what}`); see(look); };
function choose(i) { until(() => p('state') === MENU && drawn(), 'the menu'); see(24); while (p('pick') !== i) press('down', 14); see(16); press('fire'); }

if (biscuit) {
  see(330); note('the title'); press('fire'); ready(); set(11, 9, 1977, 4); see(30);
  wheel('SNAKE'); see(60); for (const k of [1, 2, 3, 4]) page(20, `page ${k}`);
  choose(FRIEND); ready(); set(16, 6, 1978, 3); see(40); note('a friend, 16 June 1978');
  wheel('HORSE'); see(60); page(60, 'something to try'); page(300, 'THEY OWE YOU A BISCUIT');
  console.log(written(held)); process.exit(0);
}
see(330); note('the title'); press('right'); see(70); note('  you and a friend'); press('left'); see(80); note('a coin'); press('fire');
ready(); note('the birthday'); set(11, 9, 1977, 6); see(70); note('  is 11 Sep 1977');
wheel('SNAKE'); see(150); page(190, 'what it is good at'); page(190, 'what gets it into trouble'); page(170, 'its element'); page(10, 'what next');
choose(FRIEND); ready(); note('the friend'); set(22, 5, 1980, 4); see(60); note('  born 22 May 1980');
wheel('MONKEY'); note('  both of them'); see(190); page(170, 'something to try'); page(170, 'the two elements'); page(10, 'what next');
choose(PHONE); until(() => p('room') === QR && !p('clearing') && p('qready') && p('qstep') === at.QS_DONE, 'the code'); note('the code for a phone'); see(200); press('fire');
until(() => p('room') === DATES && !p('clearing') && p('state') === MENU && drawn(), 'the menu again'); choose(ANOTHER);
ready(); note('another birthday'); set(5, 2, 1985, 3); see(50); note('  5 Feb 1985');
wheel('RAT'); see(190); page(200, 'first in the race'); page(420, 'THE OX REMEMBERS');
console.log(written(held));
