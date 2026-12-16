import { driveStage } from './drive-curve';
import { noiseBuffer } from './hit-voices';

export type HeldNote = {
  readonly sources: AudioScheduledSourceNode[];
  readonly holds: boolean;
  readonly release: (releaseAt?: number) => void;
  readonly bend: (cents: number, at: number) => void;
};

export type NoteVoice = (context: BaseAudioContext, out: AudioNode, hz: number, at: number) => HeldNote;

const TAP_HOLD_S = 0.2;
const BEND_GLIDE_S = 0.015;

export function oneShot(sources: AudioScheduledSourceNode[]): HeldNote {
  return { sources, holds: false, release: () => undefined, bend: () => undefined };
}

function detunesOf(sources: readonly AudioScheduledSourceNode[]): AudioParam[] {
  const params: AudioParam[] = [];
  for (const source of sources) {
    if (source instanceof OscillatorNode || source instanceof AudioBufferSourceNode) params.push(source.detune);
  }
  return params;
}

function bender(params: readonly AudioParam[]): (cents: number, at: number) => void {
  const bases = params.map((param) => param.value);
  return (cents, at) => {
    for (let index = 0; index < params.length; index += 1) {
      params[index].setTargetAtTime(bases[index] + cents, at, BEND_GLIDE_S);
    }
  };
}

export function heldNote(
  at: number,
  naturalHoldS: number,
  tailS: number,
  held: readonly AudioScheduledSourceNode[],
  fade: (releaseAt: number) => void,
  oneShots: readonly AudioScheduledSourceNode[] = [],
  pitched: readonly AudioParam[] = detunesOf(held),
): HeldNote {
  let released = false;
  return {
    sources: [...held, ...oneShots],
    holds: true,
    bend: bender(pitched),
    release: (releaseAt) => {
      if (released) return;
      released = true;
      const end = releaseAt === undefined || releaseAt < at + TAP_HOLD_S ? at + naturalHoldS : releaseAt;
      fade(end);
      for (const source of held) source.stop(end + tailS);
    },
  };
}

type Part = {
  readonly wave: OscillatorType;
  readonly ratio: number;
  readonly cents: number;
  readonly level: number;
};

type Sweep = {
  readonly type: BiquadFilterType;
  readonly fromRatio: number;
  readonly toRatio: number;
  readonly sweepS: number;
  readonly q: number;
};

type Thump = {
  readonly filter: BiquadFilterType;
  readonly hz: number;
  readonly level: number;
  readonly decayS: number;
};

type VoiceRecipe = {
  readonly parts: readonly Part[];
  readonly attackS: number;
  readonly peak: number;
  readonly sustain: number;
  readonly decayS: number;
  readonly holdS: number;
  readonly releaseS: number;
  readonly sweep?: Sweep;
  readonly thump?: Thump;
  readonly vibrato?: { readonly hz: number; readonly cents: number; readonly delayS: number };
  readonly fm?: { readonly ratio: number; readonly index: number; readonly decayS: number };
  readonly tremolo?: { readonly hz: number; readonly depth: number };
  readonly drive?: number;
};

const SILENT = 0.0001;
const RELEASE_TIME_CONSTANTS = 6;
const LEAST_FILTER_HZ = 60;
const MOST_FILTER_HZ = 16000;
const VIBRATO_RISE_S = 0.1;
const THUMP_ATTACK_S = 0.001;
const THUMP_TIME_CONSTANTS = 7;

function part(wave: OscillatorType, ratio: number, cents: number, level: number): Part {
  return { wave, ratio, cents, level };
}

function filterHz(hz: number, ratio: number): number {
  return Math.min(MOST_FILTER_HZ, Math.max(LEAST_FILTER_HZ, hz * ratio));
}

function ampOf(context: BaseAudioContext, recipe: VoiceRecipe, at: number): GainNode {
  const amp = context.createGain();
  amp.gain.setValueAtTime(SILENT, at);
  amp.gain.linearRampToValueAtTime(recipe.peak, at + recipe.attackS);
  amp.gain.setTargetAtTime(recipe.sustain, at + recipe.attackS, recipe.decayS);
  return amp;
}

function sweptFilter(context: BaseAudioContext, sweep: Sweep, hz: number, at: number): BiquadFilterNode {
  const filter = context.createBiquadFilter();
  filter.type = sweep.type;
  filter.Q.value = sweep.q;
  filter.frequency.setValueAtTime(filterHz(hz, sweep.fromRatio), at);
  filter.frequency.setTargetAtTime(filterHz(hz, sweep.toRatio), at, sweep.sweepS);
  return filter;
}

function lowOscillator(
  context: BaseAudioContext,
  hz: number,
  depth: number,
): { readonly source: OscillatorNode; readonly depth: GainNode } {
  const source = context.createOscillator();
  source.frequency.value = hz;
  const gain = context.createGain();
  gain.gain.value = depth;
  source.connect(gain);
  return { source, depth: gain };
}

