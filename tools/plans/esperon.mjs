#!/usr/bin/env node
// Three fortunes in ESPERON and some of its dice game, for its trailer.
//   node build/plans/esperon.mjs ROM SYM
// The shuffle is the cartridge's own and nothing here changes it. Where the cards end up depends on the frame the button
// is let go, so while they shuffle the plan works out, from the console's random number, how they would lie if it let go
// now, and lets go when the pairs are the ones the story needs. A person can only do that by luck.
// The steps are printed, and what is on the screen, and when, goes to stderr.
import fs from 'node:fs';
import { makeConsole } from '../../app/console.js';
import { written } from './written.mjs';

const [romFile, symFile] = process.argv.slice(2), rom = new Uint8Array(fs.readFileSync(romFile));
const at = Object.fromEntries(fs.readFileSync(symFile, 'utf8').split('\n').map((l) => l.match(/^(\S+)\s+([0-9a-f]{4})/)).filter(Boolean).map((m) => [m[1], parseInt(m[2], 16)]));
const NAMES = 'Rider,Clover,Ship,House,Tree,Clouds,Snake,Coffin,Flowers,Scythe,Rod,Birds,Child,Fox,Bear,Stars,Stork,Dog,Tower,Garden,Mountain,Paths,Mice,Heart,Ring,Book,Letter,Gentleman,Lady,Lilies,Sun,Moon,Key,Fish,Anchor,Cross'.split(',');
const [WHO, ASK, MIX, DEAL, READ, LOOK, END] = [0, 1, 2, 3, 4, 5, 6], WAYS = ['past', 'mind', 'why', 'next'], BESIDE = [-6, -1, 1, 6], CORNER = [-7, 5, -5, 7];

const con = await makeConsole(rom, 'bankswitch_3E', 1), held = [], p = (n, i = 0) => con.peek(at[n] + i);
const note = (what) => console.error(`${(held.length / 60).toFixed(2).padStart(7)} s  ${what}`);
const go = (keys, n = 1) => { while (n--) { const h = Object.fromEntries(keys.map((k) => [k, true])); con.frame(h); held.push(h); } }, see = (n) => go([], n);
const until = (test, what) => { let n = 0; while (!test()) { see(1); if (n++ > 900) throw new Error(`waited too long for ${what}: state ${p('state')}`); } };
const state = (s) => until(() => p('room') === 1 && p('state') === s && p('clock') > 1, 'state ' + s), press = (k) => { go([k], 4); see(4); };

// The random number, and what a frame does to it: eleven steps of a shift register
const bits = () => (p('rnd') | p('rnd', 1) << 8 | p('rnd', 2) << 16 | p('rnd', 3) << 24) >>> 0;
const stir = (v) => { for (let i = 0; i < 11; i++) v = (v >>> 1 ^ (v & 1 ? 0x80200003 : 0)) >>> 0; return v; };
const cards = () => Array.from({ length: 36 }, (_, i) => p('deal', i));
/** Three goes at the shuffle, as the cartridge does them. */
function three(s) { for (let k = 0; k < 3; k++) if (s.next) { s.rnd = stir(s.rnd); const v = s.rnd & (1 << 32 - Math.clz32(s.next)) - 1; if (v <= s.next) { [s.deal[s.next], s.deal[v]] = [s.deal[v], s.deal[s.next]]; s.next--; } } }
/** How the cards will lie if the button is let go now. late: how many more frames of shuffling that takes. */
function lies(late) {
  const s = { deal: cards(), rnd: bits(), next: p('next') };
  for (let i = 0; i < late; i++) { s.rnd = stir(s.rnd); three(s); if (!s.next) s.next = 35; }
  s.next = 35; while (s.next) { s.rnd = stir(s.rnd); three(s); }
  s.rnd = stir(stir(s.rnd));
  const home = (s.rnd & 3) + [7, 13, 19, 25][s.rnd >>> 2 & 3], was = s.deal.indexOf(p('me')); [s.deal[was], s.deal[home]] = [s.deal[home], s.deal[was]];
  return { deal: s.deal, home };
}
const pairs = ({ deal, home }) => WAYS.map((_, i) => [NAMES[deal[home + BESIDE[i]]], NAMES[deal[home + CORNER[i]]]]);
const told = (ps) => ps.map((x, i) => `${WAYS[i]}: ${x.join(' and ')}`).join('; ');
const LATE = Number(process.env.LATE ?? 1);

