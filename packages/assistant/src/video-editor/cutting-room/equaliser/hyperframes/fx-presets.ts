import { fxNode, type FxNode, type FxType } from './fx-registry';

export type PresetFamily = 'voice' | 'repair' | 'character' | 'space';

export type FxPreset = { readonly id: string; readonly family: PresetFamily; readonly name: string; readonly hint: string; readonly nodes: readonly FxNode[] };

type Step = readonly [FxType, Readonly<Record<string, number | string>>];

const BUTTERWORTH_Q = 0.707;

const preset = (id: string, family: PresetFamily, name: string, hint: string, steps: readonly Step[]): FxPreset => ({ id, family, name, hint, nodes: steps.map(([type, params]) => fxNode(type, params)) });

const pass = (type: 'highpass' | 'lowpass', frequency: number): Step => [type, { frequency, q: BUTTERWORTH_Q }];

const steep = (type: 'highpass' | 'lowpass', frequency: number): readonly Step[] => [pass(type, frequency), pass(type, frequency)];

export const FX_PRESETS: readonly FxPreset[] = [
  preset('voice-clean', 'voice', 'Clean voice', 'cuts rumble and mud, evens the level, adds clarity', [
    pass('highpass', 80),
    ['peaking', { frequency: 250, gain: -3, q: 1.2 }],
    ['compressor', { threshold: -20, ratio: 3, attack: 12, release: 180, makeup: 3 }],
    ['peaking', { frequency: 3000, gain: 2.5, q: 1 }],
    ['limiter', { limit: -1, attack: 5, release: 50 }],
  ]),
  preset('voice-broadcast', 'voice', 'Broadcast', 'denser and forward, like a radio presenter', [
    pass('highpass', 90),
    ['peaking', { frequency: 400, gain: -3, q: 1.4 }],
    ['compressor', { threshold: -24, ratio: 4, attack: 8, release: 150, makeup: 5 }],
    ['peaking', { frequency: 2500, gain: 3, q: 0.9 }],
    ['highshelf', { frequency: 8000, gain: 2 }],
    ['saturate', { type: 'tanh', threshold: -12, output: 0 }],
    ['limiter', { limit: -1, attack: 5, release: 60 }],
  ]),
  preset('voice-warm', 'voice', 'Close and warm', 'intimate, for a voice close to the mic', [
    pass('highpass', 70),
    ['lowshelf', { frequency: 180, gain: 2 }],
    ['compressor', { threshold: -18, ratio: 2.5, attack: 20, release: 250, makeup: 2 }],
    ['peaking', { frequency: 3000, gain: 1.5, q: 0.8 }],
    ['limiter', { limit: -1.5 }],
  ]),
  preset('rumble-cut', 'repair', 'Cut rumble', 'removes traffic, handling and air conditioning from under a voice', [pass('highpass', 100)]),
  preset('room-gate', 'repair', 'Quiet gaps', 'silences the gaps between phrases; it does not remove noise under speech', [['gate', { threshold: -45, range: -18, ratio: 10, attack: 2, release: 180 }]]),
  preset('boom-tame', 'repair', 'Tame boom', 'takes the chestiness out of a voice too close to the mic', [['peaking', { frequency: 200, gain: -4, q: 1.4 }]]),
  preset('harsh-tame', 'repair', 'Soften harsh', 'rounds off a brittle upper middle', [['peaking', { frequency: 3200, gain: -3, q: 1.6 }]]),
  preset('telephone', 'character', 'Telephone', 'the narrow band of a phone call', [
    ...steep('highpass', 300),
    ...steep('lowpass', 3400),
    ['peaking', { frequency: 1200, gain: 6, q: 1.2 }],
    ['peaking', { frequency: 550, gain: -4, q: 1 }],
    ['saturate', { type: 'tanh', threshold: -9, output: -2 }],
  ]),
  preset('radio-am', 'character', 'AM radio', 'narrow, gritty and a little crushed', [
    pass('highpass', 220),
    pass('lowpass', 2200),
    ['peaking', { frequency: 1200, gain: -5, q: 0.9 }],
    ['lowshelf', { frequency: 500, gain: 4 }],
    ['saturate', { type: 'tanh', threshold: -8, output: -1 }],
    ['bitcrush', { bits: 8, samples: 1, mix: 0.45 }],
  ]),
  preset('megaphone', 'character', 'Megaphone', 'shouted through a horn, with its slap', [
    pass('highpass', 700),
    pass('lowpass', 4000),
    ['peaking', { frequency: 1900, gain: 14, q: 3 }],
    ['peaking', { frequency: 3200, gain: 6, q: 3 }],
    ['saturate', { type: 'hard', threshold: -5, output: -3 }],
    ['delay', { time: 65, feedback: 0.2, mix: 0.28 }],
  ]),
  preset('lofi-tape', 'character', 'Tape', 'worn, warm and slightly unsteady, like an old cassette', [
    pass('lowpass', 6500),
    ['lowshelf', { frequency: 120, gain: 2 }],
    ['saturate', { type: 'tanh', threshold: -14, output: 0 }],
    ['bitcrush', { bits: 12, samples: 2, mix: 0.35 }],
    ['chorus', { delay: 6, depth: 0.6, speed: 0.4, mix: 0.15 }],
  ]),
  preset('pa-system', 'character', 'Tannoy', 'announced across a station concourse', [
    pass('highpass', 250),
    pass('lowpass', 5000),
    ['peaking', { frequency: 2400, gain: 9, q: 2 }],
    ['saturate', { type: 'tanh', threshold: -10, output: -1 }],
    ['reverb', { size: 0.54, damping: 0.48, wet: 0.25, dry: 0.8 }],
  ]),
  preset('intercom', 'character', 'Intercom', 'buzzed through a door panel, squelch and all', [
    ['gate', { threshold: -40, range: -30, ratio: 10, attack: 1, release: 120 }],
    pass('highpass', 500),
    pass('lowpass', 3000),
    ['peaking', { frequency: 2000, gain: 6, q: 2 }],
    ['bitcrush', { bits: 11, samples: 1, mix: 0.3 }],
  ]),
  preset('worble', 'character', 'Wobble', 'seasick and wobbling, no straight sound left', [['chorus', { delay: 14.6, depth: 2.57, speed: 10, mix: 1 }]]),
  preset('chipmunk', 'character', 'Chipmunk', 'small, fast and squeaky', [
    ['pitchshift', { semitones: 7, mix: 1 }],
    ['highshelf', { frequency: 4000, gain: 3 }],
  ]),
  preset('giant', 'character', 'Giant', 'huge, slow and deep', [
    ['pitchshift', { semitones: -5, mix: 1 }],
    ['lowshelf', { frequency: 150, gain: 4 }],
    ['compressor', { threshold: -18, ratio: 3, attack: 10, release: 120, knee: 6, makeup: 2, mix: 1 }],
  ]),
  preset('monster', 'character', 'Monster', 'deep, rough and too close', [
    ['pitchshift', { semitones: -8, mix: 1 }],
    ['saturate', { type: 'tanh', threshold: -12, output: -1 }],
    ['reverb', { size: 0.3, damping: 0.5, wet: 0.22, dry: 0.85 }],
  ]),
  preset('room-tight', 'space', 'Tight room', 'a small hard room: presence without wash', [['reverb', { size: 0.25, damping: 0.6, wet: 0.18, dry: 0.9 }]]),
  preset('room-natural', 'space', 'Natural room', 'sounds recorded somewhere rather than nowhere', [['reverb', { size: 0.5, damping: 0.5, wet: 0.25, dry: 0.85 }]]),
  preset('hall', 'space', 'Hall', 'long and open, for something far back', [['reverb', { size: 0.9, damping: 0.3, wet: 0.4, dry: 0.75 }]]),
  preset('slap-echo', 'space', 'Slap echo', 'one quick repeat, not a wash', [['delay', { time: 110, feedback: 0.12, mix: 0.22 }]]),
  preset('dub-throw', 'space', 'Dub echo', 'repeats that trail off well behind the beat', [['delay', { time: 375, feedback: 0.55, mix: 0.3 }]]),
];