function playThump(context: BaseAudioContext, out: AudioNode, thump: Thump, at: number): AudioScheduledSourceNode {
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context);
  const filter = context.createBiquadFilter();
  filter.type = thump.filter;
  filter.frequency.value = thump.hz;
  const gain = context.createGain();
  gain.gain.setValueAtTime(SILENT, at);
  gain.gain.linearRampToValueAtTime(thump.level, at + THUMP_ATTACK_S);
  gain.gain.setTargetAtTime(0, at + THUMP_ATTACK_S, thump.decayS);
  source.connect(filter).connect(gain).connect(out);
  source.start(at, Math.random());
  source.stop(at + THUMP_ATTACK_S + thump.decayS * THUMP_TIME_CONSTANTS);
  return source;
}

function recipeVoice(recipe: VoiceRecipe): NoteVoice {
  return (context, out, hz, at) => {
    const amp = ampOf(context, recipe, at);
    const lows: OscillatorNode[] = [];
    let head: AudioNode = amp;
    let tail: AudioNode = amp;
    if (recipe.tremolo) {
      const shake = context.createGain();
      shake.gain.value = 1 - recipe.tremolo.depth / 2;
      const low = lowOscillator(context, recipe.tremolo.hz, recipe.tremolo.depth / 2);
      low.depth.connect(shake.gain);
      lows.push(low.source);
      amp.connect(shake);
      tail = shake;
    }
    tail.connect(out);
    if (recipe.sweep) {
      const filter = sweptFilter(context, recipe.sweep, hz, at);
      filter.connect(head);
      head = filter;
    }
    if (recipe.drive) {
      const shaper = driveStage(context, recipe.drive);
      shaper.connect(head);
      head = shaper;
    }
    const vibrato = recipe.vibrato ? lowOscillator(context, recipe.vibrato.hz, 0) : null;
    if (vibrato && recipe.vibrato) {
      vibrato.depth.gain.setValueAtTime(0, at);
      vibrato.depth.gain.setTargetAtTime(recipe.vibrato.cents, at + recipe.vibrato.delayS, VIBRATO_RISE_S);
      lows.push(vibrato.source);
    }
    const bend = recipe.fm ? lowOscillator(context, hz * recipe.fm.ratio, 0) : null;
    if (bend && recipe.fm) {
      bend.depth.gain.setValueAtTime(hz * recipe.fm.index, at);
      bend.depth.gain.setTargetAtTime(0, at, recipe.fm.decayS);
      lows.push(bend.source);
    }
    const voices = recipe.parts.map((each) => {
      const oscillator = context.createOscillator();
      oscillator.type = each.wave;
      oscillator.frequency.value = hz * each.ratio;
      oscillator.detune.value = each.cents;
      const level = context.createGain();
      level.gain.value = each.level;
      oscillator.connect(level).connect(head);
      vibrato?.depth.connect(oscillator.detune);
      bend?.depth.connect(oscillator.frequency);
      return oscillator;
    });
    const sources: AudioScheduledSourceNode[] = [...voices, ...lows];
    for (const source of sources) source.start(at);
    const thump = recipe.thump ? [playThump(context, out, recipe.thump, at)] : [];
    const fade = (end: number): void => {
      amp.gain.setTargetAtTime(0, end, recipe.releaseS);
    };
    const pitched = voices.map((voice) => voice.detune);
    return heldNote(at, recipe.holdS, recipe.releaseS * RELEASE_TIME_CONSTANTS, sources, fade, thump, pitched);
  };
}

