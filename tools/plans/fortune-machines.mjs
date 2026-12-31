#!/usr/bin/env node
// Two readings for the series trailer of the Fortune Machines.
//   node build/plans/fortune-machines.mjs arcanon|bioron ROM SYM
// ARCANON: five cards, the Tower first and the Fool last. The shuffle is fair and nothing here changes it. If the table has
// not got both cards the right way up, the plan presses RESET and shuffles again, and the trailer leaves that out.
// BIORON: the console's own birthday, 11 September 1977, on 24 January 2027, when feelings cross upwards. A crossing day
// has one of two readings, by its number, and this one has the coat.
// The steps are printed, and what is on the screen, and when, goes to stderr.
import fs from 'node:fs';
import { makeConsole } from '../../app/console.js';
import { written } from './written.mjs';

const [game, romFile, symFile] = process.argv.slice(2), rom = new Uint8Array(fs.readFileSync(romFile));
const at = Object.fromEntries(fs.readFileSync(symFile, 'utf8').split('\n').map((l) => l.match(/^(\S+)\s+([0-9a-f]{4})/)).filter(Boolean).map((m) => [m[1], parseInt(m[2], 16)]));
const con = await makeConsole(rom, 'bankswitch_3E', 1), held = [], p = (n, i = 0) => con.peek(at[n] + i);
const note = (what) => console.error(`${(held.length / 60).toFixed(2).padStart(7)} s  ${what}`);
const go = (keys, n = 1) => { while (n--) { const h = Object.fromEntries(keys.map((k) => [k, true])); con.frame(h); held.push(h); } }, see = (n) => go([], n);
const until = (test, what) => { let n = 0; while (!test()) { see(1); if (n++ > 3000) throw new Error(`waited too long for ${what}: room ${p('room')}, state ${p('state')}`); } };
const press = (k, rest = 4) => { go([k], 4); see(rest); };

function arcanon() {
  const TOWER = 16 * 2, FOOL = 0, deck = () => [0, 1, 2, 3, 4, 5].map((i) => p('deck', i)), fresh = () => p('room') === 0 && p('state') === 0;
  const table = () => until(() => p('room') === 0 && p('state') === 3, 'the table');
  see(330); note('the title'); press('fire'); until(fresh, 'a fresh table'); see(60);
  while (p('spread') !== 2) { press('right'); see(20); }
  note('five cards'); see(40); go(['fire'], 300); table();
  for (let tries = 0; !(deck().includes(TOWER) && deck().includes(FOOL)); tries++) {
    if (tries > 600) throw new Error('no good table');
    go(['reset'], 4); until(fresh, 'reset'); see(16); go(['fire'], 14 + tries % 9); table();
  }
  see(50);
  for (const c of [TOWER, ...deck().filter((c) => c !== TOWER && c !== FOOL).slice(0, 3), FOOL]) {
    table(); see(20); let n = 0; while (deck()[p('sel')] !== c) { if (n++ > 8) throw new Error('cannot reach the card'); press('right'); see(8); }
    see(20); note(`card ${c}, place ${p('place') + 1}`); go(['fire'], 4); until(() => p('room') === 1 && p('cstep') === 2, 'the turn'); note('  turning');
    until(() => p('cstep') === 4, 'its name'); note('  turned'); see(110); press('fire'); until(() => p('cstep') === 4, 'the reading'); note('  what it says'); see(c === FOOL ? 260 : 60); press('fire');
  }
}

function bioron() {
  const DATES = 1, CHART = 2, LINES = 96, all0 = (...n) => n.every((v) => !p(v));
  const ready = () => until(() => p('room') === DATES && !p('state') && !p('clearing') && p('mon') && all0('dl', 'lhalf', 'dm', 'du') && p('dg') === p('dgend'), 'a date to change');
  const set = (d, m, y, rest) => {
    const long = [31, new Date(Date.UTC(y, 2, 0)).getUTCDate(), 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    for (const [field, name, want, n] of [[1, 'mon', m, 12], [2, 'yr', y - 1900, 200], [0, 'eday', d, long], [2, 'yr', y - 1900, 200]]) {
      while (p('field') !== field) press(p('field') < field ? 'right' : 'left', rest);
      const up = (((want - p(name)) % n) + n) % n, stick = up <= n - up ? 'up' : 'down';
      const left = () => Math.min((((want - p(name)) % n) + n) % n, (((p(name) - want) % n) + n) % n);
      if (left() > 6) { while (left() > 2) go([stick]); see(3); }
      while (p(name) !== want) press(stick, rest);
    }
  };
  see(420); note('the title'); press('fire');
  ready(); set(11, 9, 1977, 4); see(40); note('11 September 1977'); press('fire');
  until(() => p('who') === 1, 'today'); ready(); set(24, 1, 2027, 4); see(40); note('24 January 2027'); press('fire');
  until(() => p('room') === CHART && p('step') === 0x80 && p('paper') === LINES && all0('goal', 'left', 'dl', 'again'), 'the chart'); note('the chart is out'); see(120);
  for (const what of ['body', 'feelings']) { press('fire'); until(() => !p('dl'), 'the words'); note(`  ${what}`); see(what === 'feelings' ? 420 : 60); }
}

({ arcanon, bioron })[game]();
console.log(written(held));
