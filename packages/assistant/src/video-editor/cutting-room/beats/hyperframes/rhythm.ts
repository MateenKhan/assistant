import { fft } from './fft';
import { resampleSteps } from './resample';
import type { Steps } from './steps';

export type AudioSignal = { readonly sampleRate: number; readonly channels: readonly Float32Array[] };

export type BeatInput = {
  readonly fps: number;
  readonly broad: Float64Array;
  readonly low: Float64Array;
  readonly chroma: readonly Float32Array[];
  readonly chromaFps: number;
};

export type Rhythm = { readonly beatsMs: readonly number[]; readonly downbeatsMs: readonly number[] };

export const ANALYSIS_RATE_HZ = 22050;
const FRAME_SIZE = 1024;
const CHROMA_SIZE = 4096;
const CHROMA_FPS = 10;
const FRAMES_PER_SECOND = 100;
const LOW_BAND_HZ = 150;
const LOWEST_BAND_HZ = 30;
const HIGHEST_BAND_HZ = 9000;
const BANDS_PER_OCTAVE = 5;
const POWER_SCALE = 1e9;
const SLOWEST_BPM = 40;
const FASTEST_BPM = 240;
const LIKELIEST_BPM = 120;
const TEMPO_PRIOR_OCTAVES = 0.8;
const TIGHTNESS = 100;
const ONSET_LAG_SECONDS = 0.015;
const LOCAL_MEAN_SECONDS = 0.4;
const LOCAL_WINDOW_SECONDS = 8;
const LOCAL_PERIOD_SPREAD = 0.1;
const MEDIAN_REACH = 2;
const SMOOTHING_SHARE_OF_PERIOD = 8;
const SMOOTHING_SPREAD = 32;
const DOUBLE_LAG_WEIGHT = 0.5;
const NEIGHBOUR_LAG_WEIGHT = 0.25;
const PEAK_SHIFT_LIMIT = 0.5;
const END_BEAT_SHARE_OF_RMS = 0.5;
const LAST_BEAT_SHARE_OF_MEDIAN = 0.5;
const TRIPLE_METER_HANDICAP = 0.7;
const METERS = [4, 3];
const FEWEST_BEATS_FOR_BARS = 6;
const FEWEST_BEATS = 4;
const SHORTEST_SECONDS = 6;
const STEADY_BEAT_CONFIDENCE = 0.15;
const LIFT_FOR_FULL_CONFIDENCE = 3;
const PITCH_CLASSES = 12;
const A_PITCH_CLASS = 9;
const TUNING_HZ = 440;
const LOWEST_CHROMA_HZ = 55;
const HIGHEST_CHROMA_HZ = 2000;
const LOW_HIT_REACH = [-1, 0, 1, 2];
const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const HALF = 0.5;
const TWO = 2;

const NO_RHYTHM: Rhythm = { beatsMs: [], downbeatsMs: [] };

function bandEdges(): number[] {
  const binHz = ANALYSIS_RATE_HZ / FRAME_SIZE;
  const edges: number[] = [];
  for (let hz = LOWEST_BAND_HZ; hz < HIGHEST_BAND_HZ; hz *= TWO ** (1 / BANDS_PER_OCTAVE)) edges.push(Math.max(1, Math.round(hz / binHz)));
  return edges;
}

const hann = (size: number): Float64Array => Float64Array.from({ length: size }, (_, i) => HALF - HALF * Math.cos((TWO * Math.PI * i) / size));

function addFramePower(samples: Float32Array, center: number, window: Float64Array, edges: readonly number[], into: Float64Array): void {
  const size = window.length;
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const first = center - size / TWO;
  for (let i = 0; i < size; i++) {
    const at = first + i;
    re[i] = at >= 0 && at < samples.length ? samples[at] * window[i] : 0;
  }
  fft(re, im);
  for (let b = 0; b + 1 < edges.length; b++) {
    const end = Math.max(edges[b] + 1, edges[b + 1]);
    let power = 0;
    for (let k = edges[b]; k < end; k++) power += re[k] * re[k] + im[k] * im[k];
    into[b] += power / (size * size * (end - edges[b]));
  }
}

