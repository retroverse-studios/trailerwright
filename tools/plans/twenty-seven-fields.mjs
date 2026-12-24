#!/usr/bin/env node
// Plan a drive through the open world of Twenty-Seven Fields: win a field, look at the wreck, win Cross Field, take the
// mender from the town to the ford, cross the bridge he opens into the quiet field, and be there when the bell rings
// and the rival comes back.
//   node build/plans/twenty-seven-fields.mjs ROM SYM [first wait] [last wait]
// It reads the console's memory to find its way. The rival does something else each time the start is a few frames
// later, so several starts are tried, and the best run is printed as steps. What happened, and when, goes to stderr.
import fs from 'node:fs';
import { makeConsole } from '../../app/console.js';
import { written } from './written.mjs';

const [romFile, symFile, first = 0, last = 0] = process.argv.slice(2), rom = new Uint8Array(fs.readFileSync(romFile));
const at = Object.fromEntries(fs.readFileSync(symFile, 'utf8').split('\n').map((l) => l.match(/^(\S+)\s+([0-9a-f]{4})/)).filter(Boolean).map((m) => [m[1], parseInt(m[2], 16)]));
const LATE = 230;                                   // frames before the bell to set out over the bridge
const NAMES = ['Mill Field', 'the ford', 'North Field', 'the farm', 'Cross Field', 'the town', 'the depot', 'South Field', 'the marsh'];
const turnTo = (dx, dy) => Math.round(Math.atan2(dx, -dy * 1.25) / (Math.PI / 8)) & 15;

