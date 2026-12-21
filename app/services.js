// Optional helpers for words, pictures, voice and music. The page works with none of them.
//
// Two ways to have them, and neither puts a key or an address in this website:
//  - Run Trailerwright on your own computer (npm start). The small server there finds the tools
//    and keys in its own environment and does the asking. The page is told only their names.
//  - Type the address of a service that speaks the OpenAI way. It stays in this browser, and
//    requests go straight from this browser to that address.
const KEY = 'trailerwright-services';
export const KINDS = { words: { name: 'Words', path: '/chat/completions' }, pictures: { name: 'Pictures', path: '/images/generations' }, voice: { name: 'Narrator', path: '/audio/speech' }, music: { name: 'Music', path: null } };
export let found = {};                       // what this computer's own server offers
export let own = {};                         // typed by the visitor: { words: {url, key, model, voice} }
try { own = JSON.parse(localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY) ?? '{}'); } catch {}
export function keep(next, remember) {
  own = next;
  try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(own)); } catch {}
}
export const remembered = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } };
export function forget() { own = {}; try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch {} }

const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
export async function look() {
  found = {};
  if (local) try { const r = await fetch('api/services', { headers: { 'x-trailerwright': '1' } }); if (r.ok) found = await r.json(); } catch {}
  return found;
}
export const has = (kind) => (own[kind]?.url ? 'own' : found[kind] ? 'found' : null);

async function ask(url, body, headers, wants) {
  let r;
  try { r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(600000) }); }
  catch (e) { throw new Error(e.name === 'TimeoutError' ? 'it took too long to answer' : 'no answer. The service may be off, or it may not allow requests from this page'); }
  if (!r.ok) throw new Error(`it answered ${r.status}. ${(await r.text()).slice(0, 160)}`);
  return wants === 'json' ? r.json() : r.arrayBuffer();
}
const mine = (kind, body, wants) => { const s = own[kind]; return ask(s.url.replace(/\/+$/, '') + KINDS[kind].path, { ...(s.model ? { model: s.model } : {}), ...body }, s.key ? { authorization: 'Bearer ' + s.key } : {}, wants); };
const theirs = (kind, body, wants) => ask('api/' + kind, body, { 'x-trailerwright': '1' }, wants);

const RULES = `You write movie trailers for Atari 2600 games in the grand style of 1980s cinema trailers.
Use only facts in the description. Do not invent characters, places, features or numbers. Plain, strong, short words.
Answer with JSON only, in this shape:
{"story":["","",""],"cards":["","",""],"pictures":["","",""]}
story: three lines for the narrator, at most 12, 9 and 6 words. The first sets the scene, the second brings trouble, the third turns it.
cards: three commands or boasts for title cards, at most 3 words each.
pictures: three scenes for a painter to match the story lines, one sentence each, with no words or lettering in the picture.`;
export async function writeWords(title, about) {
  const body = { messages: [{ role: 'system', content: RULES }, { role: 'user', content: `Game: ${title}\nDescription: ${about}` }], temperature: 0.8, stream: false };
  const j = has('words') === 'own' ? await mine('words', body, 'json') : await theirs('words', body, 'json');
  const text = j.choices?.[0]?.message?.content ?? '', a = text.indexOf('{'), b = text.lastIndexOf('}');
  let o; try { o = JSON.parse(text.slice(a, b + 1)); } catch { throw new Error('the model did not answer in the shape asked for. Try again'); }
  const three = (v) => [0, 1, 2].map((i) => String(v?.[i] ?? '').slice(0, 120));
  return { story: three(o.story), cards: three(o.cards), pictures: three(o.pictures) };
}
const STYLE = '1980s painted video game box art, gouache and airbrush, dramatic light, rich colour, wide cinematic composition, no text, no lettering';
export async function paint(scene) {
  const prompt = `${scene.replace(/\.?\s*$/, '')}. ${STYLE}`;
  let bytes;
  if (has('pictures') === 'own') { const j = await mine('pictures', { prompt, n: 1, size: '1536x1024', response_format: 'b64_json' }, 'json'), d = j.data?.[0]; if (!d?.b64_json) throw new Error('it sent no picture'); bytes = Uint8Array.from(atob(d.b64_json), (c) => c.charCodeAt(0)); }
  else bytes = await theirs('pictures', { prompt });
  return createImageBitmap(new Blob([bytes]));
}
export const speak = (text) => (has('voice') === 'own' ? mine('voice', { input: text, voice: own.voice.voice || 'alloy', response_format: 'mp3' }) : theirs('voice', { text }));
export const compose = (about) => theirs('music', { about });