const RECIPES: Readonly<Record<string, VoiceRecipe>> = {
  'bass:picked': {
    parts: [part('sawtooth', 1, 0, 0.6), part('square', 1, 4, 0.25)],
    attackS: 0.002,
    peak: 0.9,
    sustain: 0.35,
    decayS: 0.2,
    holdS: 0.5,
    releaseS: 0.07,
    sweep: { type: 'lowpass', fromRatio: 40, toRatio: 7, sweepS: 0.06, q: 3 },
    thump: { filter: 'bandpass', hz: 2200, level: 0.25, decayS: 0.004 },
  },
  'bass:synth': {
    parts: [part('sawtooth', 1, -10, 0.5), part('sawtooth', 1, 10, 0.5), part('square', 0.5, 0, 0.5)],
    attackS: 0.003,
    peak: 0.7,
    sustain: 0.55,
    decayS: 0.2,
    holdS: 0.45,
    releaseS: 0.05,
    sweep: { type: 'lowpass', fromRatio: 30, toRatio: 4, sweepS: 0.12, q: 9 },
    drive: 3,
  },
  'bass:upright': {
    parts: [part('sine', 1, 0, 0.9), part('triangle', 1, 0, 0.4), part('sine', 2, 0, 0.25), part('sine', 3, 0, 0.12)],
    attackS: 0.012,
    peak: 0.9,
    sustain: 0.25,
    decayS: 0.35,
    holdS: 0.7,
    releaseS: 0.12,
    sweep: { type: 'lowpass', fromRatio: 14, toRatio: 5, sweepS: 0.05, q: 0.7 },
    thump: { filter: 'lowpass', hz: 900, level: 0.3, decayS: 0.012 },
  },
  'piano:electric': {
    parts: [part('sine', 1, 0, 0.9), part('sine', 2, 0, 0.12)],
    attackS: 0.004,
    peak: 0.42,
    sustain: 0.1,
    decayS: 0.9,
    holdS: 1.6,
    releaseS: 0.25,
    fm: { ratio: 1, index: 1.8, decayS: 0.45 },
    tremolo: { hz: 4.5, depth: 0.3 },
  },
  'piano:organ': {
    parts: [
      part('sine', 0.5, 0, 0.5),
      part('sine', 1, 0, 0.6),
      part('sine', 2, 0, 0.5),
      part('sine', 3, 0, 0.35),
      part('sine', 4, 0, 0.25),
      part('sine', 6, 0, 0.12),
      part('sine', 8, 0, 0.1),
    ],
    attackS: 0.008,
    peak: 0.2,
    sustain: 0.2,
    decayS: 0.1,
    holdS: 0.6,
    releaseS: 0.05,
    vibrato: { hz: 6.2, cents: 9, delayS: 0 },
    thump: { filter: 'bandpass', hz: 2500, level: 0.05, decayS: 0.006 },
  },
  'piano:toy': {
    parts: [part('sine', 2, 0, 0.5), part('sine', 5.51, 0, 0.28), part('sine', 10.81, 0, 0.18), part('sine', 17.87, 0, 0.08)],
    attackS: 0.001,
    peak: 0.5,
    sustain: 0,
    decayS: 0.28,
    holdS: 0.9,
    releaseS: 0.05,
    thump: { filter: 'bandpass', hz: 4000, level: 0.2, decayS: 0.004 },
  },
  'synth:pad': {
    parts: [part('sawtooth', 1, -14, 0.3), part('sawtooth', 1, 14, 0.3), part('sawtooth', 2, 5, 0.12), part('triangle', 0.5, 0, 0.3)],
    attackS: 0.35,
    peak: 0.3,
    sustain: 0.28,
    decayS: 0.5,
    holdS: 1.8,
    releaseS: 0.6,
    sweep: { type: 'lowpass', fromRatio: 3, toRatio: 8, sweepS: 0.6, q: 1 },
    vibrato: { hz: 4.8, cents: 7, delayS: 0.4 },
  },
  'synth:pluck': {
    parts: [part('square', 1, 0, 0.4), part('sawtooth', 1, 7, 0.35)],
    attackS: 0.002,
    peak: 0.5,
    sustain: 0,
    decayS: 0.16,
    holdS: 0.5,
    releaseS: 0.05,
    sweep: { type: 'lowpass', fromRatio: 24, toRatio: 2, sweepS: 0.05, q: 6 },
  },
  'synth:retro': {
    parts: [part('square', 1, 0, 0.3), part('square', 2, 0, 0.1)],
    attackS: 0.001,
    peak: 0.3,
    sustain: 0.2,
    decayS: 0.08,
    holdS: 0.28,
    releaseS: 0.015,
    vibrato: { hz: 7, cents: 18, delayS: 0.12 },
  },
  'strings:pizzicato': {
    parts: [part('sawtooth', 1, 0, 0.5), part('sawtooth', 1, 9, 0.3), part('triangle', 2, 0, 0.1)],
    attackS: 0.003,
    peak: 0.6,
    sustain: 0,
    decayS: 0.13,
    holdS: 0.5,
    releaseS: 0.05,
    sweep: { type: 'lowpass', fromRatio: 10, toRatio: 2.5, sweepS: 0.04, q: 1.2 },
    thump: { filter: 'bandpass', hz: 1800, level: 0.12, decayS: 0.006 },
  },
  'strings:cello': {
    parts: [part('sawtooth', 0.5, 0, 0.5), part('sawtooth', 0.5, 3, 0.15)],
    attackS: 0.09,
    peak: 0.5,
    sustain: 0.42,
    decayS: 0.3,
    holdS: 1.5,
    releaseS: 0.3,
    sweep: { type: 'lowpass', fromRatio: 4, toRatio: 5, sweepS: 0.2, q: 1.5 },
    vibrato: { hz: 5.6, cents: 22, delayS: 0.25 },
  },
};

export const SYNTH_VOICES: ReadonlyMap<string, NoteVoice> = new Map(
  Object.entries(RECIPES).map(([key, recipe]) => [key, recipeVoice(recipe)]),
);
