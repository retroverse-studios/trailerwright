#!/usr/bin/env node
// Plan a walk through the nine rooms of Mind the Walls: the kitchen, the kitchen again after a walk next door, a robot
// that stops for a quiet guest, the pantry, where standing about brings the watchman, and the workshop, where the watchman is led through the cupboard wall and the guest
// goes round him to the door behind it.
//   node build/plans/mind-the-walls.mjs ROM SYM [first wait] [last wait]
// It reads the console's memory to find its way. The rooms depend on when the guest sets out, so several starts are
// tried, and the one that gets through the cupboard soonest is printed as steps. What happened, and when, goes to stderr.
import fs from 'node:fs';
import { makeConsole } from '../../app/console.js';
import { written } from './written.mjs';

const [romFile, symFile, first = 0, last = 0] = process.argv.slice(2), rom = new Uint8Array(fs.readFileSync(romFile));
const at = Object.fromEntries(fs.readFileSync(symFile, 'utf8').split('\n').map((l) => l.match(/^(\S+)\s+([0-9a-f]{4})/)).filter(Boolean).map((m) => [m[1], parseInt(m[2], 16)]));
const KEY = { U: 'up', D: 'down', L: 'left', R: 'right' }, MOVES = [[0, -1, 'U'], [0, 1, 'D'], [-1, 0, 'L'], [1, 0, 'R']];

