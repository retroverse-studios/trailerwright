import { makeConsole, cartTypes, palette } from './console.js';
import { robot, moments, change, flickers } from './play.js';
import { shotList, drawAt, drawGame, LENGTH, FPS } from './cut.js';
import { mix, MOODS } from './score.js';
import { save } from './save.js';
import * as services from './services.js';

const $ = (id) => document.getElementById(id), view = $('view'), x = view.getContext('2d', { alpha: false });
const rest = () => new Promise((r) => setTimeout(r, 0));
const PLAY_SECONDS = 75, SELF_SECONDS = 90;
const DEFAULTS = { studio: 'A homebrew production', story: ['In a world 160 pixels wide', 'one machine had 128 bytes of memory', 'It was enough'], cards: ['One joystick', 'One button', 'One chance'], end: 'Play it now', address: '' };
const EXAMPLE = {
  title: 'Last Spur', studio: 'RetroVerse Studios', type: 'bankswitch_3E', ai: ['words', 'pictures'],
  story: ['In the Cinder Basin, word travels only as fast as a rider, or a copper wire', 'Three years ago, the wire north went dead', 'Tonight, it is sending'],
  cards: ['Ride the frontier', 'Cut the wire', 'Outrun the news'], end: 'Play it now in your browser', address: 'last-spur.retroverse.studio',
  about: 'An open-world Western. In the Cinder Basin, news travels only as fast as a rider or a telegraph wire. Three years ago the wire north of Redwater was snapped, and tonight it is sending messages.',
  pictures: ['example/rider.jpg', 'example/wire.jpg', 'example/key.jpg'],
};
const state = { film: null, moments: null, shots: [], words: { title: '', ...structuredClone(DEFAULTS) }, pictures: [null, null, null], ai: new Set(), mood: 'epic', music: null, musicCredit: null, gameSound: true, voice: null, credits };
let rom = null, romType = '', sound = null, stale = true, seed = 1, job = 0, ac = null, src = null, startedAt = 0, at = 0, playing = false, scenes = [];
const said = new Map();         // narrator's lines, by their words

function credits() {
  const out = ['Game footage recorded from the cartridge. Cut with Trailerwright'], names = { words: 'words', pictures: 'pictures', music: 'music', voice: 'voice' }, used = Object.keys(names).filter((k) => state.ai.has(k));
  if (used.length) { const list = used.map((k) => names[k]), s = list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list.at(-1) : list[0]; out.push(s[0].toUpperCase() + s.slice(1) + ' made with generative AI models'); }
  if (state.musicCredit) out.push(state.musicCredit);
  return out;
}
const tell = (t, bad) => { $('message').textContent = t; $('message').classList.toggle('bad', !!bad); };
const busy = (t) => { $('busy').hidden = !t; $('busy').textContent = t ?? ''; };
const context = () => (ac ??= new AudioContext());

// ---------- the film ----------
const finish = (film) => {
  // The lines with something on them; games start and end their picture at different heights.
  const w = film.width; let top = film.height, bottom = 0;
  for (let i = 30; i < film.frames.length; i += 29) { const px = film.frames[i].px; for (let y = 0; y < film.height; y++) { let on = false; for (let k = 0; k < w; k += 2) if (px[y * w + k]) { on = true; break; } if (on) { if (y < top) top = y; if (y > bottom) bottom = y; } } }
  const used = Math.max(1, bottom - top + 1); film.lines = Math.min(film.height, Math.max(192, used)); film.top = Math.max(0, Math.min(film.height - film.lines, top - Math.floor((film.lines - used) / 2)));
};
const blank = (con) => ({ frames: [], width: con.width, height: con.height, rate: con.rate, top: Math.max(0, Math.floor((con.height - 192) / 2)), lines: Math.min(192, con.height), start: 0 });

async function robotPlays() {
  const mine = ++job; stop(); const con = await makeConsole(rom, romType, 7), film = blank(con), player = robot(seed * 31 + 5), N = PLAY_SECONDS * FPS;
  let moved = 1, shown = performance.now();
  for (let f = 0; f < N; f++) {
    film.frames.push(con.frame(player(f, moved)));
    if (f > 2) moved = change(film.frames[f].px, film.frames[f - 2].px);
    if (performance.now() - shown > 30) { drawGame(x, view.width, view.height, film, f); busy(`Playing the game… ${Math.round(100 * f / N)}%`); await rest(); shown = performance.now(); if (mine !== job) return false; }
  }
  film.start = 300; finish(film); film.halves = flickers(film.frames); state.film = film; return true;
}