const lowBandCount = (edges: readonly number[]): number => edges.filter((bin) => (bin * ANALYSIS_RATE_HZ) / FRAME_SIZE < LOW_BAND_HZ).length;

function frameCount(length: number, hop: number): number {
  let count = 0;
  while (Math.round(count * hop) < length) count++;
  return count;
}

function* riseCurves(channels: readonly Float32Array[]): Steps<{ broad: Float64Array; low: Float64Array }> {
  const window = hann(FRAME_SIZE);
  const edges = bandEdges();
  const lowBands = lowBandCount(edges);
  const hop = ANALYSIS_RATE_HZ / FRAMES_PER_SECOND;
  const count = frameCount(channels[0]?.length ?? 0, hop);
  const broad = new Float64Array(count);
  const low = new Float64Array(count);
  let previous = new Float64Array(edges.length - 1);
  let power = new Float64Array(edges.length - 1);
  for (let f = 0; f < count; f++) {
    power.fill(0);
    for (const channel of channels) addFramePower(channel, Math.round(f * hop), window, edges, power);
    for (let b = 0; b < power.length; b++) power[b] = Math.log1p((POWER_SCALE * power[b]) / channels.length);
    if (f > 0)
      for (let b = 0; b < power.length; b++) {
        const rise = Math.max(0, power[b] - previous[b]);
        broad[f] += rise;
        if (b < lowBands) low[f] += rise;
      }
    [previous, power] = [power, previous];
    yield;
  }
  return { broad, low };
}

const PITCH_CLASS = Array.from({ length: CHROMA_SIZE / TWO }, (_, bin) => {
  const hz = (bin * ANALYSIS_RATE_HZ) / CHROMA_SIZE;
  if (hz < LOWEST_CHROMA_HZ || hz > HIGHEST_CHROMA_HZ) return -1;
  return (((Math.round(PITCH_CLASSES * Math.log2(hz / TUNING_HZ)) + A_PITCH_CLASS) % PITCH_CLASSES) + PITCH_CLASSES) % PITCH_CLASSES;
});

function* chromaFrames(channels: readonly Float32Array[]): Steps<Float32Array[]> {
  const window = hann(CHROMA_SIZE);
  const hop = ANALYSIS_RATE_HZ / CHROMA_FPS;
  const re = new Float64Array(CHROMA_SIZE);
  const im = new Float64Array(CHROMA_SIZE);
  const length = channels[0]?.length ?? 0;
  const frames: Float32Array[] = [];
  for (let f = 0; Math.round(f * hop) < length; f++) {
    const chroma = new Float32Array(PITCH_CLASSES);
    const first = Math.round(f * hop) - CHROMA_SIZE / TWO;
    for (const channel of channels) {
      for (let i = 0; i < CHROMA_SIZE; i++) {
        const at = first + i;
        re[i] = at >= 0 && at < channel.length ? channel[at] * window[i] : 0;
        im[i] = 0;
      }
      fft(re, im);
      for (let bin = 0; bin < PITCH_CLASS.length; bin++) if (PITCH_CLASS[bin] >= 0) chroma[PITCH_CLASS[bin]] += Math.hypot(re[bin], im[bin]);
    }
    frames.push(chroma);
    yield;
  }
  return frames;
}

export function* beatInputSteps(signal: AudioSignal): Steps<BeatInput> {
  const channels: Float32Array[] = [];
  for (const channel of signal.channels) channels.push(yield* resampleSteps(channel, signal.sampleRate, ANALYSIS_RATE_HZ));
  const { broad, low } = yield* riseCurves(channels);
  return { fps: FRAMES_PER_SECOND, broad, low, chroma: yield* chromaFrames(channels), chromaFps: CHROMA_FPS };
}

function aboveLocalMean(curve: Float64Array, radius: number): Float64Array {
  const sums = new Float64Array(curve.length + 1);
  for (let i = 0; i < curve.length; i++) sums[i + 1] = sums[i] + curve[i];
  return curve.map((value, i) => {
    const from = Math.max(0, i - radius);
    const to = Math.min(curve.length, i + radius + 1);
    return Math.max(0, value - (sums[to] - sums[from]) / (to - from));
  });
}

