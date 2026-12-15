// Karplus–Strong plucked string, shared by the background tune and the click sounds: a burst of
// noise in a short decaying loop sounds like a dombyra string. Synthesized, nothing is downloaded.

const cache = new WeakMap<BaseAudioContext, Map<number, AudioBuffer>>();

/** Samples in the string's loop; with the averaging filter it sounds at sampleRate / (period + 0.5). */
export const period = (sr: number, f: number) => Math.max(2, Math.round(sr / f - 0.5));

/** The noise is smoothed first, so the pluck is a soft fingertip rather than a pick. */
export function pluckBuffer(c: BaseAudioContext, f: number) {
  let byF = cache.get(c);
  if (!byF) cache.set(c, (byF = new Map()));
  let b = byF.get(f);
  if (b) return b;
  const sr = c.sampleRate;
  const n = Math.round(sr * (f < 200 ? 3 : 2.4));
  const p = period(sr, f);
  b = c.createBuffer(1, n, sr);
  const y = b.getChannelData(0);
  let seed = Math.round(f * 1000);
  for (let i = 0; i < p; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    y[i] = (seed / 0x7fffffff) * 2 - 1;
  }
  for (let k = 0; k < 2; k++) for (let i = 1; i < p; i++) y[i] = 0.5 * (y[i] + y[i - 1]);
  const keep = f < 200 ? 0.998 : 0.997;
  for (let i = p; i < n; i++) y[i] = keep * 0.5 * (y[i - p] + y[Math.max(0, i - p - 1)]);
  for (let i = n - 2000; i < n; i++) y[i] *= (n - i) / 2000; // no click at the end
  byF.set(f, b);
  return b;
}

/** Starts one plucked note at time t into out; playback rate tunes the whole-sample loop exactly. */
export function pluckAt(c: BaseAudioContext, out: AudioNode, f: number, t: number, vol: number) {
  const g = c.createGain();
  g.gain.value = vol;
  g.connect(out);
  const s = c.createBufferSource();
  s.buffer = pluckBuffer(c, f);
  s.playbackRate.value = (f * (period(c.sampleRate, f) + 0.5)) / c.sampleRate;
  s.connect(g);
  s.start(t);
  return s;
}
