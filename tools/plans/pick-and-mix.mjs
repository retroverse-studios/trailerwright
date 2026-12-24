#!/usr/bin/env node
// Plan a short party of Pick & Mix: each of the five games once, the left stick against the computer.
//   node build/plans/pick-and-mix.mjs ../pick-and-mix/site/pick-and-mix.a26 ../pick-and-mix/build/pick-and-mix.sym [wait]
// It reads the console's memory to play well: it lets go of Hold it close to the time, taps the right count,
// throws the potato soon, presses on the bell and shoots ahead of its own ducks. The times drawn depend on
// the moment the first button is pressed, so another wait gives another party.
// Prints the steps, and on the error stream when each part began, for "moments" in game.json.
import fs from 'node:fs';
import { makeConsole } from '../../app/console.js';
import { written } from './written.mjs';

const [romFile, symFile, wait = 0] = process.argv.slice(2);
const at = Object.fromEntries(fs.readFileSync(symFile, 'utf8').split('\n').map((l) => l.trim().split(/\s+/)).filter((w) => w.length > 1).map(([n, v]) => [n, parseInt(v, 16)]));
const NAMES = ['title', 'ready', 'hold', 'reveal', 'podium', 'table', 'final', 'how many', 'falling', 'ask', 'recount', 'hot potato', 'passing', 'bang', 'shoot-out', 'waiting', 'bell', 'shot', 'duck shoot', 'ducks'];
const con = await makeConsole(new Uint8Array(fs.readFileSync(romFile)), 'bankswitch_16k_F6', 7), held = [];
const v = (n, i = 0) => con.peek(at[n] + i), go = (h = {}, n = 1) => { for (let i = 0; i < n; i++) { con.frame(h); held.push(h); } }, tap = (n = 4) => { go({ fire: true }, n); go({}, 3); };
let state = -1, since = 0, tables = 0, taps = 0, past = [];

go({}, 400 + +wait); tap(6);
while (tables < 5 && held.length < 60 * 240) {
  const s = NAMES[v('state')];
  if (s !== state) { state = s; since = held.length; taps = 0; past = []; if (s === 'table') tables++; console.error((held.length / 60).toFixed(2), s, s === 'ready' ? v('target') + ' seconds' : s === 'how many' ? v('answer') : s === 'bang' ? 'caught ' + v('holder') : ''); }
  const t = held.length - since;
  if (s === 'ready' && t > 90) { go({ fire: true }); }
  else if (s === 'hold') { go(t < v('target') * 60 + 14 ? { fire: true } : {}); }
  else if (s === 'ask' && t > 50 && taps < v('answer')) { taps++; tap(4); go({}, 6); }
  else if (s === 'passing' && !v('holder') && !v('fly') && !v('wait') && t % 23 === 0) tap(3);
  else if (s === 'bell' && t > 12) tap(3);
  else if (s === 'podium' && t > 200) tap(3);
  else if (s === 'table' && t > 150) tap(3);
  else if (s === 'ducks') {
    const x = [0, 1, 2, 3].map((i) => v('duck', i)); let shoot = false;
    if (!v('shot') && past.length === 8) x.forEach((d, b) => { const was = past[0][b]; if (d !== 255 && was !== 255 && Math.abs(d + (d - was) / 8 * (b * 8 + 5) - 25) < 4) shoot = true; });
    past.push(x); if (past.length > 8) past.shift();
    if (shoot) { go({ fire: true }, 3); past = []; } else go();
  } else go();
}
go({}, 60);
console.error((held.length / 60).toFixed(1), 'seconds in all');
console.log(written(held));
