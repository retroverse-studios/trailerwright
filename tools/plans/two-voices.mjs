#!/usr/bin/env node
// Plan a run through Two Voices: sing a little, then play a whole verse by the falling bars.
//   make plans        (or see the Makefile; a number after the cartridge picks another song)
// It watches the picture as a player would: when a bar comes down to the line, it points
// the stick at that lane and presses fire. What it held, and for how long, is the plan.
import fs from 'node:fs';
import { makeConsole } from '../../app/console.js';
import { written } from './written.mjs';

const [rom, song = 0] = process.argv.slice(2);
const con = await makeConsole(new Uint8Array(fs.readFileSync(rom)), '', 7, 'A'), W = con.width, held = [];
let px;
const go = (h, n = 1) => { for (let i = 0; i < n; i++) { ({ px } = con.frame(h)); held.push(h); } };
const press = (k) => { go({ [k]: true }, 6); go({}, 24); };

const lanes = { left: 52, '': 80, right: 108 };                // the middle of each lane on screen
const line = 147, bar = (x, y) => px[y * W + x] !== px[(line + 20) * W + 2];

go({}, 240); press('fire'); go({}, 40); press('fire');        // the title, the menu, SING
const sung = held.length;
go({}, 60 * 20); press('reset'); go({}, 30);
for (let i = 0; i < Number(song); i++) press('down');          // back at the menu: the song to play
press('right'); go({}, 50); go({ fire: true }, 6);
const start = held.length; let stick = '', hits = 0, wait = 0;
const playing = () => Object.values(lanes).every((x) => bar(x, line));      // the line is there until the score
go({}, 60);
while (playing() && held.length < start + 60 * 90) {
  // The lowest bar above the line, in any lane.
  let near = null;
  for (let y = line - 3; y > 40 && !near; y--) for (const k in lanes) if (bar(lanes[k], y) && !bar(lanes[k], y + 1)) near = { k, y };
  if (wait > 0) wait--;
  if (near && !wait) stick = near.k;                           // point at it early, as a player does
  const now = near && !wait && near.y >= line - 4;
  if (now) { hits++; wait = 5; }
  go({ ...(stick ? { [stick]: true } : {}), ...(now || wait > 3 ? { fire: true } : {}) });
}
go({}, 300);
console.error(`${con.type}; sung from ${(sung / 60).toFixed(1)} s, played from ${(start / 60).toFixed(1)} s to ${((held.length - 300) / 60).toFixed(1)} s, ${hits} notes`);
console.log(written(held));
