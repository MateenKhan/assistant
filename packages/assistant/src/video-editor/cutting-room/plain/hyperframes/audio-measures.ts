export type AudioSignal = { readonly sampleRate: number; readonly channels: readonly Float32Array[] };

export type Span = { readonly start: number; readonly end: number };

export type Loudness = { readonly lufsIntegrated: number | null; readonly samplePeakDb: number };

type Biquad = readonly [number, number, number, number, number];

const DB_FLOOR = -120;
const DECIBELS_PER_BEL = 20;
const POWER_DECIBELS = 10;
const ABSOLUTE_GATE_LUFS = -70;
const RELATIVE_GATE_LU = -10;
const LOUDNESS_OFFSET = -0.691;
const BLOCK_SECONDS = 0.4;
const BLOCK_STEP_SECONDS = 0.1;
const SHELF_HZ = 1681.974450955533;
const SHELF_Q = 0.7071752369554196;
const SHELF_GAIN_DB = 3.999843853973347;
const SHELF_BANDWIDTH_POWER = 0.4996667741545416;
const HIGH_PASS_HZ = 38.13547087602444;
const HIGH_PASS_Q = 0.5003270373238773;
const ROUND_TENTHS = 10;
const ROUND_TIME = 1e4;
const MS_PER_SECOND = 1000;
const DEFAULT_SILENCE_DB = -50;
const DEFAULT_SILENCE_MS = 200;
const DEFAULT_HOP_MS = 5;

const toDb = (amplitude: number): number => (amplitude > 0 ? Math.max(DB_FLOOR, DECIBELS_PER_BEL * Math.log10(amplitude)) : DB_FLOOR);
const hopSamples = (sampleRate: number, hopMs: number): number => Math.max(1, Math.round((sampleRate * hopMs) / MS_PER_SECOND));
const roundTime = (seconds: number): number => Math.round(seconds * ROUND_TIME) / ROUND_TIME;
const roundTenths = (value: number): number => Math.round(value * ROUND_TENTHS) / ROUND_TENTHS;

export const signalSeconds = (signal: AudioSignal): number => (signal.channels[0]?.length ?? 0) / signal.sampleRate;

function kWeighting(sampleRate: number): readonly [Biquad, Biquad] {
  let k = Math.tan((Math.PI * SHELF_HZ) / sampleRate);
  const vh = 10 ** (SHELF_GAIN_DB / DECIBELS_PER_BEL);
  const vb = vh ** SHELF_BANDWIDTH_POWER;
  let a0 = 1 + k / SHELF_Q + k * k;
  const shelf: Biquad = [(vh + (vb * k) / SHELF_Q + k * k) / a0, (2 * (k * k - vh)) / a0, (vh - (vb * k) / SHELF_Q + k * k) / a0, (2 * (k * k - 1)) / a0, (1 - k / SHELF_Q + k * k) / a0];
  k = Math.tan((Math.PI * HIGH_PASS_HZ) / sampleRate);
  a0 = 1 + k / HIGH_PASS_Q + k * k;
  const highPass: Biquad = [1, -2, 1, (2 * (k * k - 1)) / a0, (1 - k / HIGH_PASS_Q + k * k) / a0];
  return [shelf, highPass];
}

function filtered(samples: Float32Array | Float64Array, [b0, b1, b2, a1, a2]: Biquad): Float64Array {
  const out = new Float64Array(samples.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let index = 0; index < samples.length; index += 1) {
    const x = samples[index];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    out[index] = y;
  }
  return out;
}

const blockLoudness = (meanSquare: number): number => (meanSquare > 0 ? LOUDNESS_OFFSET + POWER_DECIBELS * Math.log10(meanSquare) : -Infinity);

function squareSums(channel: Float64Array): Float64Array {
  const sums = new Float64Array(channel.length + 1);
  for (let index = 0; index < channel.length; index += 1) sums[index + 1] = sums[index] + channel[index] * channel[index];
  return sums;
}

