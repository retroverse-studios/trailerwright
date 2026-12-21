// Builds site/: the app in one script, its page, its fonts, and the licences of what is inside.
import { build } from 'esbuild';
import fs from 'node:fs';
const r = await build({ entryPoints: ['app/main.js'], bundle: true, minify: true, format: 'iife', outfile: 'site/app.js', metafile: true, legalComments: 'none', external: ['fs', 'path'], define: { 'process.env.NODE_ENV': '"production"', global: 'globalThis' }, logLevel: 'warning' });
const used = new Set(['node_modules/@fontsource/cinzel']);
for (const i of Object.keys(r.metafile.inputs)) { const m = i.match(/^.*node_modules\/((?:@[^/]+\/)?[^/]+)/); if (m) used.add(m[0]); }
const notes = [...used].sort().map((d) => { const p = JSON.parse(fs.readFileSync(d + '/package.json', 'utf8')), f = fs.readdirSync(d).find((n) => /^(licen[cs]e|copying)/i.test(n)); const inside = f ? '' : (fs.readFileSync(d + '/README.md', 'utf8').match(/\n[^\n]*licen[cs]e[^\n]*\n[\s\S]*Permission is hereby[\s\S]*/i)?.[0] ?? '').trim(); if (!f && !inside) throw new Error('No licence text in ' + d); return `${p.name} ${p.version} (${p.license})\n\n${f ? fs.readFileSync(d + '/' + f, 'utf8').trim() : inside}`; });
fs.writeFileSync('site/licences.txt', notes.join('\n\n----\n\n') + '\n');
fs.mkdirSync('site/fonts', { recursive: true });
for (const w of [600, 800]) fs.copyFileSync(`node_modules/@fontsource/cinzel/files/cinzel-latin-${w}-normal.woff2`, `site/fonts/cinzel-${w}.woff2`);
fs.copyFileSync('app/page.html', 'site/index.html');
console.log(`site/app.js ${Math.round(fs.statSync('site/app.js').size / 1024)} KB, with ${[...used].map((d) => d.split('node_modules/')[1]).join(', ')}`);
