import { loudness, type AudioSignal } from './hyperframes/audio-measures';

export const TARGET_LUFS = -14;
export const CEILING_DBFS = -1;
const DECIBELS_PER_BEL = 20;
const RELEASE_SECONDS = 0.05;
const MOST_GAIN_DB = 40;

export type Levelled = { readonly beforeLufs: number | null; readonly afterLufs: number | null; readonly gain: number; readonly channels: Float32Array[] };

export function decibelsToGain(decibels: number): number {
  return 10 ** (decibels / DECIBELS_PER_BEL);
}

export function gainToTarget(lufs: number | null, target = TARGET_LUFS): number {
  if (lufs === null) return 1;
  return decibelsToGain(Math.min(MOST_GAIN_DB, target - lufs));
}

export function limited(channels: readonly Float32Array[], gain: number, sampleRate: number, ceilingDbfs = CEILING_DBFS): Float32Array[] {
  const ceiling = decibelsToGain(ceilingDbfs);
  const release = Math.exp(-1 / (RELEASE_SECONDS * sampleRate));
  const out = channels.map((channel) => new Float32Array(channel.length));
  const length = channels[0]?.length ?? 0;
  let reduction = 1;
  for (let index = 0; index < length; index += 1) {
    let peak = 0;
    for (const channel of channels) peak = Math.max(peak, Math.abs(channel[index] * gain));
    const needed = peak > ceiling ? ceiling / peak : 1;
    reduction = needed < reduction ? needed : 1 - (1 - reduction) * release;
    if (reduction > needed) reduction = needed;
    for (let which = 0; which < channels.length; which += 1) out[which][index] = channels[which][index] * gain * reduction;
  }
  return out;
}

export function evenLoudness(signal: AudioSignal, target = TARGET_LUFS): Levelled {
  const beforeLufs = loudness(signal).lufsIntegrated;
  const gain = gainToTarget(beforeLufs, target);
  const channels = limited(signal.channels, gain, signal.sampleRate);
  const afterLufs = loudness({ sampleRate: signal.sampleRate, channels }).lufsIntegrated;
  return { beforeLufs, afterLufs, gain, channels };
}
