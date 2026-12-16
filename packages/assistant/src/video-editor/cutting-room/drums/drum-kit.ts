export const DRUM_SOUNDS = ['kick', 'clap', 'snare', 'hat', 'rim', 'hat-open', 'tom-low', 'tom-high'] as const;
export type DrumSound = (typeof DRUM_SOUNDS)[number];

type Tone = { readonly startHz: number; readonly endHz: number; readonly sweepMs: number; readonly decayMs: number; readonly level: number };
type Noise = { readonly aboveHz: number; readonly belowHz: number; readonly decayMs: number; readonly level: number; readonly bursts: number; readonly burstGapMs: number };
export type DrumRecipe = { readonly sound: DrumSound; readonly name: string; readonly lengthMs: number; readonly seed: number; readonly tone: Tone | null; readonly noise: Noise | null };

const MS_PER_SECOND = 1000;
const TURN = 2 * Math.PI;
const DRUM_PEAK = 0.9;
const NO_LOW_CUT_HZ = 0;
const NO_HIGH_CUT_HZ = Number.POSITIVE_INFINITY;
const SINGLE_BURST = 1;
const NO_GAP_MS = 0;
const FILTER_PASSES = 2;
const SEED_MULTIPLIER = 1_664_525;
const SEED_INCREMENT = 1_013_904_223;
const SEED_RANGE = 2 ** 32;
const HALF_RANGE = SEED_RANGE / 2;

export const DRUM_KIT: readonly DrumRecipe[] = [
  { sound: 'kick', name: 'Kick', lengthMs: 400, seed: 11, tone: { startHz: 150, endHz: 48, sweepMs: 60, decayMs: 140, level: 1 }, noise: null },
  { sound: 'clap', name: 'Clap', lengthMs: 300, seed: 23, tone: null, noise: { aboveHz: 900, belowHz: 3200, decayMs: 90, level: 1, bursts: 3, burstGapMs: 11 } },
  { sound: 'snare', name: 'Snare', lengthMs: 260, seed: 37, tone: { startHz: 200, endHz: 170, sweepMs: 40, decayMs: 60, level: 0.55 }, noise: { aboveHz: 1500, belowHz: 9000, decayMs: 80, level: 0.8, bursts: SINGLE_BURST, burstGapMs: NO_GAP_MS } },
  { sound: 'hat', name: 'Hi-hat', lengthMs: 140, seed: 41, tone: null, noise: { aboveHz: 7000, belowHz: NO_HIGH_CUT_HZ, decayMs: 35, level: 1, bursts: SINGLE_BURST, burstGapMs: NO_GAP_MS } },
  { sound: 'rim', name: 'Rim', lengthMs: 90, seed: 53, tone: { startHz: 1700, endHz: 1700, sweepMs: 1, decayMs: 18, level: 0.8 }, noise: { aboveHz: 3000, belowHz: NO_HIGH_CUT_HZ, decayMs: 8, level: 0.3, bursts: SINGLE_BURST, burstGapMs: NO_GAP_MS } },
];

export const PAD_ONLY_DRUMS: readonly DrumRecipe[] = [
  { sound: 'hat-open', name: 'Open hi-hat', lengthMs: 520, seed: 59, tone: null, noise: { aboveHz: 6500, belowHz: NO_HIGH_CUT_HZ, decayMs: 170, level: 1, bursts: SINGLE_BURST, burstGapMs: NO_GAP_MS } },
  { sound: 'tom-low', name: 'Low tom', lengthMs: 480, seed: 61, tone: { startHz: 150, endHz: 98, sweepMs: 90, decayMs: 190, level: 1 }, noise: { aboveHz: 700, belowHz: 2600, decayMs: 18, level: 0.15, bursts: SINGLE_BURST, burstGapMs: NO_GAP_MS } },
  { sound: 'tom-high', name: 'High tom', lengthMs: 380, seed: 67, tone: { startHz: 260, endHz: 190, sweepMs: 70, decayMs: 140, level: 1 }, noise: { aboveHz: 900, belowHz: 3200, decayMs: 15, level: 0.15, bursts: SINGLE_BURST, burstGapMs: NO_GAP_MS } },
];