function standardized(curve: Float64Array): Float64Array {
  const mean = curve.reduce((a, b) => a + b, 0) / (curve.length || 1);
  const spread = Math.sqrt(curve.reduce((a, v) => a + (v - mean) ** TWO, 0) / (curve.length || 1));
  return spread > 0 ? curve.map((v) => v / spread) : curve.map(() => 0);
}

type OnsetCurves = { readonly fps: number; readonly broad: Float64Array; readonly low: Float64Array };

function onsetCurves({ fps, broad, low }: BeatInput): OnsetCurves {
  const radius = Math.round(LOCAL_MEAN_SECONDS * fps);
  return { fps, broad: standardized(aboveLocalMean(broad, radius)), low: standardized(aboveLocalMean(low, radius)) };
}

function autocorrelation(curve: Float64Array, maxLag: number): Float64Array {
  const mean = curve.reduce((a, b) => a + b, 0) / (curve.length || 1);
  const centred = curve.map((v) => v - mean);
  const ac = new Float64Array(maxLag + 1);
  for (let lag = 0; lag <= maxLag && lag < centred.length; lag++) {
    let sum = 0;
    for (let i = lag; i < centred.length; i++) sum += centred[i] * centred[i - lag];
    ac[lag] = sum;
  }
  const zero = ac[0] || 1;
  return ac.map((v) => v / zero);
}

const tempoPrior = (lag: number, fps: number): number => Math.exp(-HALF * (Math.log2(SECONDS_PER_MINUTE / (lag / fps) / LIKELIEST_BPM) / TEMPO_PRIOR_OCTAVES) ** TWO);

type LagRange = { readonly shortest: number; readonly longest: number };

const fullRange = (fps: number): LagRange => ({
  shortest: Math.max(1, Math.floor((SECONDS_PER_MINUTE / FASTEST_BPM) * fps)),
  longest: Math.ceil((SECONDS_PER_MINUTE / SLOWEST_BPM) * fps),
});

function beatPeriod(curve: Float64Array, fps: number, { shortest, longest }: LagRange = fullRange(fps)): { period: number; clarity: number } {
  const ac = autocorrelation(curve, TWO * longest + 1);
  const at = (lag: number): number => ac[Math.min(ac.length - 1, Math.max(0, lag))];
  const score = (lag: number): number => tempoPrior(lag, fps) * (at(lag) + DOUBLE_LAG_WEIGHT * at(TWO * lag) + NEIGHBOUR_LAG_WEIGHT * (at(TWO * lag - 1) + at(TWO * lag + 1)));
  let best = shortest;
  for (let lag = shortest; lag <= longest; lag++) if (score(lag) > score(best)) best = lag;
  const [a, b, c] = [score(best - 1), score(best), score(best + 1)];
  const curvature = a - TWO * b + c;
  const shift = curvature ? Math.max(-PEAK_SHIFT_LIMIT, Math.min(PEAK_SHIFT_LIMIT, (HALF * (a - c)) / curvature)) : 0;
  return { period: best + shift, clarity: Math.max(0, Math.min(1, at(best))) };
}

function smoothed(curve: Float64Array, period: number): Float64Array {
  const half = Math.max(1, Math.round(period / SMOOTHING_SHARE_OF_PERIOD));
  const kernel = Array.from({ length: TWO * half + 1 }, (_, i) => Math.exp(-HALF * (((i - half) * SMOOTHING_SPREAD) / period) ** TWO));
  return curve.map((_, i) => {
    let sum = 0;
    for (let j = 0; j < kernel.length; j++) sum += kernel[j] * (curve[i + j - half] ?? 0);
    return sum;
  });
}

