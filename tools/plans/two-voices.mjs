#!/usr/bin/env node
// Plan a run through Two Voices: the title and its three modes, a little SING, a whole song of PLAY, then LISTEN.
//   make plans        (or see the Makefile; a number after the cartridge picks the song to play)
//   SNAP=folder       also saves a picture at each step, to check the run went where it should
// In PLAY it watches the picture as a player would: when a bar comes down to the line, it points
// the stick at that lane and presses fire. What it held, and for how long, is the plan.
import fs from 'node:fs';
import { makeConsole, palette } from '../../app/console.js';
import { written } from './written.mjs';

const [rom, song = 0] = process.argv.slice(2);
const con = await makeConsole(new Uint8Array(fs.readFileSync(rom)), '', 7, 'A'), W = con.width, held = [];
let px;
const go = (h, n = 1) => { for (let i = 0; i < n; i++) { ({ px } = con.frame(h)); held.push(h); } };
const press = (k, after = 24) => { go({ [k]: true }, 6); go({}, after); };
const snaps = process.env.SNAP, mark = (name) => {
  if (snaps) fs.writeFileSync(`${snaps}/${String(held.length).padStart(5, '0')}-${name}.rgba`, new Uint8Array(new Uint32Array(px.length).map((_, i) => palette[px[i]]).buffer));
  console.error(`${(held.length / 60).toFixed(1)} s ${name}`);
};
const back = () => { go({ fire: true }, 150); go({}, 40); };   // hold fire about 2 seconds: back to the title

go({}, 300); mark('title');                                     // the title, at SING
press('right', 50); mark('title-play'); press('right', 50); mark('title-listen');
press('left', 40); press('left', 50); mark('title-sing');
press('fire', 60); mark('sing-start');
press('fire', 60 * 18); mark('sing');                           // SING the first song for a while
press('fire', 40); mark('sing-start-again'); back(); mark('title-again');

press('right', 50); press('fire', 50); mark('play-start');      // PLAY's start screen
press('down'); press('down'); press('right', 30); mark('play-stick');   // STICK HOLD: the catcher follows the stick
press('up'); press('up');
for (let i = 0; i < Number(song); i++) press('right', 30);    // the song to play
mark('play-song'); go({ fire: true }, 6); go({}, 60); mark('play-begins');

const lanes = { left: 52, '': 80, right: 108 };                // the middle of each lane on screen
const line = 147, bar = (x, y) => px[y * W + x] !== px[(line + 20) * W + 2];
const start = held.length; let stick = '', hits = 0, wait = 0;
const playing = () => Object.values(lanes).every((x) => bar(x, line));      // the line is there until the score
while (playing() && held.length < start + 60 * 100) {
  // The lowest bar above the line, in any lane.
  let near = null;
  for (let y = line - 3; y > 40 && !near; y--) for (const k in lanes) if (bar(lanes[k], y) && !bar(lanes[k], y + 1)) near = { k, y };
  if (wait > 0) wait--;
  if (near && !wait) stick = near.k;                           // point at it early, as a player does
  const now = near && !wait && near.y >= line - 4;
  if (now) { hits++; wait = 5; }
  go({ ...(stick ? { [stick]: true } : {}), ...(now || wait > 3 ? { fire: true } : {}) });
  if (held.length - start === 60 * 20) mark('playing');
}
const ended = held.length;
go({}, 360); mark('result');
press('fire', 50); mark('play-start-again'); back();
press('right', 50); press('fire', 50); mark('listen-start');    // the title kept PLAY, so one push is LISTEN
press('right', 30);                                            // We Wish You a Merry Christmas
press('down'); press('down'); for (let i = 0; i < 5; i++) press('right', 12);   // PICTURE: the house in the snow
go({}, 40); mark('listen-picked'); press('up'); press('up');
press('fire', 60 * 6); mark('listen'); go({}, 60 * 14); mark('listen-later');
console.error(`${con.type}; played from ${(start / 60).toFixed(1)} s to ${(ended / 60).toFixed(1)} s, ${hits} notes; ${(held.length / 60).toFixed(1)} s in all`);
console.log(written(held));