const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Space: 'fire', KeyS: 'select', KeyR: 'reset' };
async function iPlay() {
  const mine = ++job; stop(); const con = await makeConsole(rom, romType, 7), film = blank(con), held = {}, audio = context(); await audio.resume();
  let over = false, first = 0, clock = audio.currentTime + 0.08, bag = [];
  const down = (e) => { if (e.code === 'Enter' || e.code === 'Escape') { over = true; e.preventDefault(); return; } const b = KEYS[e.code]; if (b) { held[b] = e.type === 'keydown'; if (b === 'fire' && !first) first = film.frames.length || 1; e.preventDefault(); } };
  addEventListener('keydown', down); addEventListener('keyup', down); view.focus(); $('deck').hidden = $('tools').hidden = true;
  view.scrollIntoView({ block: 'center' });
  const began = performance.now();
  await new Promise((go) => { const tick = () => {
    if (over || mine !== job || film.frames.length >= SELF_SECONDS * FPS) return go();
    const due = Math.floor((performance.now() - began) * FPS / 1000); let n = 0;
    while (film.frames.length < due && n++ < 6) {
      try { film.frames.push(con.frame(held)); } catch (e) { tell(e.message, true); over = true; return go(); }
      bag.push(film.frames.at(-1).pcm);
      if (bag.length === 3) { const len = bag.reduce((a, b) => a + b.length, 0), b = audio.createBuffer(1, len, Math.round(con.rate)), d = b.getChannelData(0); let o = 0; for (const p of bag) { d.set(p, o); o += p.length; } bag = []; const s = audio.createBufferSource(), g = audio.createGain(); g.gain.value = 0.4; s.buffer = b; s.connect(g).connect(audio.destination); clock = Math.max(clock, audio.currentTime + 0.03); s.start(clock); clock += b.duration; }
    }
    if (film.frames.length) drawGame(x, view.width, view.height, film, film.frames.length - 1);
    busy(`Arrow keys and Space. S is Select, R is Reset. Press Enter when you are done: ${Math.max(0, Math.ceil(SELF_SECONDS - film.frames.length / FPS))} seconds left`);
    requestAnimationFrame(tick);
  }; tick(); });
  removeEventListener('keydown', down); removeEventListener('keyup', down); $('deck').hidden = $('tools').hidden = !state.film;
  if (mine !== job) return false;
  if (film.frames.length < 15 * FPS) { busy(); tell('That was a little short. Play for at least 15 seconds, so there is enough to choose from.', true); show(at); return false; }
  film.start = Math.min(first + 60, film.frames.length - 700); finish(film); film.halves = flickers(film.frames); state.film = film; return true;
}

function pickMoments() { state.moments = moments(state.film, palette, seed); state.shots = shotList(state.moments); stale = true; }
async function present() { busy('Finding the best moments…'); await rest(); pickMoments(); $('deck').hidden = $('tools').hidden = false; $('panel').inert = false; await playFrom(0); }

async function load(bytes, name, preset) {
  tell(''); $('drop').hidden = true; stop(); rom = bytes; seed = 1; said.clear();
  romType = preset?.type ?? $('type').value;
  Object.assign(state, { pictures: [null, null, null], ai: new Set(preset?.ai ?? []), music: null, musicCredit: null });
  if (!MOODS[state.mood]) state.mood = $('mood').value = 'epic';
  state.words = { ...structuredClone(DEFAULTS), title: name, ...(preset ? structuredClone({ title: preset.title, studio: preset.studio, story: preset.story, cards: preset.cards, end: preset.end, address: preset.address }) : {}) };
  $('about').value = preset?.about ?? ''; scenes = []; fill(); [0, 1, 2].forEach(thumb);
  try {
    if (preset) await Promise.all(preset.pictures.map(async (u, i) => { const r = await fetch(u); if (r.ok) { state.pictures[i] = await createImageBitmap(await r.blob()); thumb(i); } }));
    busy('Switching on…'); await rest();
    if (await robotPlays()) await present();
  } catch (e) { console.error(e); busy(); $('drop').hidden = !!state.film; tell(`This cartridge would not run. ${e.message ?? e} If you know its type, choose it under “Cartridge not recognised?” and load it again.`, true); }
}