function* cumulativeScore(local: Float64Array, periodAt: (frame: number) => number): Steps<{ score: Float64Array; back: Int32Array }> {
  const score = new Float64Array(local.length);
  const back = new Int32Array(local.length).fill(-1);
  for (let i = 0; i < local.length; i++) {
    const period = periodAt(i);
    let best = Number.NEGATIVE_INFINITY;
    let from = -1;
    for (let j = Math.max(0, Math.round(i - TWO * period)); j <= i - Math.round(period / TWO); j++) {
      const candidate = score[j] - TIGHTNESS * Math.log((i - j) / period) ** TWO;
      if (candidate > best) [best, from] = [candidate, j];
    }
    score[i] = local[i] + Math.max(0, best);
    back[i] = best > 0 ? from : -1;
    yield;
  }
  return { score, back };
}

function lastBeat(score: Float64Array): number {
  const maxima: number[] = [];
  for (let i = 1; i + 1 < score.length; i++) if (score[i] > score[i - 1] && score[i] >= score[i + 1]) maxima.push(i);
  if (!maxima.length) return score.length - 1;
  const median = maxima.map((i) => score[i]).sort((a, b) => a - b)[maxima.length >> 1];
  for (let k = maxima.length - 1; k >= 0; k--) if (score[maxima[k]] >= LAST_BEAT_SHARE_OF_MEDIAN * median) return maxima[k];
  return maxima[maxima.length - 1];
}

function trimmed(beats: number[], local: Float64Array): number[] {
  const rms = Math.sqrt(beats.reduce((a, b) => a + local[b] ** TWO, 0) / (beats.length || 1));
  let first = 0;
  let end = beats.length;
  while (first < end && local[beats[first]] < END_BEAT_SHARE_OF_RMS * rms) first++;
  while (end > first && local[beats[end - 1]] < END_BEAT_SHARE_OF_RMS * rms) end--;
  return beats.slice(first, end);
}

function interpolate(xs: readonly number[], ys: readonly number[], x: number): number {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++)
    if (x <= xs[i]) {
      const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
      return ys[i - 1] * (1 - t) + ys[i] * t;
    }
  return ys[ys.length - 1];
}

function* localPeriods(curve: Float64Array, fps: number, period: number): Steps<(frame: number) => number> {
  const window = Math.round(LOCAL_WINDOW_SECONDS * fps);
  const hop = Math.round(fps);
  const range = {
    shortest: Math.max(fullRange(fps).shortest, Math.floor(period * (1 - LOCAL_PERIOD_SPREAD))),
    longest: Math.min(fullRange(fps).longest, Math.ceil(period * (1 + LOCAL_PERIOD_SPREAD))),
  };
  const centres: number[] = [];
  const periods: number[] = [];
  for (let start = 0; start === 0 || start + window <= curve.length; start += hop) {
    const end = Math.min(curve.length, start + window);
    periods.push(beatPeriod(curve.subarray(start, end), fps, range).period);
    centres.push((start + end) / TWO);
    yield;
  }
  const median = periods.map((_, i) => {
    const near = periods.slice(Math.max(0, i - MEDIAN_REACH), i + MEDIAN_REACH + 1).sort((a, b) => a - b);
    return near[near.length >> 1];
  });
  return (frame) => interpolate(centres, median, frame);
}

function* beatFrames(curve: Float64Array, fps: number, period: number): Steps<{ frames: number[]; local: Float64Array }> {
  const local = smoothed(curve, period);
  const periodAt = yield* localPeriods(curve, fps, period);
  const { score, back } = yield* cumulativeScore(local, periodAt);
  const beats: number[] = [];
  for (let i = lastBeat(score); i >= 0; i = back[i]) beats.push(i);
  return { frames: trimmed(beats.reverse(), local), local };
}

function onsetLift(frames: readonly number[], local: Float64Array): number {
  const overall = local.reduce((a, b) => a + b, 0) / (local.length || 1);
  const onBeats = frames.reduce((a, f) => a + local[f], 0) / (frames.length || 1);
  return overall > 0 ? onBeats / overall - 1 : 0;
}

const mean = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0) / (values.length || 1);

function zScored(values: readonly number[]): number[] {
  const centre = mean(values);
  const spread = Math.sqrt(mean(values.map((v) => (v - centre) ** TWO))) || 1;
  return values.map((v) => (v - centre) / spread);
}

