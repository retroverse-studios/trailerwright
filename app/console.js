// A 2600 with no screen of its own: hand it buttons, get back a picture and the sound of one frame.
import BoardM from '6502.ts/lib/machine/stella/Board';
import ConfigM from '6502.ts/lib/machine/stella/Config';
import FactoryM from '6502.ts/lib/machine/stella/cartridge/CartridgeFactory';
import InfoM from '6502.ts/lib/machine/stella/cartridge/CartridgeInfo';

const open = (m) => { while (m && typeof m === 'object' && 'default' in m) m = m.default; return m; };
const Board = open(BoardM), Config = open(ConfigM), Factory = open(FactoryM), Info = open(InfoM);

export const cartTypes = Object.values(Info.CartridgeType).filter((t) => typeof t === 'string' && !/unknown/i.test(t))
  .map((t) => ({ id: t, name: Info.describeCartridgeType(t) }));

// Pictures are kept as one byte a pixel, into this shared list of colours.
export const palette = new Uint32Array(256);
const known = new Map();
function colour(v) {
  v = (v | 0xff000000) >>> 0;
  let i = known.get(v);
  if (i === undefined) { i = Math.min(255, known.size); known.set(v, i); palette[i] = v; }
  return i;
}
colour(0);

export async function makeConsole(rom, type, seed = 1, left = 'B') {
  // Big homebrew cartridges (3E can be 512K) are not always recognised, so try that before giving up.
  const cart = await new Factory().createCartridge(rom, type || undefined)
    .catch((e) => { if (type || rom.length < 8192 || rom.length % 2048) throw e; return new Factory().createCartridge(rom, 'bankswitch_3E'); });
  const board = new Board(Config.create({ tvMode: 0, pcmAudio: true, randomSeed: seed }), cart);
  const video = board.getVideoOutput(), pcm = board.getPCMChannel();
  const width = video.getWidth(), height = video.getHeight(), rate = pcm.getSampleRate();
  let done = null, sound = [];
  video.setSurfaceFactory(() => {
    const px = new Uint32Array(width * height);
    const s = { getWidth: () => width, getHeight: () => height, getBuffer: () => px, getByteOrder: () => 0, fill(v) { px.fill(v); return s; } };
    return s;
  });
  video.newFrame.addHandler((s) => { done = s.getBuffer(); });
  const CHUNK = 32;
  pcm.setFrameBufferFactory(() => { const c = new Float32Array(CHUNK); return { getLength: () => CHUNK, getContent: () => c, getSampleRate: () => rate, replaceUnderlyingBuffer() {} }; });
  pcm.newFrame.addHandler((b) => sound.push(b.getContent()));
  board.setAudioEnabled(true);
  board.boot();
  const joy = board.getJoystick0(), panel = board.getControlPanel();
  if (left === 'A') panel.getDifficultySwitchP0().toggle(false);      // the left difficulty switch
  const buttons = { left: joy.getLeft(), right: joy.getRight(), up: joy.getUp(), down: joy.getDown(), fire: joy.getFire(), select: panel.getSelectSwitch(), reset: panel.getResetButton() };
  return {
    width, height, rate, type: Info.describeCartridgeType(cart.getType()),
    peek: (a) => board.getBus().peek(a),               // the console's memory, to plan a route by
    frame(held = {}) {
      for (const b in buttons) buttons[b].toggle(!!held[b]);
      done = null;
      for (let i = 0; !done; i++) {
        if (i > 3000) throw new Error('The cartridge stopped drawing a picture.');
        board.tick(228);
      }
      const px = new Uint8Array(width * height);
      let last = -1, at = 0;
      for (let i = 0; i < px.length; i++) { const v = done[i]; if (v !== last) { last = v; at = colour(v); } px[i] = at; }
      const pcmOut = new Float32Array(sound.length * CHUNK);
      sound.forEach((c, i) => pcmOut.set(c, i * CHUNK));
      sound = [];
      return { px, pcm: pcmOut };
    },
  };
}
