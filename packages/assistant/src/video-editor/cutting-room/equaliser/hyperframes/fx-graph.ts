import { builderOf, needsWorklet, normaliseFxParams, type FxBuilderId, type FxNode, type FxParams } from './fx-registry';
import { fxWorkletsReady } from './fx-worklet-loader';

export type FxHandle = { readonly input: AudioNode; readonly output: AudioNode; readonly dispose: () => void };

export type FxChain = FxHandle & { readonly built: readonly FxNode[]; readonly left: readonly FxNode[] };

type Builder = (context: BaseAudioContext, params: FxParams) => FxHandle;

const SECONDS_PER_MS = 0.001;
const DB_PER_AMPLITUDE_DECADE = 20;
const MOST_DELAY_SECONDS = 5;
const MOST_CHORUS_DELAY_SECONDS = 0.5;
const REVERB_LEAST_SECONDS = 0.6;
const REVERB_SPREAD_SECONDS = 2.6;
const REVERB_DECAY_POWER = 2.5;
const SEED_SCALE = 1000;
const SEED_SIZE_PRIME = 2654435761;
const SEED_DAMPING_PRIME = 40503;
const LCG_MULTIPLIER = 1664525;
const LCG_INCREMENT = 1013904223;
const UINT32_TOP = 0xffffffff;
const LEAST_CUTOFF = 0.001;
const CURVE_SIZE = 8192;
const LEAST_THRESHOLD = 1e-6;
const FOUR_TIMES = 4;
const TWO_TIMES = 2;
const ERF_TANH_SCALE = 1.20211;
const QUINTIC_DIVISOR = 5;
const CUBIC_DIVISOR = 3;

const n = (value: number | string | undefined): number => (typeof value === 'number' ? value : Number(value ?? 0));
const dbToLinear = (db: number): number => 10 ** (db / DB_PER_AMPLITUDE_DECADE);
const clampUnit = (value: number): number => Math.max(0, Math.min(1, value));

export function reverbImpulse(sampleRate: number, size: number, damping: number): Float32Array {
  const seconds = REVERB_LEAST_SECONDS + clampUnit(size) * REVERB_SPREAD_SECONDS;
  const length = Math.max(1, Math.floor(sampleRate * seconds));
  const out = new Float32Array(length);
  let seed = (Math.round(size * SEED_SCALE) * SEED_SIZE_PRIME + Math.round(damping * SEED_SCALE) * SEED_DAMPING_PRIME) >>> 0;
  const random = (): number => {
    seed = (seed * LCG_MULTIPLIER + LCG_INCREMENT) >>> 0;
    return (seed / UINT32_TOP) * 2 - 1;
  };
  const cutoff = Math.max(LEAST_CUTOFF, 1 - clampUnit(damping));
  let smoothed = 0;
  let energy = 0;
  for (let index = 0; index < length; index += 1) {
    smoothed += cutoff * (random() - smoothed);
    const sample = smoothed * (1 - index / length) ** REVERB_DECAY_POWER;
    out[index] = sample;
    energy += sample * sample;
  }
  const norm = Math.sqrt(energy);
  if (norm > 0) for (let index = 0; index < length; index += 1) out[index] /= norm;
  return out;
}

function lfoSource(context: BaseAudioContext, speed: number): AudioBufferSourceNode {
  const length = Math.max(1, Math.round(context.sampleRate));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const cycle = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) cycle[index] = Math.sin((2 * Math.PI * index) / length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.playbackRate.value = speed;
  source.start(context.currentTime);
  return source;
}

function retireLfo(source: AudioBufferSourceNode): void {
  try {
    source.stop();
  } catch {
    return;
  } finally {
    source.disconnect();
  }
}

function disconnectAll(nodes: readonly AudioNode[]): () => void {
  return () => nodes.forEach((node) => node.disconnect());
}

function single(node: AudioNode): FxHandle {
  return { input: node, output: node, dispose: () => node.disconnect() };
}

function biquad(type: BiquadFilterType, usesQ: boolean, usesGain: boolean): Builder {
  return (context, params) => {
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = n(params.frequency);
    if (usesQ) filter.Q.value = n(params.q);
    if (usesGain) filter.gain.value = n(params.gain);
    return single(filter);
  };
}

function worklet(processor: string): Builder {
  return (context, params) => {
    const node = new AudioWorkletNode(context, processor, { processorOptions: { ...params } });
    return {
      input: node,
      output: node,
      dispose: () => {
        node.port.postMessage({ dispose: true });
        node.disconnect();
      },
    };
  };
}

const CURVES: Readonly<Record<string, (x: number) => number>> = {
  tanh: Math.tanh,
  atan: (x) => (2 / Math.PI) * Math.atan((Math.PI / 2) * x),
  cubic: (x) => (Math.abs(x) >= 1 ? Math.sign(x) : x - x ** 3 / CUBIC_DIVISOR),
  exp: (x) => Math.sign(x) * (1 - Math.exp(-Math.abs(x))),
  alg: (x) => x / Math.sqrt(1 + x * x),
  quintic: (x) => (Math.abs(x) >= 1 ? Math.sign(x) : x - x ** QUINTIC_DIVISOR / QUINTIC_DIVISOR),
  sin: (x) => (Math.abs(x) >= 1 ? Math.sign(x) : Math.sin((Math.PI / 2) * x)),
  erf: (x) => Math.tanh(ERF_TANH_SCALE * x),
  hard: (x) => Math.max(-1, Math.min(1, x)),
};