// ---------- showing it ----------
const time = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function show(t) { at = Math.min(LENGTH - 0.01, Math.max(0, t)); if (state.film && state.shots.length) drawAt(x, view.width, view.height, at, state); $('seek').value = at; $('clock').textContent = `${time(at)} / ${time(LENGTH)}`; }
function stop() { if (src) { src.onended = null; try { src.stop(); } catch {} src = null; } playing = false; $('play').textContent = 'Play'; }
async function listen() {
  if (!stale && sound) return;
  busy('Performing the score…'); await rest();
  const get = (t) => said.get(t);
  state.voice = { story: state.words.story.map(get), cards: state.words.cards.map(get), title: get(state.words.title) };
  sound = await mix(state); stale = false; busy();
}
async function playFrom(t) {
  stop(); const mine = ++job;
  try { await listen(); await document.fonts.load('800 40px Cinzel'); await document.fonts.load('600 40px Cinzel'); } catch (e) { busy(); tell('The sound could not be made. ' + e.message, true); return; }
  if (mine !== job) return;
  busy(); const audio = context();
  // A browser will not start sound without a press. Show the first frame and wait for Play.
  if (audio.state !== 'running') { await Promise.race([audio.resume(), new Promise((r) => setTimeout(r, 300))]); if (audio.state !== 'running') { show(t); return; } }
  src = audio.createBufferSource(); src.buffer = sound; src.connect(audio.destination); startedAt = audio.currentTime - t; src.start(0, t); playing = true; $('play').textContent = 'Pause';
  const tick = () => { if (!playing || mine !== job) return; const now = audio.currentTime - startedAt; if (now >= LENGTH - 0.02) { stop(); show(42.9); return; } show(now); requestAnimationFrame(tick); };
  tick();
}
const changed = () => { stale = true; if (playing) playFrom(at); else show(at); };

// ---------- words ----------
const FIELDS = { 'w-title': ['title'], 'w-studio': ['studio'], 'w-end': ['end'], 'w-address': ['address'] };
[0, 1, 2].forEach((i) => { FIELDS['w-story' + i] = ['story', i]; FIELDS['w-card' + i] = ['cards', i]; });
function fill() { for (const id in FIELDS) { const [k, i] = FIELDS[id]; $(id).value = i === undefined ? state.words[k] : state.words[k][i]; } }
for (const id in FIELDS) $(id).addEventListener('input', () => { const [k, i] = FIELDS[id], v = $(id).value.trim(); if (i === undefined) state.words[k] = v; else state.words[k][i] = v; if (said.size) stale = true; if (!playing) show(at); });

// ---------- pictures ----------
function thumb(i) { const l = $('pic' + i), p = state.pictures[i]; l.querySelector('canvas')?.remove(); l.classList.toggle('has', !!p); l.querySelector('span').textContent = p ? 'Change' : `Add ${i + 1}`; if (p) { const c = document.createElement('canvas'); c.width = 192; c.height = 108; const k = Math.max(192 / p.width, 108 / p.height); c.getContext('2d').drawImage(p, (192 - p.width * k) / 2, (108 - p.height * k) / 2, p.width * k, p.height * k); l.prepend(c); } }
[0, 1, 2].forEach((i) => $('pic' + i).querySelector('input').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { state.pictures[i] = await createImageBitmap(f); if (!state.pictures.some((p, k) => k !== i && p)) state.ai.delete('pictures'); thumb(i); if (!playing) show([8.5, 16, 19.5][i]); } catch { tell('That picture could not be opened.', true); } }));

