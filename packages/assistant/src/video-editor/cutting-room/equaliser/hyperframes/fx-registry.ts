export type FxParams = Readonly<Record<string, number | string>>;

export type FxNode = { readonly type: FxType; readonly params: FxParams };

type NumberParam = { readonly kind: 'number'; readonly key: string; readonly min: number; readonly max: number; readonly default: number };

type ChoiceParam = { readonly kind: 'choice'; readonly key: string; readonly options: readonly string[]; readonly default: string };

type Param = NumberParam | ChoiceParam;

export type FxBuilderId = 'biquad-peaking' | 'biquad-lowshelf' | 'biquad-highshelf' | 'biquad-highpass' | 'biquad-lowpass' | 'worklet-compressor' | 'worklet-limiter' | 'worklet-gate' | 'worklet-bitcrush' | 'worklet-pitchshift' | 'waveshaper' | 'delay-feedback' | 'chorus-lfo' | 'convolver';

type FxDef = { readonly params: readonly Param[]; readonly builder: FxBuilderId };

const LOWEST_FILTER_HZ = 20;
const HIGHEST_FILTER_HZ = 20_000;
const LOWPASS_FOOT_HZ = 100;
const FILTER_DB = 40;
const LEAST_Q = 0.1;
const MOST_Q = 20;
const BUTTERWORTH_Q = 0.707;

const number = (key: string, min: number, max: number, value: number): NumberParam => ({ kind: 'number', key, min, max, default: value });
const pitch = (value: number, min = LOWEST_FILTER_HZ, max = HIGHEST_FILTER_HZ): NumberParam => number('frequency', min, max, value);
const filterGain = number('gain', -FILTER_DB, FILTER_DB, 0);
const q = (value: number): NumberParam => number('q', LEAST_Q, MOST_Q, value);

export const SATURATION_CURVES = ['tanh', 'atan', 'cubic', 'exp', 'alg', 'quintic', 'sin', 'erf', 'hard'] as const;

export const FX_DEFS = {
  peaking: { params: [pitch(1000), filterGain, q(1)], builder: 'biquad-peaking' },
  lowshelf: { params: [pitch(200), filterGain], builder: 'biquad-lowshelf' },
  highshelf: { params: [pitch(4000), filterGain], builder: 'biquad-highshelf' },
  highpass: { params: [pitch(300), q(BUTTERWORTH_Q)], builder: 'biquad-highpass' },
  lowpass: { params: [pitch(8000, LOWPASS_FOOT_HZ), q(BUTTERWORTH_Q)], builder: 'biquad-lowpass' },
  compressor: {
    params: [number('threshold', -60, 0, -24), number('ratio', 1, 20, 4), number('attack', 0.01, 2000, 20), number('release', 0.01, 9000, 250), number('knee', 1, 8, 2.83), number('makeup', 0, 36, 0), number('mix', 0, 1, 1)],
    builder: 'worklet-compressor',
  },
  limiter: { params: [number('limit', -24, 0, -1), number('attack', 0.1, 80, 5), number('release', 1, 8000, 50), number('level_out', -24, 24, 0)], builder: 'worklet-limiter' },
  gate: { params: [number('threshold', -80, 0, -35), number('range', -80, 0, -24), number('ratio', 1, 20, 10), number('attack', 0.01, 9000, 1), number('release', 0.01, 9000, 100), number('knee', 1, 8, 2.83)], builder: 'worklet-gate' },
  saturate: { params: [{ kind: 'choice', key: 'type', options: SATURATION_CURVES, default: 'tanh' }, number('threshold', -40, 0, -6), number('output', -24, 24, 0), number('oversample', 1, 8, 4)], builder: 'waveshaper' },
  bitcrush: { params: [number('bits', 1, 32, 8), number('samples', 1, 250, 1), number('mix', 0, 1, 1)], builder: 'worklet-bitcrush' },
  pitchshift: { params: [number('semitones', -12, 12, 0), number('mix', 0, 1, 1)], builder: 'worklet-pitchshift' },
  delay: { params: [number('time', 1, 5000, 250), number('feedback', 0.01, 0.95, 0.35), number('mix', 0, 1, 0.4)], builder: 'delay-feedback' },
  chorus: { params: [number('delay', 1, 100, 7), number('depth', 0, 10, 2), number('speed', 0.01, 10, 1), number('mix', 0, 1, 0.5)], builder: 'chorus-lfo' },
  reverb: { params: [number('size', 0.05, 1, 0.7), number('damping', 0, 1, 0.5), number('wet', 0, 1, 0.35), number('dry', 0, 1, 0.7)], builder: 'convolver' },
} as const satisfies Readonly<Record<string, FxDef>>;

export type FxType = keyof typeof FX_DEFS;

export function isFxType(type: unknown): type is FxType {
  return typeof type === 'string' && Object.prototype.hasOwnProperty.call(FX_DEFS, type);
}

function spelledNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw);
  return Number.NaN;
}

export function normaliseFxParams(type: FxType, values: Readonly<Record<string, unknown>> | undefined): FxParams {
  const out: Record<string, number | string> = {};
  for (const param of FX_DEFS[type].params as readonly Param[]) {
    const raw = values?.[param.key];
    if (param.kind === 'choice') {
      out[param.key] = typeof raw === 'string' && param.options.includes(raw) ? raw : param.default;
      continue;
    }
    const value = spelledNumber(raw);
    out[param.key] = Number.isFinite(value) ? Math.min(param.max, Math.max(param.min, value)) : param.default;
  }
  return out;
}

export function fxNode(type: FxType, params?: Readonly<Record<string, unknown>>): FxNode {
  return { type, params: normaliseFxParams(type, params) };
}

export function builderOf(type: FxType): FxBuilderId {
  return FX_DEFS[type].builder;
}

export function needsWorklet(node: FxNode): boolean {
  return builderOf(node.type).startsWith('worklet-');
}
