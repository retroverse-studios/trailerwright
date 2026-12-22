// Checks the page of every trailer: each film and caption file answers, each picture is there, and one plays in place.
//   node tools/test-gallery.mjs [address]
import fs from 'node:fs'; import { chrome } from './chrome.mjs';
const want = JSON.parse(fs.readFileSync(new URL('../trailers/gallery.json', import.meta.url))).flatMap((g) => g.films).length;
const url = process.argv[2] || 'https://2600.retroverse.studio/trailers.html'; let bad = 0; const no = (ok, what) => { if (!ok) { bad++; console.log('  ' + what); } };
for (const [kind, size] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844, mobile: true }]]) {
  const c = await chrome(url, size);
  await c.until(`!!document.querySelector('a[data-trailer]')`, 20000);
  const films = JSON.parse(await c.js(`JSON.stringify([...document.querySelectorAll('a[data-trailer]')].map((a) => [a.href, new URL(a.dataset.captions, location).href, a.dataset.page, a.querySelector('img').src]))`));
  if (kind === 'desktop') await Promise.all(films.map(async (all) => { for (const f of all) { const r = await fetch(f, { method: 'HEAD', signal: AbortSignal.timeout(20000) }); no(r.ok, `${r.status} ${f}`); if (/vtt|mp4/.test(f)) no(r.headers.get('access-control-allow-origin') === '*', `not open to this page: ${f}`); } }));
  no(films.length === want, `${films.length} films, not ${want}`);
  const shown = (k) => c.js(`document.querySelector('.film-pills [data-group="${k}"]').click(), [...document.querySelectorAll('a[data-trailer]')].filter((a) => a.offsetParent).length`);
  no(await shown(6) === 2 && await shown('all') === want, kind + ': the pills do not filter'); no(await c.js('document.documentElement.scrollWidth <= innerWidth + 1'), kind + ': too wide');
  await c.js(`document.querySelectorAll('a[data-trailer]')[20].click()`);
  no(await c.until(`(() => { const v = document.querySelector('.rv-stage video'); return v && v.currentTime > .4 && v.textTracks[0]?.cues?.length > 3 })()`, 20000) || (await c.js(`document.querySelector('.rv-stage video').textTracks[0].mode = 'showing', 1`), await c.until(`document.querySelector('.rv-stage video').textTracks[0].cues?.length > 3 && document.querySelector('.rv-stage video').currentTime > .4`, 10000)), kind + ': did not play with captions');
  await c.wait(9000); if (process.env.SHOTS) await c.shot(`${process.env.SHOTS}/gallery-${kind}.png`);
  await c.js(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); no(await c.js(`!document.querySelector('.rv-stage')`), kind + ': did not close'); await c.close();
}
console.log(bad ? bad + ' wrong' : 'gallery ok'); process.exit(bad ? 1 : 0);
