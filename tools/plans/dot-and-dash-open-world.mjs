#!/usr/bin/env node
// Plan a drive through the open world: some streets, the chapel's door, and the passage under the town.
//   make plans        (or see the Makefile)
// The cartridge is the game's own test build, in which every clue has been heard, so the door is there.
// The van stops at the shut door. The trailer does not show how it opens or what is behind it.
import fs from 'node:fs';
import { makeConsole } from '../../app/console.js';
import { written } from './written.mjs';

const con = await makeConsole(new Uint8Array(fs.readFileSync(process.argv[2])), '', 7), held = [];
const van = () => ({ room: con.peek(0x80), x: con.peek(0x81), y: con.peek(0x82) });
const say = (what) => console.error(`${(held.length / 60).toFixed(1).padStart(5)} s  ${what}  room ${van().room} x ${van().x} y ${van().y}`);
const go = (h, n = 1) => { for (let i = 0; i < n; i++) { con.frame(h); held.push(h); } };
const drive = (way, there, what, most = 1500) => { let n = 0; while (!there(van()) && n++ < most) go({ [way]: true }); if (n >= most) throw new Error('Never got there: ' + what); say(what); };

go({}, 150); for (let i = 0; i < 3; i++) { go({ fire: true }, 6); go({}, 120); } go({}, 40);
say('driving');
drive('right', (v) => v.room === 14 && v.x >= 70, 'two streets east');
drive('left', (v) => v.room === 12 && v.x <= 76, 'and back');
drive('up', (v) => v.room === 2 && v.y >= 43, 'north');
drive('right', (v) => v.room === 3 && v.x >= 76, "the chapel's street");
drive('down', (v) => v.y <= 28, 'round the back');
drive('left', (v) => v.room >= 64, 'down the door');
drive('up', (v) => v.y >= 66, 'below, clear of the ladders');
let was = van(), still = 0, n = 0;
while (still < 200 && n++ < 1800) { go({ right: true }); const v = van(); still = v.room === was.room && v.x === was.x ? still + 1 : 0; if (v.room !== was.room) say('next room'); was = v; }
say('the shut door'); go({}, 120);
console.log(written(held));
