#!/usr/bin/env node
// One long run in Points & Crossings, for its trailer: from the city by day to space by night, without a crash.
//   node build/plans/points-and-crossings.mjs ROM SYM [first start] [last start]
// The player reads what is on the track from the console's memory. It goes after coins, takes the ramps that have coins in the
// air behind them, takes the bolt, jumps what is low, and steps off a train's track as late as it dares, because that is what
// is worth seeing. The dice depend on the frame the button is pressed, so each start is another game. The best one is printed as steps;
// what happens in it, and when, goes to stderr.
import fs from 'node:fs';
import { makeConsole } from '../../app/console.js';
import { written } from './written.mjs';

const [romFile, symFile, from = 0, to = 3] = process.argv.slice(2), rom = new Uint8Array(fs.readFileSync(romFile));
const at = Object.fromEntries(fs.readFileSync(symFile, 'utf8').split('\n').map((l) => l.match(/^(\S+)\s+([0-9a-f]{4})/)).filter(Boolean).map((m) => [m[1], parseInt(m[2], 16)]));
const COIN = 1, LOW = 2, FAST = 3, STILL = 4, RAMP = 5, AIR = 6, BOLT = 7, FEET = 16, PLACES = ['the city', 'safari', 'the water', 'space'];
const LATE = 50, SECONDS = 104;

async function run(start) {
  const con = await makeConsole(rom, 'bankswitch_64k_EF', 1), held = [], notes = [], p = (n, i = 0) => con.peek(at[n] + i);
  const note = (what) => notes.push(`${(held.length / 60).toFixed(2).padStart(7)} s  ${what}`);
  const go = (keys, n = 1) => { while (n--) { const h = Object.fromEntries(keys.map((k) => [k, true])); con.frame(h); held.push(h); } };
  // The title: the game playing itself, a look at two other places, and back
  go([], 260); go(['right'], 4); go([], 70); go(['right'], 4); go([], 70); go(['left'], 4); go([], 20); go(['left'], 4); go([], 40 + 7 * start);
  go(['fire'], 4); note('the run starts');
  let score = 0, last = {}, coins = 0, wait = 0, before = [];
  const first = held.length;
  while (held.length - first < SECONDS * 60) {
    const lane = p('lane'), step = p('rate') + p('rateLo') / 256, air = p('jump') || p('fly');
    const things = [0, 1, 2, 3].map((i) => ({ kind: p('kind', i), where: p('where', i), far: p('far', i) })).filter((t) => t.kind && t.far >= FEET - 4);
    const soon = things.filter((t) => t.far > FEET - 2), red = p('pending') ? p('runLane') : -1;
    // Is it safe to stand on this track for a while? For a train, sooner, because it comes at you
    const bad = (l, reach = 70) => l < 0 || l > 2 || soon.some((t) => t.where === l && (t.kind === FAST || t.kind === STILL) && t.far < reach);
    const keys = [];
    const mine = soon.find((t) => t.where === lane && (t.kind === FAST || t.kind === STILL) && t.far < LATE + step * 2);
    const flying = p('fly') > 50;
    let want = lane;
    if (mine && !flying) want = [lane - 1, lane + 1].filter((l) => !bad(l)).sort((a, b) => (a === red) - (b === red) || Math.abs(a - 1) - Math.abs(b - 1))[0] ?? lane;
    else {
      const next = soon.find((t) => t.kind !== LOW && t.kind !== FAST && t.kind !== STILL && t.far > FEET + 4);
      const k = next && soon.indexOf(next), ramp = next?.kind === RAMP;
      const good = next && (!ramp || soon[k + 1]?.kind === AIR || soon[k + 1] === undefined);
      if (good && next.where !== lane) { const l = lane + Math.sign(next.where - lane); if (!bad(l, 60)) want = l; }
      else if (ramp && !good && next.where === lane && next.far < 45) want = [1, 0, 2].find((l) => Math.abs(l - lane) === 1 && !bad(l)) ?? lane;
    }
    if (want !== lane && !wait) { keys.push(want > lane ? 'right' : 'left'); wait = 6; if (mine?.kind === FAST) { note(`steps off with something fast ${mine.far - FEET} away, speed ${step.toFixed(2)}`); score += 3; } }
    else if (wait) wait--;
    if (!air) {
      const low = soon.find((t) => t.where === want && t.kind === LOW), hop = soon.find((t) => t.where === want && t.kind === AIR);
      if (low && low.far < FEET + 2 + step * 10) { keys.push('up'); note('jumps something low'); }
      else if (hop && (hop.far - FEET) / step < 13) keys.push('up');
    }
    // Every other frame, so that each press is a new one
    if (before.length && keys.some((x) => before.includes(x))) keys.length = 0;
    go(keys); before = keys;
    const now = { place: p('place'), night: p('night'), bolt: p('bolt') > 0, stars: p('stars'), fly: p('fly') > 0, state: p('state'), coins: p('coins') };
    if (now.state !== 1) { note('CRASH'); return { score: held.length / 1000 - 100, held, notes, start }; }
    if (now.coins !== last.coins) coins++;
    if (now.bolt && !last.bolt) { note('takes the bolt'); score += 8; }
    if (now.fly && !last.fly) { note('off a ramp'); score += 3; }
    if (now.stars > (last.stars ?? 0)) { note(`a star: ${now.stars}`); score += 5; }
    if (now.place !== last.place) note(`-- ${PLACES[now.place]}`);
    if (now.night !== last.night) note(now.night ? '-- night' : '-- day');
    last = now;
  }
  note(`coins picked up: ${coins}`);
  return { score: score + coins / 4, held, notes, start };
}
let best;
for (let s = Number(from); s <= Number(to); s++) { const r = await run(s); console.error(`start ${s}: ${r.score.toFixed(1)}, ${r.notes.at(-1)}`); if (!best || r.score > best.score) best = r; }
console.error(best.notes.join('\n')); console.log(written(best.held));
