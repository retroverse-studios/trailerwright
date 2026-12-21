// What was held in each frame, as steps the robot can follow: _240 F6 _30 LF8 ...
const LETTERS = { up: 'U', down: 'D', left: 'L', right: 'R', fire: 'F', select: 'S', reset: 'X' };
export function written(held) {
  const out = [];
  for (const h of held) { const k = Object.keys(LETTERS).filter((b) => h[b]).map((b) => LETTERS[b]).join('') || '_', last = out[out.length - 1]; if (last?.[0] === k) last[1]++; else out.push([k, 1]); }
  let s = ''; out.forEach(([k, n], i) => { s += (i ? (i % 24 ? ' ' : '\n') : '') + k + n; });
  return s;
}
