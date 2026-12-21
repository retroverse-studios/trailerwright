// Draws every frame and encodes it in the browser, faster than it plays, into an MP4.
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { drawAt, LENGTH, FPS } from './cut.js';

const VIDEO = [['avc1.64002a', 'avc'], ['avc1.4d402a', 'avc'], ['vp09.00.41.08', 'vp9'], ['av01.0.09M.08', 'av1']], AUDIO = [['mp4a.40.2', 'aac'], ['opus', 'opus']];
async function choose(width, height, rate, bitrate) {
  if (!self.VideoEncoder || !self.AudioEncoder) return null;
  let v, a;
  for (const [codec, name] of VIDEO) if ((await VideoEncoder.isConfigSupported({ codec, width, height, framerate: FPS, bitrate }).catch(() => ({}))).supported) { v = { codec, name }; break; }
  for (const [codec, name] of AUDIO) if ((await AudioEncoder.isConfigSupported({ codec, sampleRate: rate, numberOfChannels: 2, bitrate: 192000 }).catch(() => ({}))).supported) { a = { codec, name }; break; }
  return v && a ? { v, a } : null;
}
export async function save(state, sound, { height = 1080, onProgress = () => {}, cancelled = () => false } = {}) {
  const width = Math.round(height * 16 / 9), rate = sound.sampleRate, bitrate = height > 720 ? 9e6 : 5e6, c = await choose(width, height, rate, bitrate);
  if (!c) throw new Error('This browser cannot save video. Chrome, Edge, or a recent Firefox or Safari can.');
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const x = canvas.getContext('2d', { alpha: false }), target = new ArrayBufferTarget(); let failed = null;
  const muxer = new Muxer({ target, fastStart: 'in-memory', firstTimestampBehavior: 'offset', video: { codec: c.v.name, width, height, frameRate: FPS }, audio: { codec: c.a.name, numberOfChannels: 2, sampleRate: rate } });
  const ve = new VideoEncoder({ output: (k, m) => muxer.addVideoChunk(k, m), error: (e) => { failed = e; } }); ve.configure({ codec: c.v.codec, width, height, framerate: FPS, bitrate });
  const ae = new AudioEncoder({ output: (k, m) => muxer.addAudioChunk(k, m), error: (e) => { failed = e; } }); ae.configure({ codec: c.a.codec, sampleRate: rate, numberOfChannels: 2, bitrate: 192000 });
  const L = sound.getChannelData(0), R = sound.getChannelData(1), part = rate / 10;
  for (let i = 0; i < L.length; i += part) { const n = Math.min(part, L.length - i), d = new Float32Array(n * 2); d.set(L.subarray(i, i + n)); d.set(R.subarray(i, i + n), n); const ad = new AudioData({ format: 'f32-planar', sampleRate: rate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i * 1e6 / rate), data: d }); ae.encode(ad); ad.close(); }
  const frames = Math.round(LENGTH * FPS);
  try {
    for (let f = 0; f < frames; f++) {
      if (failed) throw failed;
      if (cancelled()) return null;
      drawAt(x, width, height, f / FPS, state);
      const vf = new VideoFrame(canvas, { timestamp: Math.round(f * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); ve.encode(vf, { keyFrame: f % 120 === 0 }); vf.close();
      while (ve.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 2));
      if (f % 20 === 0) { onProgress(f / frames); await new Promise((r) => setTimeout(r, 0)); }
    }
    await ve.flush(); await ae.flush(); if (failed) throw failed;
    muxer.finalize();
    return new Blob([target.buffer], { type: 'video/mp4' });
  } finally { if (ve.state !== 'closed') ve.close(); if (ae.state !== 'closed') ae.close(); }
}