async function run(wait) {
  const con = await makeConsole(rom, '', 7), held = [], notes = [], p = (n, i = 0) => con.peek(at[n] + i);
  const note = (what) => notes.push(`${(held.length / 60).toFixed(1).padStart(6)} s  ${what}`);
  const go = (d) => { const h = KEY[d] ? { [KEY[d]]: true } : {}; con.frame(h); held.push(h); }, see = (n) => { for (let i = 0; i < n; i++) go(''); };
  // the walls as the console has them, and where the guest can stand
  const walls = () => { const g = []; for (let r = 0; r < 20; r++) { const b = [0, 1, 2, 3, 4, 5].map((c) => con.peek(0xF080 + c * 20 + 19 - r)), row = []; for (const h of [0, 3]) { for (let i = 4; i < 8; i++) row.push(b[h] >> i & 1); for (let i = 7; i >= 0; i--) row.push(b[h + 1] >> i & 1); for (let i = 0; i < 8; i++) row.push(b[h + 2] >> i & 1); } g.push(row); } return g; };
  const fits = (g, x, t) => { for (const r of [t + 1, t + 5, t + 9]) for (const c of [x + 1, x + 5]) if (g[r >> 2]?.[c >> 2]) return false; return x >= 0 && x <= 152 && t >= 0 && t <= 70; };
  // the first step on a shortest way to somewhere that will do
  const way = (will) => { const g = walls(), X = p('OX'), T = p('OT'), from = new Map([[X * 100 + T, null]]), todo = [[X, T]];
    for (const [x, t] of todo) { if (will(x, t)) { let k = x * 100 + t, d = ''; while (from.get(k)) { d = from.get(k)[1]; k = from.get(k)[0]; } return d || '.'; }
      for (const [dx, dt, d] of MOVES) { const a = x + dx, b = t + dt, k = a * 100 + b; if (!from.has(k) && fits(g, a, b)) { from.set(k, [x * 100 + t, d]); todo.push([a, b]); } } } return null; };
  const ready = () => { let n = 0; while ((p('BSTEP') !== 255 || p('DARK')) && n++ < 400) go(''); };
  const leave = (d) => { const r = p('ROOM'), edge = { U: (x, t) => t === 0, D: (x, t) => t === 70, L: (x) => x === 0, R: (x) => x === 152 }[d]; let n = 0; while (p('ROOM') === r) { if (n++ > 1500) throw new Error('no way out'); const w = way(edge); if (!w) throw new Error('shut in'); go(w === '.' ? d : w); } note(`room ${p('ROOM')}`); ready(); };
  // stand where the robot will notice; move again if it has wandered off
  const sit = () => { const r = p('ROOM'); let n = 0; while (!p('HELD', r)) { if (n++ > 1500 || p('OUT') || p('DARK')) throw new Error('the robot did not stop'); const x = p('OX', 1), t = p('OT', 1), near = Math.abs(p('OX') - x) < 15 && Math.abs(p('OT') - t) < 11; go(near ? '' : way((a, b) => Math.abs(a - x) < 12 && Math.abs(b - t) < 8) ?? ''); } note('the robot stops, and the room holds still'); };
  // a route to the way out at the top, by way of any two places, on which he would not catch you
  const dodge = () => {
    const g = walls(), ok = (x, t) => x > 5 && x < 147 && t < 63 && fits(g, x, t);
    const flood = (starts) => { const from = new Map(starts.map(([x, t]) => [x * 100 + t, null])), todo = [...starts]; for (const [x, t] of todo) for (const [dx, dt] of MOVES) { const a = x + dx, b = t + dt, k = a * 100 + b; if (!from.has(k) && ok(a, b)) { from.set(k, x * 100 + t); todo.push([a, b]); } } return from; };
    const tops = []; for (let x = 66; x < 90; x++) if (ok(x, 0)) tops.push([x, 0]); if (!tops.length) return null;
    const home = flood(tops), me = p('OX') * 100 + p('OT'); if (!home.has(me)) return null;
    const pts = []; for (let x = 10; x < 146; x += 18) for (let t = 4; t < 62; t += 10) if (home.has(x * 100 + t)) pts.push([x, t]);
    const floods = pts.map((q) => flood([q])), leg = (from, k) => { const l = []; for (; k != null; k = from.get(k)) l.push(k); return l; }, tread = at.TREAD / at.WALK; let best = null;
    const chase = (path, him) => { let [hx, ht, part] = him; for (const k of path) { const gx = k / 100 | 0, gt = k % 100; if ((part += tread) >= 1) { part--; hx += Math.sign(gx - hx); ht += Math.sign(gt - ht); } if (Math.abs(hx - gx) < 9 && Math.abs(ht - gt) < 11) return null; } return [hx, ht, part]; };
    pts.forEach((q, i) => { if (!floods[i].has(me)) return; const one = leg(floods[i], me), a = chase(one, [p('OX', 2), p('OT', 2), 0]); if (!a) return;
      pts.forEach((s, j) => { const two = leg(floods[j], q[0] * 100 + q[1]), b = chase(two, a); if (!b) return; const three = leg(home, s[0] * 100 + s[1]), n = one.length + two.length + three.length; if ((!best || n < best.length) && chase(three, b)) best = [...one, ...two, ...three]; }); });
    return best;
  };
  see(100 + wait); note('sets out');
  leave('L'); see(110); leave('R'); leave('L'); note('the kitchen again'); see(45); sit(); see(150);
  // stand about in the pantry, well away from its robot, until the watchman comes in, then run for the other door
  leave('U'); let n = 0; while (p('OUT') !== 1) { if (n++ > 1500) throw new Error('he never came'); go(way((a, b) => a > 126 && a < 140 && b > 24 && b < 46) ?? ''); } note('the watchman, in the pantry'); see(36); leave('R'); if (p('ROOM') !== 1) throw new Error('caught in the pantry'); leave('D');
  leave('R'); note('the workshop'); const shop = held.length;
  let out = false; const side = 108;
  while (p('ROOM') !== 2) {
    if (p('ROOM') !== 5 || held.length - shop > 60 * 40) throw new Error('never got through'); if (p('DARK')) throw new Error('caught');
    if (p('OUT') !== 1) { go(way((x, t) => Math.abs(x - side) < 8 && t < 14) ?? ''); continue; }
    if (!out) { out = true; note('the watchman'); }
    const path = dodge(); if (!path) { go(''); continue; }
    note('the cupboard is open, and round him');
    for (const to of path) { let w = 0; while (p('ROOM') === 5 && !p('DARK') && p('OX') * 100 + p('OT') !== to && w++ < 6) { const dx = (to / 100 | 0) - p('OX'), dt = to % 100 - p('OT'); go(dx > 0 ? 'R' : dx < 0 ? 'L' : dt > 0 ? 'D' : 'U'); } }
    for (let w = 0; w < 6 && p('ROOM') === 5 && p('OT') === 0; w++) go('U');
  }
  note('through the door'); const through = held.length; see(240);
  return { wait, held, notes, through, quick: through - shop };
}

let best;
for (let w = +first; w <= +last; w++) {
  const r = await run(w * 9).catch((e) => { console.error(`start ${w}: ${e.message}`); return null; });
  if (!r) continue;
  console.error(`start ${w}: through the door at ${(r.through / 60).toFixed(1)} s, ${(r.quick / 60).toFixed(1)} s in the workshop`);
  if (!best || r.quick < best.quick) best = r;
}
if (!best) process.exit(1);
console.error(best.notes.join('\n'));
console.log(written(best.held));
