import { driveStage } from './drive-curve';
import { ATTACK_S, drumStandIn, type HitRecipe, hitKit, type KitTreatment, type Metal, type Noise, type Tone } from './hit-recipes';
import { composerHost } from './host-port';

const SILENT = 0.0001;
const RING_TIME_CONSTANTS = 7;
const NOISE_SECONDS = 2;
const METAL_RATIOS = [2, 3, 4.16, 5.43, 6.79, 8.21] as const;
const METAL_PART_LEVEL = 0.18;
const DRUM_LEVEL = 0.9;
const NO_NOISE: readonly Noise[] = [];

const noiseByContext = new WeakMap<BaseAudioContext, AudioBuffer>();

export function noiseBuffer(context: BaseAudioContext): AudioBuffer {
  const kept = noiseByContext.get(context);
  if (kept) return kept;
  const buffer = context.createBuffer(1, Math.round(context.sampleRate * NOISE_SECONDS), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1;
  noiseByContext.set(context, buffer);
  return buffer;
}

type Pitch = { readonly rate: number; readonly ring: number };

const TRUE_PITCH: Pitch = { rate: 1, ring: 1 };

function decayingGain(context: BaseAudioContext, at: number, level: number, attackS: number, fallAt: number, decayS: number): GainNode {
  const gain = context.createGain();
  gain.gain.setValueAtTime(SILENT, at);
  gain.gain.linearRampToValueAtTime(level, at + attackS);
  gain.gain.setTargetAtTime(0, fallAt, decayS);
  return gain;
}

function playTone(context: BaseAudioContext, out: AudioNode, part: Tone, at: number, pitch: Pitch): AudioScheduledSourceNode {
  const start = at + (part.delayS ?? 0);
  const attackS = part.attackS ?? ATTACK_S;
  const fallAt = start + attackS + (part.holdS ?? 0);
  const decayS = part.decayS * pitch.ring;
  const oscillator = context.createOscillator();
  oscillator.type = part.wave;
  oscillator.frequency.setValueAtTime(part.startHz * pitch.rate, start);
  if (part.endHz !== part.startHz) oscillator.frequency.exponentialRampToValueAtTime(part.endHz * pitch.rate, start + part.sweepS);
  oscillator.connect(decayingGain(context, start, part.level, attackS, fallAt, decayS)).connect(out);
  oscillator.start(start);
  oscillator.stop(fallAt + decayS * RING_TIME_CONSTANTS);
  return oscillator;
}

function playNoise(context: BaseAudioContext, out: AudioNode, part: Noise, at: number, pitch: Pitch): AudioScheduledSourceNode {
  const first = at + (part.delayS ?? 0);
  const holdS = part.holdS ?? 0;
  const decayS = part.decayS * pitch.ring;
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context);
  const filter = context.createBiquadFilter();
  filter.type = part.filter;
  filter.frequency.value = part.hz * pitch.rate;
  if (part.toHz !== undefined) {
    filter.frequency.setValueAtTime(part.hz * pitch.rate, first);
    filter.frequency.exponentialRampToValueAtTime(part.toHz * pitch.rate, first + (part.sweepS ?? part.attackS));
  }
  filter.Q.value = part.q;
  const gain = context.createGain();
  gain.gain.setValueAtTime(SILENT, first);
  for (let burst = 0; burst < part.bursts; burst += 1) {
    const start = first + burst * part.gapS;
    gain.gain.setValueAtTime(SILENT, start);
    gain.gain.linearRampToValueAtTime(part.level, start + part.attackS);
    const last = burst === part.bursts - 1;
    gain.gain.setTargetAtTime(0, start + part.attackS + (last ? holdS : 0), last ? decayS : part.gapS / 3);
  }
  source.connect(filter).connect(gain).connect(out);
  const lengthS = (part.bursts - 1) * part.gapS + part.attackS + holdS + decayS * RING_TIME_CONSTANTS;
  source.loop = true;
  source.start(first, Math.random() * NOISE_SECONDS);
  source.stop(first + lengthS);
  return source;
}

function playMetal(context: BaseAudioContext, out: AudioNode, part: Metal, at: number, pitch: Pitch): AudioScheduledSourceNode[] {
  const { rate } = pitch;
  const decayS = part.decayS * pitch.ring;
  const filter = context.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = part.highpassHz * rate;
  const gain = decayingGain(context, at, part.level, ATTACK_S, at + ATTACK_S, decayS);
  filter.connect(gain).connect(out);
  const stopAt = at + ATTACK_S + decayS * RING_TIME_CONSTANTS;
  return METAL_RATIOS.map((ratio) => {
    const oscillator = context.createOscillator();
    oscillator.type = 'square';
    oscillator.frequency.value = part.baseHz * ratio * rate;
    const level = context.createGain();
    level.gain.value = METAL_PART_LEVEL;
    oscillator.connect(level).connect(filter);
    oscillator.start(at);
    oscillator.stop(stopAt);
    return oscillator;
  });
}

function oldDrumBuffer(context: BaseAudioContext, sound: string): AudioBuffer | null {
  try {
    return composerHost().drumBuffer?.(context, sound) ?? null;
  } catch {
    return null;
  }
}

function playOldDrum(context: BaseAudioContext, out: AudioNode, buffer: AudioBuffer, at: number, rate: number): AudioScheduledSourceNode {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const gain = context.createGain();
  gain.gain.value = DRUM_LEVEL;
  source.connect(gain).connect(out);
  source.start(at);
  return source;
}

function treated(context: BaseAudioContext, out: AudioNode, treatment: KitTreatment): AudioNode {
  const highpass = context.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = treatment.highpassHz;
  const lowpass = context.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = treatment.lowpassHz;
  const level = context.createGain();
  level.gain.value = treatment.level;
  const trim = context.createGain();
  trim.gain.value = treatment.trim ?? 1;
  trim
    .connect(highpass)
    .connect(driveStage(context, treatment.drive, treatment.steps))
    .connect(lowpass)
    .connect(level)
    .connect(out);
  return trim;
}

export function playRecipe(
  context: BaseAudioContext,
  out: AudioNode,
  recipe: HitRecipe,
  at: number,
  pitch: Pitch = TRUE_PITCH,
): AudioScheduledSourceNode[] {
  const sources: AudioScheduledSourceNode[] = [];
  const layers: HitRecipe[] = [recipe];
  if (recipe.drum) {
    const buffer = oldDrumBuffer(context, recipe.drum);
    const standIn = buffer ? undefined : drumStandIn(recipe.drum);
    if (buffer) sources.push(playOldDrum(context, out, buffer, at, pitch.rate));
    if (standIn) layers.push(standIn);
  }
  for (const layer of layers) {
    for (const part of layer.tones ?? []) sources.push(playTone(context, out, part, at, pitch));
    for (const part of NO_NOISE.concat(layer.noise ?? NO_NOISE)) sources.push(playNoise(context, out, part, at, pitch));
    if (layer.metal) sources.push(...playMetal(context, out, layer.metal, at, pitch));
  }
  return sources;
}

export function playHit(context: BaseAudioContext, out: AudioNode, kitKey: string, pad: number, at: number): AudioScheduledSourceNode[] {
  const kit = hitKit(kitKey);
  const recipe = kit?.recipes[pad];
  if (!kit || !recipe) return [];
  if (!kit.treatment) return playRecipe(context, out, recipe, at);
  return playRecipe(context, treated(context, out, kit.treatment), recipe, at, kit.treatment);
}
