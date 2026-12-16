import { driveStage } from './drive-curve';
import { noiseBuffer } from './hit-voices';
import { type HeldNote, heldNote, type NoteVoice, oneShot, SYNTH_VOICES } from './synth-voice';

const SILENT = 0.0001;
const PIANO_PARTIALS = 7;
const PIANO_STRETCH = 0.0004;
const PIANO_DECAY_S = 1.4;
const PIANO_LENGTH_S = 3;
const PIANO_TAIL_S = 0.3;
const PIANO_DAMP_S = 0.1;
const BASS_HOLD_S = 0.55;
const BASS_RELEASE_S = 0.08;
const BASS_TAIL_S = 0.55;
const SYNTH_HOLD_S = 0.7;
const SYNTH_RELEASE_S = 0.18;
const SYNTH_TAIL_S = 0.9;
const STRINGS_HOLD_S = 1.3;
const STRINGS_RELEASE_S = 0.35;
const STRINGS_TAIL_S = 1.9;
const PLUCK_DAMP_S = 0.08;
const GUITAR_SECONDS = 2.2;
const RELEASE_TIME_CONSTANTS = 6;
const BASS_SETTLE_HZ = 480;
const CENTS_PER_SEMITONE = 100;

function envelope(context: BaseAudioContext, at: number, attackS: number, peak: number, sustain: number, decayS: number): GainNode {
  const gain = context.createGain();
  gain.gain.setValueAtTime(SILENT, at);
  gain.gain.linearRampToValueAtTime(peak, at + attackS);
  gain.gain.setTargetAtTime(sustain, at + attackS, decayS);
  return gain;
}

function fadeOf(gains: readonly GainNode[], releaseS: number): (end: number) => void {
  return (end) => {
    for (const gain of gains) gain.gain.setTargetAtTime(0, end, releaseS);
  };
}

function oscillatorAt(context: BaseAudioContext, wave: OscillatorType, hz: number, cents: number): OscillatorNode {
  const oscillator = context.createOscillator();
  oscillator.type = wave;
  oscillator.frequency.value = hz;
  oscillator.detune.value = cents;
  return oscillator;
}

function started(sources: OscillatorNode[], at: number): OscillatorNode[] {
  for (const source of sources) source.start(at);
  return sources;
}

const bass: NoteVoice = (context, out, hz, at) => {
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 5;
  filter.frequency.setValueAtTime(1400, at);
  filter.frequency.setTargetAtTime(BASS_SETTLE_HZ, at + 0.005, 0.09);
  const amp = envelope(context, at, 0.006, 0.9, 0.55, 0.25);
  filter.connect(amp).connect(out);
  const saw = oscillatorAt(context, 'sawtooth', hz, 0);
  const sub = oscillatorAt(context, 'sine', hz / 2, 0);
  const subLevel = context.createGain();
  subLevel.gain.value = 0.7;
  saw.connect(filter);
  sub.connect(subLevel).connect(amp);
  return heldNote(at, BASS_HOLD_S, BASS_TAIL_S, started([saw, sub], at), fadeOf([amp], BASS_RELEASE_S));
};

const piano: NoteVoice = (context, out, hz, at) => {
  const body = context.createBiquadFilter();
  body.type = 'lowpass';
  body.frequency.value = Math.min(9000, hz * 10);
  body.connect(out);
  const sources: OscillatorNode[] = [];
  const gains: GainNode[] = [];
  for (let partial = 1; partial <= PIANO_PARTIALS; partial += 1) {
    const partialHz = hz * partial * Math.sqrt(1 + PIANO_STRETCH * partial * partial);
    const level = 0.32 / partial ** 1.1;
    const gain = envelope(context, at, 0.003, level, 0, PIANO_DECAY_S / partial ** 0.7);
    const oscillator = oscillatorAt(context, 'sine', partialHz, partial === 1 ? 0 : 1.5);
    oscillator.connect(gain).connect(body);
    sources.push(oscillator);
    gains.push(gain);
  }
  const hammer = context.createBufferSource();
  hammer.buffer = noiseBuffer(context);
  const hammerFilter = context.createBiquadFilter();
  hammerFilter.type = 'bandpass';
  hammerFilter.frequency.value = Math.min(6000, hz * 4);
  const hammerGain = envelope(context, at, 0.001, 0.12, 0, 0.012);
  hammerGain.gain.setTargetAtTime(0, at + 0.1, 0.01);
  hammer.connect(hammerFilter).connect(hammerGain).connect(body);
  hammer.start(at, Math.random());
  hammer.stop(at + 0.12);
  const fade = fadeOf(gains, PIANO_DAMP_S);
  return heldNote(at, PIANO_LENGTH_S - PIANO_TAIL_S, PIANO_TAIL_S, started(sources, at), fade, [hammer]);
};

type PluckRecipe = {
  readonly damping: number;
  readonly brightness: number;
  readonly bodyHz: number;
  readonly bodyDb: number;
  readonly lowpassHz: number;
  readonly level: number;
  readonly drive?: number;
  readonly holdS?: number;
  readonly releaseS?: number;
};

const guitarByKey = new Map<string, AudioBuffer>();