function blockPowers(sums: readonly Float64Array[], sampleRate: number): number[] {
  const length = (sums[0]?.length ?? 1) - 1;
  if (!length) return [];
  const block = Math.min(length, Math.round(BLOCK_SECONDS * sampleRate));
  const step = Math.round(BLOCK_STEP_SECONDS * sampleRate);
  const powers: number[] = [];
  for (let start = 0; start + block <= length; start += step) powers.push(sums.reduce((power, sum) => power + (sum[start + block] - sum[start]) / block, 0));
  return powers;
}

export function loudness(signal: AudioSignal): Loudness {
  const [shelf, highPass] = kWeighting(signal.sampleRate);
  const sums = signal.channels.map((channel) => squareSums(filtered(filtered(channel, shelf), highPass)));
  const audible = blockPowers(sums, signal.sampleRate).filter((power) => blockLoudness(power) > ABSOLUTE_GATE_LUFS);
  let lufsIntegrated: number | null = null;
  if (audible.length) {
    const relative = blockLoudness(audible.reduce((a, b) => a + b, 0) / audible.length) + RELATIVE_GATE_LU;
    const gated = audible.filter((power) => blockLoudness(power) > relative);
    if (gated.length) lufsIntegrated = roundTenths(blockLoudness(gated.reduce((a, b) => a + b, 0) / gated.length));
  }
  let samplePeak = 0;
  for (const channel of signal.channels) for (let index = 0; index < channel.length; index += 1) samplePeak = Math.max(samplePeak, Math.abs(channel[index]));
  return { lufsIntegrated, samplePeakDb: roundTenths(toDb(samplePeak)) };
}

function energyMix(signal: AudioSignal): Float32Array {
  const [first, ...rest] = signal.channels;
  if (!first) return new Float32Array(0);
  if (!rest.length) return first;
  const mixed = new Float32Array(first.length);
  const scale = 1 / signal.channels.length;
  for (const channel of signal.channels) for (let index = 0; index < mixed.length; index += 1) mixed[index] += channel[index] * channel[index];
  for (let index = 0; index < mixed.length; index += 1) mixed[index] = Math.sqrt(mixed[index] * scale);
  return mixed;
}

function rmsFrames(samples: Float32Array, sampleRate: number, hopMs: number, windowMs: number): number[] {
  const hop = hopSamples(sampleRate, hopMs);
  const half = Math.max(1, Math.round((sampleRate * windowMs) / (2 * MS_PER_SECOND)));
  const frames: number[] = [];
  for (let centre = 0; centre < samples.length; centre += hop) {
    const from = Math.max(0, centre - half);
    const to = Math.min(samples.length, centre + half);
    let sum = 0;
    for (let index = from; index < to; index += 1) sum += samples[index] * samples[index];
    frames.push(to > from ? Math.sqrt(sum / (to - from)) : 0);
  }
  return frames;
}

export function silence(signal: AudioSignal, thresholdDb = DEFAULT_SILENCE_DB, minMs = DEFAULT_SILENCE_MS, hopMs = DEFAULT_HOP_MS): Span[] {
  const db = rmsFrames(energyMix(signal), signal.sampleRate, hopMs, hopMs * 2).map(toDb);
  const hopSeconds = hopSamples(signal.sampleRate, hopMs) / signal.sampleRate;
  const spans: Span[] = [];
  let from: number | null = null;
  for (let index = 0; index <= db.length; index += 1) {
    const quiet = index < db.length && db[index] < thresholdDb;
    if (quiet && from === null) from = index;
    if (!quiet && from !== null) {
      if ((index - from) * hopSeconds * MS_PER_SECOND >= minMs) spans.push({ start: roundTime(from * hopSeconds), end: roundTime(Math.min(index * hopSeconds, signalSeconds(signal))) });
      from = null;
    }
  }
  return spans;
}
