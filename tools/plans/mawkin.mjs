#!/usr/bin/env node
// Plan a game of Mawkin: listen for the key, look, and be walked up to.
//   node build/plans/mawkin.mjs ../mawkin/build/mawkin.bin ../mawkin/build/mawkin.sym [first] [last]
// The field depends on the moment fire is first pressed. This tries those moments one after another. In each it
// turns to face the mawkin, then shuts its eyes and opens them, over and over, until it is beside the player.
// Prints one line for each game: when things happened, and what was pressed.
import fs from 'node:fs';
import { makeConsole } from '../../app/console.js';
import { written } from './written.mjs';

const [romFile, symFile, first = 0, last = 0] = process.argv.slice(2), rom = new Uint8Array(fs.readFileSync(romFile));
const at = Object.fromEntries(fs.readFileSync(symFile, 'utf8').split('\n').map((l) => l.trim().split(/\s+/)).filter((w) => w.length > 1).map(([n, v]) => [n, parseInt(v, 16)]));
const WAYS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

async function game(wait) {
  const con = await makeConsole(rom, 'bankswitch_3E', 7), held = [], notes = [];
  const v = (n, i = 0) => con.peek(at[n] + i), fig = (i) => [v('figx', i), v('figy', i)], me = () => [v('px'), v('py')];
  const go = (h, n = 1) => { for (let i = 0; i < n; i++) { con.frame(h); held.push(h); } };
  const note = (what) => notes.push([+(held.length / 60).toFixed(2), what]);
  const far = () => Math.abs(me()[0] - fig(4)[0]) + Math.abs(me()[1] - fig(4)[1]);
  const gone = (h, most, until) => { let n = 0; while (n++ < most && !until()) go(h); return n <= most; };
  // straight ahead with nobody between?
  const ahead = () => { const [x, y] = me(), [a, b] = WAYS[v('facing')], m = fig(4).join(); for (let d = 1; d < 5; d++) { const p = [x + a * d, y + b * d].join(); if (p === m) return d; if ([0, 1, 2, 3].some((i) => fig(i).join() === p)) return 0; } return 0; };
  const look = (n) => go({ fire: true }, n), settle = () => { gone({ fire: true }, 90, () => !v('moveT') && v('lid') <= 20); };
  go({}, 345 + wait); go({ fire: true }, 6); go({}, 110);
  if (v('figx', 4) > 6 || v('py') !== 6) return null;
  note('dark'); gone({}, 200, () => v('shutT') >= 40); go({}, 110); note('eyes open'); look(150);
  // look at it: turn the way it is, and step sideways until it is in line
  let ok = false;
  for (let k = 0; k < 14 && !ok; k++) {
    if (v('sting') > 120 || v('needrel')) { note('rest'); go({}, 40); note('open'); look(30); }
    const [x, y] = me(), [mx, my] = fig(4), dx = mx - x, dy = my - y; if (ahead() >= 3) { ok = true; break; }
    const line = dx === 0 || dy === 0, want = line ? (dx === 0 ? (dy < 0 ? 0 : 2) : dx > 0 ? 1 : 3) : Math.abs(dx) <= Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
    const turn = (want - v('facing')) & 3;
    if (line && !turn) break;
    go({ fire: true, [turn === 0 ? 'up' : turn === 3 ? 'left' : 'right']: true }, 4); settle(); look(14);
  }
  if (!ok) return null;
  note(`facing it, ${ahead()} away`); const start = held.length; look(80);
  for (let k = 0; k < 6; k++) {
    const d = far(); note(`shut at ${d}`); let steps = 0, seen = d;
    if (!gone({}, 230, () => { const f = far(); if (f !== seen) { seen = f; steps = held.length; } return steps && held.length > steps + 34; })) return null;
    note(`open at ${far()}, ahead ${ahead()}`); if (!ahead()) return null;
    if (far() === 1) { const hit = held.length; look(150); return { wait, start: start / 60, hit: hit / 60, notes, steps: written(held) }; }
    look(62);
  }
  return null;
}
for (let w = +first; w <= +last; w++) { const g = await game(w).catch((e) => { console.error(w, e.message); return null; }); if (g) console.log(JSON.stringify(g)); }
