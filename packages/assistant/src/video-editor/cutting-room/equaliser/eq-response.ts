import { HIGHEST_HZ, LOWEST_HZ, MOST_DB, SHELF_SLOPE, type Equaliser } from './equaliser';
import { filtersOf, type Filter } from './sound-nodes';

export const REFERENCE_SAMPLE_RATE = 48_000;
const DB_PER_AMPLITUDE_DECADE = 20;
const DB_PER_GAIN_FORTIETH = 40;
const LOG_SPAN = Math.log(HIGHEST_HZ / LOWEST_HZ);

type Coefficients = { readonly b0: number; readonly b1: number; readonly b2: number; readonly a0: number; readonly a1: number; readonly a2: number };

type Shape = { readonly gain: number; readonly cosine: number; readonly alpha: number; readonly root: number };

const COEFFICIENTS: Readonly<Record<Filter['type'], (shape: Shape) => Coefficients>> = {
  peaking: ({ gain, cosine, alpha }) => ({ b0: 1 + alpha * gain, b1: -2 * cosine, b2: 1 - alpha * gain, a0: 1 + alpha / gain, a1: -2 * cosine, a2: 1 - alpha / gain }),
  lowshelf: ({ gain, cosine, alpha, root }) => ({
    b0: gain * (gain + 1 - (gain - 1) * cosine + 2 * root * alpha),
    b1: 2 * gain * (gain - 1 - (gain + 1) * cosine),
    b2: gain * (gain + 1 - (gain - 1) * cosine - 2 * root * alpha),
    a0: gain + 1 + (gain - 1) * cosine + 2 * root * alpha,
    a1: -2 * (gain - 1 + (gain + 1) * cosine),
    a2: gain + 1 + (gain - 1) * cosine - 2 * root * alpha,
  }),
  highshelf: ({ gain, cosine, alpha, root }) => ({
    b0: gain * (gain + 1 + (gain - 1) * cosine + 2 * root * alpha),
    b1: -2 * gain * (gain - 1 + (gain + 1) * cosine),
    b2: gain * (gain + 1 + (gain - 1) * cosine - 2 * root * alpha),
    a0: gain + 1 - (gain - 1) * cosine + 2 * root * alpha,
    a1: 2 * (gain - 1 - (gain + 1) * cosine),
    a2: gain + 1 - (gain - 1) * cosine - 2 * root * alpha,
  }),
  lowpass: ({ cosine, alpha }) => ({ b0: (1 - cosine) / 2, b1: 1 - cosine, b2: (1 - cosine) / 2, a0: 1 + alpha, a1: -2 * cosine, a2: 1 - alpha }),
  highpass: ({ cosine, alpha }) => ({ b0: (1 + cosine) / 2, b1: -(1 + cosine), b2: (1 + cosine) / 2, a0: 1 + alpha, a1: -2 * cosine, a2: 1 - alpha }),
};

const ALPHA: Readonly<Record<Filter['type'], (sine: number, gain: number, q: number) => number>> = {
  peaking: (sine, _gain, q) => sine / (2 * q),
  lowshelf: (sine, gain) => (sine / 2) * Math.sqrt((gain + 1 / gain) * (1 / SHELF_SLOPE - 1) + 2),
  highshelf: (sine, gain) => (sine / 2) * Math.sqrt((gain + 1 / gain) * (1 / SHELF_SLOPE - 1) + 2),
  lowpass: (sine, _gain, q) => sine / (2 * 10 ** (q / DB_PER_AMPLITUDE_DECADE)),
  highpass: (sine, _gain, q) => sine / (2 * 10 ** (q / DB_PER_AMPLITUDE_DECADE)),
};

const GAIN_SHAPED: ReadonlySet<Filter['type']> = new Set(['peaking', 'lowshelf', 'highshelf']);

function shapeOf(filter: Filter, sampleRate: number): Shape {
  const gain = 10 ** (filter.db / DB_PER_GAIN_FORTIETH);
  const omega = (2 * Math.PI * filter.hz) / sampleRate;
  return { gain, cosine: Math.cos(omega), alpha: ALPHA[filter.type](Math.sin(omega), gain, filter.q), root: Math.sqrt(gain) };
}

export function filterDb(filter: Filter, hz: number, sampleRate: number = REFERENCE_SAMPLE_RATE): number {
  if (filter.db === 0 && GAIN_SHAPED.has(filter.type)) return 0;
  const { b0, b1, b2, a0, a1, a2 } = COEFFICIENTS[filter.type](shapeOf(filter, sampleRate));
  const omega = (2 * Math.PI * hz) / sampleRate;
  const cos1 = Math.cos(omega);
  const sin1 = Math.sin(omega);
  const cos2 = Math.cos(2 * omega);
  const sin2 = Math.sin(2 * omega);
  const topRe = b0 + b1 * cos1 + b2 * cos2;
  const topIm = -(b1 * sin1 + b2 * sin2);
  const bottomRe = a0 + a1 * cos1 + a2 * cos2;
  const bottomIm = -(a1 * sin1 + a2 * sin2);
  return (DB_PER_AMPLITUDE_DECADE / 2) * Math.log10((topRe * topRe + topIm * topIm) / (bottomRe * bottomRe + bottomIm * bottomIm));
}

export function responseDb(equaliser: Equaliser, hz: number, sampleRate: number = REFERENCE_SAMPLE_RATE): number {
  return filtersOf(equaliser).reduce((sum, filter) => sum + filterDb(filter, hz, sampleRate), 0);
}

export function pitchShare(hz: number): number {
  return Math.log(Math.min(HIGHEST_HZ, Math.max(LOWEST_HZ, hz)) / LOWEST_HZ) / LOG_SPAN;
}

export function sharePitch(share: number): number {
  return LOWEST_HZ * Math.exp(Math.min(1, Math.max(0, share)) * LOG_SPAN);
}

export function dbShare(db: number): number {
  return (db + MOST_DB) / (2 * MOST_DB);
}

export function shareDb(share: number): number {
  return Math.min(1, Math.max(0, share)) * 2 * MOST_DB - MOST_DB;
}

export function pitchesAcross(count: number): number[] {
  return Array.from({ length: count }, (_, index) => sharePitch(index / (count - 1)));
}