async function run(wait, all) {
  const con = await makeConsole(rom, '', 7), held = [], notes = [];
  const v = (n, i = 0) => con.peek(at[n] + i), me = () => [v('xh'), v('yh')], rival = () => v('foe') & 128;
  let shield = 3, hits = 0, won, open;
  const note = (what) => notes.push(`${(held.length / 60).toFixed(1).padStart(6)} s  ${what}`);
  const go = (h = {}, n = 1) => { for (let i = 0; i < n; i++) { con.frame(h); held.push(h);
    if (v('shield') < shield) note(`hit, ${v('shield')} shields left`); shield = v('shield');
    if (rival() && v('hits') > hits) note(`hit the rival, ${v('hits')}`); hits = v('hits'); if (v('out')) throw new Error('lost the last shield'); } };
  const solid = (c, r) => { const p = (o) => con.peek(0xf080 + o + r); return c < 4 ? p(0) >> (4 + c) & 1 : c < 12 ? p(22) >> (11 - c) & 1 : c < 20 ? p(44) >> (c - 12) & 1 : c < 28 ? p(44) >> (27 - c) & 1 : c < 36 ? p(22) >> (c - 28) & 1 : p(66) >> (43 - c) & 1; };
  const free = (c, r) => c >= 0 && r >= 0 && c < 39 && r < 21 && !solid(c, r) && !solid(c + 1, r) && !solid(c, r + 1) && !solid(c + 1, r + 1);
  const route = (goal) => {
    const [x, y] = me(), start = [Math.min(38, (x + 2) >> 2), Math.min(20, (y + 2) >> 2)], from = new Map([[start.join(), null]]), todo = [start];
    for (const n of todo) {
      if (goal(...n)) { const path = []; for (let k = n; k; k = from.get(k.join())) path.unshift(k); return path; }
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = [n[0] + a, n[1] + b]; if (!from.has(m.join()) && free(...m)) { from.set(m.join(), n); todo.push(m); } }
    }
    return null;
  };
  const steer = (d) => { d = (d - v('dir')) & 15; go(d === 0 ? { up: true } : d === 1 ? { up: true, right: true } : d === 15 ? { up: true, left: true } : d < 8 ? { right: true } : { left: true }); };
  // drive until something is so
  const drive = (goal, done, end, most = 1500) => { let still = 0, was = ''; for (let n = 0; n < most; n++) {
    if (done()) return; if (n % 30 === 0) { still = me().join() === was ? still + 1 : 0; was = me().join(); }
    const path = route(goal); if (!path) { go({ up: true }); continue; }
    const next = path[Math.min(path.length - 1, still > 1 ? 1 : 3)], [x, y] = me(); steer(path.length < 4 && end !== undefined ? end : turnTo(next[0] * 4 - x, next[1] * 4 - y)); } throw new Error('stuck in ' + NAMES[v('room')]); };
  // the middle of a gap, so as not to catch on the hedge beside it
  const EDGE = { left: [(c, r) => c === 0 && free(0, r - 1) && free(0, r + 1), 12, -1], right: [(c, r) => c === 38 && free(38, r - 1) && free(38, r + 1), 4, 1], up: [(c, r) => r === 0 && free(c - 1, 0) && free(c + 1, 0), 0, -3], down: [(c, r) => r === 20 && free(c - 1, 20) && free(c + 1, 20), 8, 3] };
  const leave = (way) => { const [goal, end, step] = EDGE[way], want = v('room') + step; drive(goal, () => v('room') === want, end); note(NAMES[want]); };
  // run for the way out, and if the rival will not let you by, fight it for a while and try again
  const dash = (way) => { for (let k = 0; ; k++) { const was = v('room'), [goal, end, step] = EDGE[way]; try { drive(goal, () => v('room') === was + step, end, rival() ? 420 : 1500); note(NAMES[was + step]); return; } catch (e) { if (k > 3 || !rival()) throw e; note('no way past, so turn and fight'); try { fight(360); } catch (f) { if (!/went on/.test(f.message)) throw f; } } } };
  const see = (n = 60) => go({}, n);
  // turn to the rival, a little late, and fire, until it has had enough
  const fight = (most = 1500) => { let to = 0, n = 0; for (let k = 0; k < 90 && !rival(); k++) go({ up: true }); while (rival()) { if (n++ > most) throw new Error('the fight went on'); if (n % 24 === 1) to = turnTo(v('xh', 1) - me()[0], v('yh', 1) - me()[1]);
    const d = (to - v('dir')) & 15; if (v('spin')) go({}); else if (d === 0) go(v('sees') ? (n & 8 ? { fire: true } : {}) : { up: true }); else go(d < 8 ? { right: true } : { left: true });
    if (n % 300 > 230) go(n % 600 > 300 ? { up: true, left: true } : { up: true }); } note('field quiet'); };

  try {
  go({}, 90 + wait);
  leave('right'); fight(); won = held.length; see(40);
  leave('left'); leave('up');
  drive((c, r) => Math.abs(c * 4 - v('xh', 1)) < 6 && r * 4 > v('yh', 1) + 6 && r * 4 < v('yh', 1) + 16, () => v('sayt') > 0 || (Math.abs(me()[0] - v('xh', 1)) < 10 && Math.abs(me()[1] - v('yh', 1)) < 14)); note('the wreck'); see(150);
  leave('right'); fight(2400); see(40); leave('right');
  drive((c, r) => c === v('xh', 1) >> 2 && r === (v('yh', 1) >> 2) + 1, () => v('mend') === 1); note('the mender climbs in'); see(70);
  leave('up'); dash('left');
  drive((c, r) => r > 15 && Math.abs(c - 19) < 3, () => v('mend') === 2 || v('room') !== 1, 8); note('the bridge opens'); open = held.length;
  if (!all) return { wait, held, won, open, shield };
  // wait on the far bank until the bell is close, so that the tank is still crossing the quiet field when it rings
  while (v('bell') > 0 || v('bellf') + 256 * v('bellf', 1) > LATE) go({});
  leave('down');
  drive((c, r) => c === 6 && r === 10, () => v('ring') > 0, undefined, 900); note('the bell'); go({}, 420);
  } catch (e) { e.notes = notes; throw e; }
  return { wait, notes, held, won, open, shield };
}

let best;
for (let w = +first; w <= +last; w++) {
  const r = await run(w * 7, false).catch((e) => { console.error(`start ${w}: ${e.message}`, e.notes?.slice(-6).join(' | ') ?? ''); return null; });
  if (!r) continue;
  console.error(`start ${w}: ${(r.held.length / 60).toFixed(0)} s, ${r.shield} shields, bridge at ${(r.open / 60).toFixed(0)} s`);
  if (!best || r.open < best.open) best = r;
}
if (!best) process.exit(1);
best = await run(best.wait, true);
console.error(best.notes.join('\n'));
console.log(written(best.held));