// ---------- music ----------
async function useMusic(bytes, credit, ai) { state.music = await context().decodeAudioData(bytes); state.musicCredit = credit ?? null; state.ai[ai ? 'add' : 'delete']('music'); $('mood').value = 'own'; state.mood = 'own'; changed(); }
$('mood').addEventListener('change', () => { if ($('mood').value === 'own') { $('musicfile').click(); if (!state.music) $('mood').value = MOODS[state.mood] ? state.mood : 'epic'; return; } state.mood = $('mood').value; state.music = null; state.musicCredit = null; state.ai.delete('music'); changed(); });
$('musicfile').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) try { await useMusic(await f.arrayBuffer()); tell(`Using ${f.name}. Its biggest hit lands on the big moment.`); } catch { tell('That music could not be opened.', true); } });
$('gamesound').addEventListener('change', (e) => { state.gameSound = e.target.checked; changed(); });

// ---------- buttons ----------
$('choose').onclick = () => $('file').click();
$('another').onclick = () => { stop(); job++; $('file').click(); };
$('file').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) take(f); };
async function take(f) {
  if (f.size < 1024 || f.size > 1024 * 1024) { tell('That does not look like an Atari 2600 ROM. They are between 1 KB and 1 MB.', true); return; }
  const name = f.name.replace(/\.[^.]+$/, '').replace(/[([].*$/, '').replace(/[_-]+/g, ' ').trim().replace(/\b[a-z]/g, (c) => c.toUpperCase()) || 'Untitled';
  await load(new Uint8Array(await f.arrayBuffer()), name);
}
$('try').onclick = async () => { context(); busy('Fetching Last Spur…'); try { const r = await fetch('example/last-spur.bin'); if (!r.ok) throw new Error(r.status); await load(new Uint8Array(await r.arrayBuffer()), 'Last Spur', EXAMPLE); } catch { busy(); tell('Last Spur could not be fetched. Check your connection.', true); } };
const stage = $('stage');
for (const t of ['dragenter', 'dragover']) stage.addEventListener(t, (e) => { e.preventDefault(); stage.classList.add('over'); });
for (const t of ['dragleave', 'drop']) stage.addEventListener(t, (e) => { e.preventDefault(); stage.classList.remove('over'); });
stage.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f) { context(); take(f); } });
$('play').onclick = () => { if (playing) { stop(); job++; } else playFrom(at > LENGTH - 10 ? 0 : at); };
$('seek').oninput = () => { const t = Number($('seek').value); if (playing) { stop(); job++; } show(t); };
$('shuffle').onclick = async () => { seed++; stop(); try { if (await robotPlays()) await present(); } catch (e) { busy(); tell(e.message, true); } };
$('self').onclick = async () => { tell(''); if (await iPlay()) await present(); else busy(); };
let saving = null;
$('save').onclick = async () => {
  if (saving) { saving.stop = true; return; }
  stop(); job++; const me = (saving = { stop: false }); $('panel').inert = true; tell('');
  try {
    await listen(); $('save').textContent = 'Cancel';
    const blob = await save(state, sound, { height: Number($('size').value), cancelled: () => me.stop, onProgress: (p) => busy(`Saving the video… ${Math.round(p * 100)}%`) });
    if (blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${(state.words.title || 'trailer').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'trailer'}-trailer.mp4`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); tell(`Saved ${a.download} (${(blob.size / 1e6).toFixed(1)} MB).`); }
  } catch (e) { console.error(e); tell(e.message, true); }
  saving = null; busy(); $('save').textContent = 'Save video'; $('panel').inert = false; show(at);
};
for (const t of cartTypes) $('type').add(new Option(t.name, t.id));

// ---------- your own AI models ----------
let working = false;
async function helper(button, label, task) {
  if (working) return; working = true; stop(); job++; const was = button.textContent; for (const b of $('ai').children) b.disabled = true; button.textContent = label; tell('');
  try { await task(); } catch (e) { tell(`${was}: ${e.message}`, true); }
  working = false; button.textContent = was; for (const b of $('ai').children) b.disabled = false; show(at);
}
const HELPERS = {
  words: ['Write the words', 'Writing…', async () => {
    if (!$('about').value.trim()) throw new Error('say what the game is about first, in the box above');
    const w = await services.writeWords(state.words.title, $('about').value.trim()); state.words.story = w.story; state.words.cards = w.cards; scenes = w.pictures; state.ai.add('words'); fill(); stale = true; at = 9; tell('Check the words. A model can get facts wrong.');
  }],
  pictures: ['Paint the pictures', 'Painting…', async () => {
    const about = $('about').value.trim(); if (!about && !scenes.some(Boolean)) throw new Error('say what the game is about first, in the box above');
    for (let i = 0; i < 3; i++) { tell(`Painting picture ${i + 1} of 3…`); state.pictures[i] = await services.paint(scenes[i] || `${state.words.story[i]}. ${about}`); state.ai.add('pictures'); thumb(i); show([8.5, 16, 19.5][i]); }
    tell('The pictures are in.');
  }],
  voice: ['Speak the lines', 'Speaking…', async () => {
    const lines = [...state.words.story, ...state.words.cards, state.words.title].filter(Boolean); let n = 0;
    for (const l of lines) { tell(`Line ${++n} of ${lines.length}…`); if (!said.has(l)) said.set(l, await context().decodeAudioData(await services.speak(l))); }
    state.ai.add('voice'); stale = true; at = 0; tell('The narrator is in. Press Play.');
  }],
  music: ['Compose the music', 'Composing…', async () => {
    const about = $('about').value.trim(); if (!about) throw new Error('say what the game is about first, in the box above');
    tell('This can take a few minutes.'); await useMusic(await services.compose(about), services.found.musicCredit, true); at = 0; tell('The music is in. Press Play.');
  }],
};
function offer() {
  $('ai').replaceChildren(); const any = Object.keys(HELPERS).filter((k) => services.has(k));
  for (const k of any) { const b = document.createElement('button'), [name, doing, task] = HELPERS[k]; b.type = 'button'; b.className = 'btn'; b.textContent = name; b.onclick = () => helper(b, doing, task); $('ai').append(b); }
  $('ai-none').hidden = any.length > 0; $('about-row').hidden = !any.some((k) => k !== 'voice');
}
const field = (kind, name, label, type, hint) => { const l = document.createElement('label'), i = document.createElement('input'); l.append(label + ' ', i); i.name = `${kind}-${name}`; i.type = type; i.placeholder = hint; i.autocomplete = 'off'; i.value = services.own[kind]?.[name] ?? ''; return l; };
$('settings-open').onclick = () => {
  const f = Object.entries(services.found).filter(([k]) => k in services.KINDS).map(([k, v]) => `${services.KINDS[k].name}: ${v}`);
  $('found').textContent = f.length ? `Found on this computer. ${f.join('. ')}. These are used unless you give another address below.` : 'Nothing was found on this computer. Give an address below, or run Trailerwright on your own computer to have it look.';
  $('own').replaceChildren(...['words', 'pictures', 'voice'].map((k) => { const s = document.createElement('fieldset'), g = document.createElement('legend'); g.textContent = services.KINDS[k].name; s.append(g, field(k, 'url', 'Address', 'url', k === 'words' ? 'http://localhost:11434/v1' : 'https://…/v1'), field(k, 'model', 'Model', 'text', ''), field(k, 'key', 'Key, if it needs one', 'password', '')); if (k === 'voice') s.append(field(k, 'voice', 'Voice', 'text', 'alloy')); return s; }));
  $('remember').checked = services.remembered(); $('settings').returnValue = ''; $('settings').showModal();
};
$('settings').addEventListener('close', () => {
  if ($('settings').returnValue !== 'keep') return; const next = {};
  for (const i of $('own').querySelectorAll('input')) { const [k, n] = i.name.split('-'), v = i.value.trim(); if (v) (next[k] ??= {})[n] = v; }
  services.keep(next, $('remember').checked); offer();
});
$('forget').onclick = () => { services.forget(); $('settings').close('cancel'); offer(); tell('Forgotten.'); };
services.look().then(offer); offer();

// ---------- the example film ----------
const film = $('film'), strip = [...document.querySelectorAll('.strip button')];
for (const b of strip) b.addEventListener('click', () => { stop(); job++; const go = () => { film.currentTime = Number(b.dataset.at) + 0.02; film.play().catch(() => {}); }; film.scrollIntoView({ block: 'center' }); if (film.readyState) go(); else { film.addEventListener('loadedmetadata', go, { once: true }); film.load(); } });
film.addEventListener('timeupdate', () => { let now = null; for (const b of strip) if (Number(b.dataset.at) <= film.currentTime) now = b; for (const b of strip) b.toggleAttribute('aria-current', b === now && film.currentTime > 0); });