const CHROMA_REACH_SECONDS = CHROMA_SIZE / TWO / ANALYSIS_RATE_HZ;

function chromaBetween({ chroma, chromaFps }: BeatInput, from: number, to: number): number[] {
  const middle = Math.round(((from + to) / TWO) * chromaFps);
  let first = Math.ceil(from * chromaFps);
  let end = Math.floor((to - CHROMA_REACH_SECONDS) * chromaFps) + 1;
  if (end <= first) [first, end] = [middle, middle + 1];
  const sum = new Array<number>(PITCH_CLASSES).fill(0);
  for (let f = first; f < end; f++) for (let c = 0; c < PITCH_CLASSES; c++) sum[c] += chroma[f]?.[c] ?? 0;
  const length = Math.hypot(...sum) || 1;
  return sum.map((v) => v / length);
}

const cosine = (a: readonly number[], b: readonly number[]): number => a.reduce((sum, v, i) => sum + v * b[i], 0);

function harmonicChange(beats: readonly number[], fps: number, frames: BeatInput, span: number): number[] {
  return beats.map((f, k) => {
    if (k < span || k + span >= beats.length) return 0;
    const before = chromaBetween(frames, beats[k - span] / fps, f / fps);
    return 1 - cosine(before, chromaBetween(frames, f / fps, beats[k + span] / fps));
  });
}

function barStartEvidence(beats: readonly number[], curves: OnsetCurves, frames: BeatInput): number[] {
  const lowHit = (f: number): number => Math.max(...LOW_HIT_REACH.map((d) => curves.low[f + d] ?? 0));
  const cues = [zScored(beats.map(lowHit)), zScored(harmonicChange(beats, curves.fps, frames, 1)), zScored(harmonicChange(beats, curves.fps, frames, TWO))];
  return beats.map((_, k) => cues.reduce((sum, cue) => sum + cue[k], 0));
}

function barPhase(beats: readonly number[], curves: OnsetCurves, frames: BeatInput): { meter: number; phase: number } {
  const evidence = barStartEvidence(beats, curves, frames);
  let best = { meter: METERS[0], phase: 0, contrast: Number.NEGATIVE_INFINITY };
  for (const meter of METERS)
    for (let phase = 0; phase < meter; phase++) {
      const on = evidence.filter((_, k) => (k - phase) % meter === 0);
      const off = evidence.filter((_, k) => (k - phase) % meter !== 0);
      const contrast = (mean(on) - mean(off)) * (meter === METERS[0] ? 1 : TRIPLE_METER_HANDICAP);
      if (contrast > best.contrast) best = { meter, phase, contrast };
    }
  return best;
}

const beatConfidence = (clarity: number, lift: number): number => Math.max(0, Math.min(1, clarity)) * Math.max(0, Math.min(1, lift / LIFT_FOR_FULL_CONFIDENCE));

export function* rhythmSteps(input: BeatInput): Steps<Rhythm> {
  const curves = onsetCurves(input);
  yield;
  const { period, clarity } = beatPeriod(curves.broad, curves.fps);
  yield;
  if (curves.broad.length < SHORTEST_SECONDS * curves.fps) return NO_RHYTHM;
  if (!curves.broad.some((v) => v > 0) || curves.broad.length < TWO * period) return NO_RHYTHM;
  const { frames: beatList, local } = yield* beatFrames(curves.broad, curves.fps, period);
  const confidence = beatConfidence(clarity, onsetLift(beatList, local));
  if (beatList.length < FEWEST_BEATS || confidence < STEADY_BEAT_CONFIDENCE) return NO_RHYTHM;
  const beatsMs = beatList.map((f) => Math.round((f / curves.fps + ONSET_LAG_SECONDS) * MS_PER_SECOND));
  const bar = beatList.length >= FEWEST_BEATS_FOR_BARS ? barPhase(beatList, curves, input) : null;
  return { beatsMs, downbeatsMs: bar ? beatsMs.filter((_, k) => (k - bar.phase) % bar.meter === 0) : [] };
}