function oversampleOf(value: number): OverSampleType {
  if (value >= FOUR_TIMES) return '4x';
  return value >= TWO_TIMES ? '2x' : 'none';
}

const waveshaper: Builder = (context, params) => {
  const shaper = context.createWaveShaper();
  const before = context.createGain();
  const after = context.createGain();
  before.connect(shaper).connect(after);
  const shape = CURVES[String(params.type)] ?? Math.tanh;
  const threshold = dbToLinear(n(params.threshold));
  const curve = new Float32Array(CURVE_SIZE);
  for (let index = 0; index < CURVE_SIZE; index += 1) {
    const x = (index / (CURVE_SIZE - 1)) * 2 - 1;
    curve[index] = shape(x / Math.max(LEAST_THRESHOLD, threshold)) * threshold;
  }
  shaper.curve = curve;
  shaper.oversample = oversampleOf(n(params.oversample));
  after.gain.value = dbToLinear(n(params.output));
  return { input: before, output: after, dispose: disconnectAll([before, shaper, after]) };
};

const delayFeedback: Builder = (context, params) => {
  const input = context.createGain();
  const output = context.createGain();
  const line = context.createDelay(MOST_DELAY_SECONDS);
  const feedback = context.createGain();
  const wet = context.createGain();
  const dry = context.createGain();
  input.connect(line);
  line.connect(feedback);
  feedback.connect(line);
  line.connect(wet).connect(output);
  input.connect(dry).connect(output);
  line.delayTime.value = Math.min(MOST_DELAY_SECONDS, n(params.time) * SECONDS_PER_MS);
  feedback.gain.value = n(params.feedback);
  wet.gain.value = n(params.mix);
  dry.gain.value = 1 - n(params.mix);
  return { input, output, dispose: disconnectAll([input, output, line, feedback, wet, dry]) };
};

const chorusLfo: Builder = (context, params) => {
  const input = context.createGain();
  const output = context.createGain();
  const line = context.createDelay(MOST_CHORUS_DELAY_SECONDS);
  const lfo = lfoSource(context, n(params.speed));
  const depth = context.createGain();
  const wet = context.createGain();
  const dry = context.createGain();
  lfo.connect(depth).connect(line.delayTime);
  input.connect(line).connect(wet).connect(output);
  input.connect(dry).connect(output);
  line.delayTime.value = n(params.delay) * SECONDS_PER_MS;
  depth.gain.value = n(params.depth) * SECONDS_PER_MS;
  wet.gain.value = n(params.mix);
  dry.gain.value = 1 - n(params.mix);
  const parts = disconnectAll([input, output, line, depth, wet, dry]);
  return {
    input,
    output,
    dispose: () => {
      retireLfo(lfo);
      parts();
    },
  };
};

const convolver: Builder = (context, params) => {
  const input = context.createGain();
  const output = context.createGain();
  const room = context.createConvolver();
  const wet = context.createGain();
  const dry = context.createGain();
  room.normalize = false;
  input.connect(room).connect(wet).connect(output);
  input.connect(dry).connect(output);
  const impulse = reverbImpulse(context.sampleRate, n(params.size), n(params.damping));
  const buffer = context.createBuffer(1, impulse.length, context.sampleRate);
  buffer.getChannelData(0).set(impulse);
  room.buffer = buffer;
  wet.gain.value = n(params.wet);
  dry.gain.value = n(params.dry);
  return { input, output, dispose: disconnectAll([input, output, room, wet, dry]) };
};

const BUILDERS: Readonly<Record<FxBuilderId, Builder>> = {
  'biquad-peaking': biquad('peaking', true, true),
  'biquad-lowshelf': biquad('lowshelf', false, true),
  'biquad-highshelf': biquad('highshelf', false, true),
  'biquad-highpass': biquad('highpass', true, false),
  'biquad-lowpass': biquad('lowpass', true, false),
  'worklet-compressor': worklet('hf-compressor'),
  'worklet-limiter': worklet('hf-limiter'),
  'worklet-gate': worklet('hf-gate'),
  'worklet-bitcrush': worklet('hf-bitcrush'),
  'worklet-pitchshift': worklet('hf-pitchshift'),
  waveshaper,
  'delay-feedback': delayFeedback,
  'chorus-lfo': chorusLfo,
  convolver,
};

export function buildFxNode(context: BaseAudioContext, node: FxNode): FxHandle {
  return BUILDERS[builderOf(node.type)](context, normaliseFxParams(node.type, node.params));
}

export function buildFxChain(context: BaseAudioContext, nodes: readonly FxNode[]): FxChain {
  const input = context.createGain();
  const output = context.createGain();
  const workletsReady = fxWorkletsReady(context);
  const built = nodes.filter((node) => workletsReady || !needsWorklet(node));
  const left = nodes.filter((node) => !built.includes(node));
  const handles = built.map((node) => buildFxNode(context, node));
  let tail: AudioNode = input;
  for (const handle of handles) {
    tail.connect(handle.input);
    tail = handle.output;
  }
  tail.connect(output);
  return {
    input,
    output,
    built,
    left,
    dispose: () => {
      handles.forEach((handle) => handle.dispose());
      input.disconnect();
      output.disconnect();
    },
  };
}