function pluckBuffer(context: BaseAudioContext, hz: number, damping: number, brightness: number): AudioBuffer {
  const key = `${context.sampleRate}:${hz.toFixed(2)}:${damping}:${brightness}`;
  const kept = guitarByKey.get(key);
  if (kept) return kept;
  const length = Math.round(context.sampleRate * GUITAR_SECONDS);
  const period = Math.max(2, Math.round(context.sampleRate / hz));
  const data = new Float32Array(length);
  let held = 0;
  for (let index = 0; index < period; index += 1) {
    held += brightness * (Math.random() * 2 - 1 - held);
    data[index] = held;
  }
  for (let index = period; index < length; index += 1) data[index] = damping * 0.5 * (data[index - period] + data[index - period + 1]);
  let peak = 0;
  for (const value of data) peak = Math.max(peak, Math.abs(value));
  if (peak > 0) for (let index = 0; index < length; index += 1) data[index] /= peak;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  buffer.copyToChannel(data, 0);
  guitarByKey.set(key, buffer);
  return buffer;
}

function pluckVoice(recipe: PluckRecipe): NoteVoice {
  return (context, out, hz, at) => {
    const source = context.createBufferSource();
    source.buffer = pluckBuffer(context, hz, recipe.damping, recipe.brightness);
    const tone = context.createBiquadFilter();
    tone.type = 'peaking';
    tone.frequency.value = recipe.bodyHz;
    tone.gain.value = recipe.bodyDb;
    const air = context.createBiquadFilter();
    air.type = 'lowpass';
    air.frequency.value = recipe.lowpassHz;
    const gain = context.createGain();
    gain.gain.value = recipe.level;
    gain.gain.setValueAtTime(recipe.level, at);
    source.start(at);
    const head: AudioNode = recipe.drive ? source.connect(driveStage(context, recipe.drive)) : source;
    head.connect(tone).connect(air).connect(gain).connect(out);
    const releaseS = recipe.releaseS ?? PLUCK_DAMP_S;
    const fade = (end: number): void => {
      if (end < at + GUITAR_SECONDS) gain.gain.setTargetAtTime(0, end, releaseS);
    };
    return heldNote(at, recipe.holdS ?? GUITAR_SECONDS, releaseS * RELEASE_TIME_CONSTANTS, [source], fade);
  };
}

const guitar = pluckVoice({ damping: 0.996, brightness: 0.5, bodyHz: 220, bodyDb: 4, lowpassHz: 4200, level: 0.55 });
const cleanGuitar = pluckVoice({
  damping: 0.9985,
  brightness: 0.32,
  bodyHz: 800,
  bodyDb: 3,
  lowpassHz: 3400,
  level: 0.5,
  drive: 1.6,
  holdS: 1.6,
  releaseS: 0.3,
});
const distortedGuitar = pluckVoice({
  damping: 0.9992,
  brightness: 0.6,
  bodyHz: 1200,
  bodyDb: 6,
  lowpassHz: 3000,
  level: 0.16,
  drive: 28,
  holdS: 1.2,
  releaseS: 0.25,
});
const nylonGuitar = pluckVoice({ damping: 0.992, brightness: 0.18, bodyHz: 180, bodyDb: 5, lowpassHz: 2400, level: 0.7 });

const synth: NoteVoice = (context, out, hz, at) => {
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 3;
  filter.frequency.setValueAtTime(5200, at);
  filter.frequency.setTargetAtTime(1100, at + 0.01, 0.18);
  const amp = envelope(context, at, 0.008, 0.32, 0.2, 0.3);
  filter.connect(amp).connect(out);
  const voices = [
    oscillatorAt(context, 'sawtooth', hz, -8),
    oscillatorAt(context, 'sawtooth', hz, 8),
    oscillatorAt(context, 'square', hz / 2, 0),
  ];
  for (const voice of voices) voice.connect(filter);
  return heldNote(at, SYNTH_HOLD_S, SYNTH_TAIL_S, started(voices, at), fadeOf([amp], SYNTH_RELEASE_S));
};

const strings: NoteVoice = (context, out, hz, at) => {
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = Math.min(4200, hz * 6);
  filter.Q.value = 0.8;
  const amp = envelope(context, at, 0.14, 0.2, 0.17, 0.4);
  filter.connect(amp).connect(out);
  const vibrato = oscillatorAt(context, 'sine', 5.4, 0);
  const depth = context.createGain();
  depth.gain.value = 0.06 * CENTS_PER_SEMITONE;
  vibrato.connect(depth);
  const voices = [-11, 0, 11].map((cents) => oscillatorAt(context, 'sawtooth', hz, cents));
  for (const voice of voices) {
    depth.connect(voice.detune);
    voice.connect(filter);
  }
  const fade = fadeOf([amp], STRINGS_RELEASE_S);
  const pitched = voices.map((voice) => voice.detune);
  return heldNote(at, STRINGS_HOLD_S, STRINGS_TAIL_S, started([...voices, vibrato], at), fade, [], pitched);
};

const NOTE_VOICES: ReadonlyMap<string, NoteVoice> = new Map([
  ...SYNTH_VOICES,
  ['bass:finger', bass],
  ['piano:grand', piano],
  ['guitar:acoustic', guitar],
  ['guitar:clean', cleanGuitar],
  ['guitar:distorted', distortedGuitar],
  ['guitar:nylon', nylonGuitar],
  ['synth:lead', synth],
  ['strings:ensemble', strings],
]);

export function playNote(context: BaseAudioContext, out: AudioNode, voice: string, hz: number, at: number): HeldNote {
  return NOTE_VOICES.get(voice)?.(context, out, hz, at) ?? oneShot([]);
}
