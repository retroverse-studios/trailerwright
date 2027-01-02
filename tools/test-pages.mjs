// Checks the trailers on the games' pages, on this Mac or on the live sites.
//   node tools/test-pages.mjs http://localhost:8899/         a server at the folder that holds every repo
//   node tools/test-pages.mjs live [name ...]                the real addresses
// For each trailer, at desktop and phone width: the page does not scroll sideways, the card is on screen and covers no words,
// a click plays the film where the hero was, with captions, and Escape puts the hero back.
import fs from 'node:fs'; import { chrome } from './chrome.mjs';
const [base, ...only] = process.argv.slice(2), root = new URL('..', import.meta.url).pathname.replace(/%20/g, ' ');
const pages = JSON.parse(fs.readFileSync(root + 'trailers/pages.json')), shots = process.env.SHOTS, live = {};
for (const g of JSON.parse(fs.readFileSync(root + 'trailers/gallery.json'))) for (const f of g.films) live[f[0]] = f[3];
const todo = [...pages.flatMap((p) => p.trailers.map((t, i) => [t, i, p.page])), ['last-spur', 0, 'last-spur/site/index.html']].filter(([t]) => !only.length || only.includes(t));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0;
const one = async ([name, i, page]) => {
  const url = base === 'live' ? (pages.find((p) => p.page === page)?.url || live[name]) : base + page, said = [];
  const pic = `${shots}/${name}-${page.split('/').slice(0, -1).join('-')}`;
  for (const [kind, size] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844, mobile: true }]]) {
    let c; try {
      c = await chrome(url, size);
      const ev = (s) => c.js(s);
      for (let k = 0; k < 60 && !(await ev(`document.readyState==='complete' && !!document.querySelector('a[data-trailer]')`)); k++) await sleep(250);
      await sleep(600);
      const look = JSON.parse(await ev(`(() => { const a = document.querySelectorAll('a[data-trailer]')[${i}], r = a.getBoundingClientRect(), hits = [];
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) { const t = w.currentNode, p = t.parentElement; if (!t.data.trim() || a.contains(p) || p.closest('script,style,svg,noscript,[aria-hidden=true]')) continue;
          const g = document.createRange(); g.selectNodeContents(t); for (const q of g.getClientRects()) if (q.width > 1 && q.left < r.right - 2 && q.right > r.left + 2 && q.top < r.bottom - 2 && q.bottom > r.top + 2) { hits.push(t.data.trim().slice(0, 30)); break; } }
        const im = a.querySelector('img'); return JSON.stringify({ hits, w: r.width, left: r.left, right: r.right, top: r.top + scrollY, wide: document.documentElement.scrollWidth - innerWidth, pic: !im || im.naturalWidth > 0 }); })()`));
      if (shots) await c.shot(`${pic}-${kind}.png`);
      const no = (ok, what) => ok || said.push(`${kind}: ${what}`);
      no(look.w > 60 && look.left >= 0 && look.right <= size.width + 1, `card off screen ${JSON.stringify(look)}`); no(!look.hits.length, `covers ${look.hits.join(' | ')}`); no(look.wide <= 1, `page ${look.wide} px too wide`); no(look.pic, 'poster missing');
      await ev(`document.querySelectorAll('a[data-trailer]')[${i}].click()`);
      let s; for (let k = 0; k < 80; k++) { s = JSON.parse(await ev(`(() => { const v = document.querySelector('.rv-stage video'); if (!v) return '{}'; const r = v.getBoundingClientRect(); return JSON.stringify({ t: v.currentTime, d: v.duration, w: v.videoWidth, muted: v.muted, cw: r.width, cues: v.textTracks[0]?.cues?.length ?? (v.textTracks[0] && (v.textTracks[0].mode = 'showing', -1)), hero: getComputedStyle(document.querySelector('.hero, .poster') || document.body).display, err: v.error?.message }); })()`)); if (s.t > 0.4 && s.cues > 0) break; await sleep(250); }
      no(s.t > 0.4, `did not play ${JSON.stringify(s)}`); no(s.w === 1920 && s.d > 50 && s.d < 56, `film is ${s.w} wide, ${s.d} s`); no(s.cues > 3, `captions ${s.cues}`); no(!s.muted, 'muted'); no(s.cw > 340, `film ${s.cw} px wide`);
      if (shots) await c.shot(`${pic}-${kind}-playing.png`);
      await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); no(await ev(`!document.querySelector('.rv-stage') && document.querySelectorAll('a[data-trailer]')[${i}].getBoundingClientRect().width > 60`), 'did not close');
    } catch (e) { said.push(`${kind}: ${e.message}`); } finally { await c?.close?.(); }
  }
  if (said.length) bad++; console.log(`${name} on ${page}` + (said.length ? '\n   ' + said.join('\n   ') : ': ok'));
};
await Promise.all([0, 1, 2, 3].map(async () => { while (todo.length) await one(todo.shift()); }));
console.log(bad ? `${bad} with something wrong` : 'all ok'); process.exit(bad ? 1 : 0);
