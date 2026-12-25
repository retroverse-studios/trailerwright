#!/usr/bin/env node
// Three readings of five cards in ARCANON, for its trailer.
//   node build/plans/arcanon.mjs ROM SYM
// The shuffle is fair and nothing here changes it. The plan reads the console's memory after each shuffle, and if the
// six cards on the table would not make a good shot it presses RESET and shuffles again. The trailer leaves those out.
// The steps are printed, and what is on the screen, and when, goes to stderr.
import fs from 'node:fs';
import { makeConsole } from '../../app/console.js';
import { written } from './written.mjs';

const [romFile, symFile] = process.argv.slice(2), rom = new Uint8Array(fs.readFileSync(romFile));
const at = Object.fromEntries(fs.readFileSync(symFile, 'utf8').split('\n').map((l) => l.match(/^(\S+)\s+([0-9a-f]{4})/)).filter(Boolean).map((m) => [m[1], parseInt(m[2], 16)]));
const NAMES = 'Fool,Magician,High Priestess,Empress,Emperor,Hierophant,Lovers,Chariot,Strength,Hermit,Wheel,Justice,Hanged Man,Death,Temperance,Devil,Tower,Star,Moon,Sun,Judgement,World'.split(',');
const card = (name) => NAMES.indexOf(name) * 2, called = (v) => NAMES[v >> 1] + (v & 1 ? ', upside down' : '');
const LOOKS = ['Tower', 'Sun', 'Moon', 'Devil', 'Star', 'Lovers', 'Strength', 'Wheel', 'Justice', 'Judgement'].map(card);

const con = await makeConsole(rom, 'bankswitch_3E', 1), held = [], shown = new Set(), p = (n, i = 0) => con.peek(at[n] + i);
const note = (what) => console.error(`${(held.length / 60).toFixed(2).padStart(7)} s  ${what}`);
const go = (keys, n = 1) => { while (n--) { const h = Object.fromEntries(keys.map((k) => [k, true])); con.frame(h); held.push(h); } }, see = (n) => go([], n);
const press = (k) => { go([k], 4); see(4); }, until = (test, what) => { let n = 0; while (!test()) { see(1); if (n++ > 600) throw new Error('waited too long for ' + what); } };
const table = () => until(() => p('room') === 0 && p('state') === 3, 'the table'), deck = () => [0, 1, 2, 3, 4, 5].map((i) => p('deck', i));

function shuffle(long, good) {
  until(() => p('room') === 0 && p('state') === 0, 'a fresh table'); see(20); note('hold fire'); go(['fire'], long); note('let go'); table();
  for (let tries = 0; !good(deck()); tries++) { if (tries > 400) throw new Error('no good table'); go(['reset'], 4); until(() => p('room') === 0 && p('state') === 0, 'reset'); see(16); go(['fire'], 14 + tries % 9); table(); }
  see(50); note('on the table: ' + deck().map(called).join('; '));
}
function turn(want, think = 26, words = 0) {
  table(); see(think); let n = 0; while (deck()[p('sel')] !== want) { if (n++ > 8) throw new Error('cannot reach ' + called(want)); press('right'); see(8); } see(think);
  note(`fire on ${called(want)}, place ${p('place') + 1}`); go(['fire'], 4); until(() => p('room') === 1 && p('cstep') === 1, 'the back'); note('  its back'); until(() => p('cstep') === 2, 'the turn'); note('  turning'); until(() => p('cstep') === 4, 'the words'); note('  turned'); shown.add(want); see(80);
  press('fire'); note('  what it says'); until(() => p('cstep') === 4, 'the reading'); see(words || 40); press('fire');
}
// five cards, the best looking first, with the one that matters last
const five = (last) => { const all = deck().filter((c) => c !== last), rank = (c) => (shown.has(c) ? 50 : LOOKS.includes(c) ? LOOKS.indexOf(c) : c & 1 ? 40 : 30); return [...all.sort((a, b) => rank(a) - rank(b)).slice(0, 4), last]; };
const fair = (n) => (d) => d.filter((c) => LOOKS.includes(c) && !shown.has(c)).length >= n;
// The five cards, then SEND TO MY PHONE, then SHUFFLE AGAIN
function list() { until(() => p('room') === 2, 'the whole reading'); see(100); note('the whole reading'); see(150); let n = 0; while (p('lsel') !== 6) { if (n++ > 8) throw new Error('no SHUFFLE AGAIN'); press('down'); see(6); } see(20); press('fire'); }

see(330); note('the spreads'); press('right'); see(45); press('right'); see(80); note(`spread ${p('spread')}`); if (p('spread') !== 2) { press(p('spread') < 2 ? 'right' : 'left'); note(`spread ${p('spread')}`); }
shuffle(420, (d) => d.includes(card('Fool')) && fair(2)(d)); for (const c of five(card('Fool'))) turn(c, 20, c === card('Fool') ? 260 : 0); list();
shuffle(60, (d) => (d.includes(card('Tower')) || shown.has(card('Tower'))) && fair(2)(d)); { const w = deck().includes(card('Tower')) ? card('Tower') : deck().find((c) => LOOKS.includes(c)); for (const c of five(w)) turn(c, 14); } list();
shuffle(60, (d) => d.includes(card('Death')) && fair(1)(d)); for (const c of five(card('Death'))) turn(c, c === card('Death') ? 70 : 12, c === card('Death') ? 200 : 0); list(); see(120);
console.log(written(held));
