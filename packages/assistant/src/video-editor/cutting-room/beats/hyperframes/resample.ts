import type { Steps } from './steps';

const ZERO_CROSSINGS = 8;
const STEPS_PER_CROSSING = 256;
const CUTOFF_SHARE_OF_NYQUIST = 0.95;
const SAMPLES_PER_STEP = 4096;
const HALF = 0.5;

const KERNEL = Float64Array.from({ length: ZERO_CROSSINGS * STEPS_PER_CROSSING + 2 }, (_, i) => {
  const x = i / STEPS_PER_CROSSING;
  if (x >= ZERO_CROSSINGS) return 0;
  const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
  return sinc * (HALF + HALF * Math.cos((Math.PI * x) / ZERO_CROSSINGS));
});

function kernelAt(x: number): number {
  const at = Math.abs(x) * STEPS_PER_CROSSING;
  const i = Math.floor(at);
  if (i + 1 >= KERNEL.length) return 0;
  const frac = at - i;
  return KERNEL[i] * (1 - frac) + KERNEL[i + 1] * frac;
}

export function* resampleSteps(samples: Float32Array, from: number, to: number): Steps<Float32Array> {
  if (from === to) return samples;
  const ratio = to / from;
  const scale = Math.min(1, ratio) * CUTOFF_SHARE_OF_NYQUIST;
  const reach = ZERO_CROSSINGS / scale;
  const out = new Float32Array(Math.floor(samples.length * ratio));
  for (let n = 0; n < out.length; n++) {
    if (n % SAMPLES_PER_STEP === 0) yield;
    const t = n / ratio;
    const last = Math.min(samples.length - 1, Math.floor(t + reach));
    let sum = 0;
    for (let k = Math.max(0, Math.ceil(t - reach)); k <= last; k++) sum += samples[k] * kernelAt((t - k) * scale);
    out[n] = sum * scale;
  }
  return out;
}