function shuffle(long, good) {
  state(ASK); see(50); note('hold fire'); go(['fire'], long); let n = 0;
  while (!good(pairs(lies(LATE)))) { go(['fire']); if (n++ > 9000) throw new Error('no such deal'); }
  const want = told(pairs(lies(LATE))); see(1); note(`let go, ${n} frames later than it might have`); state(READ);
  const got = told(pairs({ deal: cards(), home: p('home') })); if (got !== want) throw new Error(`it is\n${got}\nand not\n${want}`);
  note(got);
}
/** Every pair on its two pages. look: how long, in frames, for the board and for the large cards of each. */
function read(look, all) {
  const ps = pairs({ deal: cards(), home: p('home') });
  see(70); for (let i = 0; i < 4; i++) { press('fire'); note(`  where ${ps[i].join(' and ')} lie`); see(look[i][0]); go(['fire'], 4); note(`  ${ps[i].join(' AND ')}, large`); see(4 + look[i][1]); }
  press('fire'); see(40); press('fire'); note('  all of it'); see(all); press('fire'); state(END); see(30);
}
const again = () => { state(END); see(12); press('left'); see(20); press('fire'); until(() => p('room') !== 1, 'the title'); see(150); press('fire'); state(WHO); see(30); };
const big = 'Ship,Moon,Stars,Sun,Key,Ring,Anchor,Birds,Tree,Tower,Rider,Bear,Garden,Snake'.split(','), nice = (ps, n) => ps.flat().filter((c) => big.includes(c)).length >= n;

if (process.argv[4] === 'late') {               // how late is it? Let go five times and see which answer fits them all
  see(200); press('fire'); state(WHO); press('left'); const fits = [];
  for (let i = 0; i < 5; i++) { state(ASK); see(20); go(['fire'], 60 + i * 7); const guess = [0, 1, 2, 3].map((l) => told(pairs(lies(l)))); see(1); state(READ); const got = told(pairs({ deal: cards(), home: p('home') })); fits.push(guess.map((g) => g === got)); while (p('state') === READ) { press('fire'); see(12); } again(); press('left'); }
  console.log(fits); process.exit();
}
see(330); note('the title, and its choices'); press('right'); see(40); press('right'); see(40); press('right'); see(40); note('fire'); press('fire');
state(WHO); see(50); press('left'); note('the gentleman');
shuffle(220, (ps) => ps[3][0] === 'Letter' && ps[3][1] === 'Heart' && nice(ps, 3)); read([[40, 90], [40, 90], [40, 90], [60, 150]], 260); again(); press('right'); note('the lady');
shuffle(90, (ps) => ps[0][0] === 'Ship' && ps[0][1] === 'Moon'); read([[60, 120], [40, 80], [40, 80], [40, 80]], 90); again(); press('right'); note('the lady');
shuffle(90, (ps) => ps[0][0] === 'Letter' && ps[0][1] === 'Fox'); read([[190, 200], [30, 60], [30, 60], [30, 60]], 60);
// and then the game, for two
note('the title again'); go(['reset'], 6); see(200); press('right'); see(16); press('right'); see(40); note('two players'); press('fire'); see(120);
for (let turn = 0; turn < 12; turn++) { go(['fire'], 50 + turn * 3 % 17); note(`  throw ${turn + 1}`); see(170); for (let i = 0; i < 3; i++) { press('fire'); see(75); } }
console.log(written(held));