const RECIPE_OF: ReadonlyMap<DrumSound, DrumRecipe> = new Map([...DRUM_KIT, ...PAD_ONLY_DRUMS].map((recipe) => [recipe.sound, recipe]));

export function drumRecipe(sound: DrumSound): DrumRecipe {
  return RECIPE_OF.get(sound) ?? DRUM_KIT[0];
}

export function isDrumSound(value: unknown): value is DrumSound {
  return typeof value === 'string' && RECIPE_OF.has(value as DrumSound);
}

function addTone(out: Float32Array, tone: Tone, sampleRate: number): void {
  const sweepSeconds = tone.sweepMs / MS_PER_SECOND;
  const ratio = tone.endHz / tone.startHz;
  let phase = 0;
  for (let index = 0; index < out.length; index += 1) {
    const seconds = index / sampleRate;
    const hz = seconds < sweepSeconds ? tone.startHz * ratio ** (seconds / sweepSeconds) : tone.endHz;
    out[index] += tone.level * Math.exp((-seconds * MS_PER_SECOND) / tone.decayMs) * Math.sin(phase);
    phase += (TURN * hz) / sampleRate;
  }
}

function whiteNoise(length: number, seed: number): Float32Array {
  const noise = new Float32Array(length);
  let state = seed;
  for (let index = 0; index < length; index += 1) {
    state = (state * SEED_MULTIPLIER + SEED_INCREMENT) % SEED_RANGE;
    noise[index] = state / HALF_RANGE - 1;
  }
  return noise;
}

function onePoleShare(hz: number, sampleRate: number): number {
  return 1 - Math.exp((-TURN * hz) / sampleRate);
}

function lowPassed(samples: Float32Array, hz: number, sampleRate: number): void {
  const share = onePoleShare(hz, sampleRate);
  let held = 0;
  for (let index = 0; index < samples.length; index += 1) {
    held += share * (samples[index] - held);
    samples[index] = held;
  }
}

function highPassed(samples: Float32Array, hz: number, sampleRate: number): void {
  const share = onePoleShare(hz, sampleRate);
  let held = 0;
  for (let index = 0; index < samples.length; index += 1) {
    held += share * (samples[index] - held);
    samples[index] -= held;
  }
}

function noiseEnvelope(noise: Noise, ms: number): number {
  const burstsMs = (noise.bursts - 1) * noise.burstGapMs;
  if (ms < burstsMs) return Math.exp(-(ms % noise.burstGapMs) / (noise.burstGapMs / 2));
  return Math.exp(-(ms - burstsMs) / noise.decayMs);
}

function addNoise(out: Float32Array, noise: Noise, seed: number, sampleRate: number): void {
  const band = whiteNoise(out.length, seed);
  for (let pass = 0; pass < FILTER_PASSES; pass += 1) {
    if (noise.aboveHz > NO_LOW_CUT_HZ) highPassed(band, noise.aboveHz, sampleRate);
    if (noise.belowHz < sampleRate / 2) lowPassed(band, noise.belowHz, sampleRate);
  }
  for (let index = 0; index < out.length; index += 1) out[index] += noise.level * noiseEnvelope(noise, (index / sampleRate) * MS_PER_SECOND) * band[index];
}

export function drumSamples(sound: DrumSound, sampleRate: number): Float32Array<ArrayBuffer> {
  const recipe = drumRecipe(sound);
  const out = new Float32Array(Math.max(1, Math.round((recipe.lengthMs / MS_PER_SECOND) * sampleRate)));
  if (recipe.tone) addTone(out, recipe.tone, sampleRate);
  if (recipe.noise) addNoise(out, recipe.noise, recipe.seed, sampleRate);
  let peak = 0;
  for (const value of out) peak = Math.max(peak, Math.abs(value));
  if (peak > 0) for (let index = 0; index < out.length; index += 1) out[index] *= DRUM_PEAK / peak;
  return out;
}
