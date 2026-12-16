export type Tone = {
  readonly wave: OscillatorType;
  readonly startHz: number;
  readonly endHz: number;
  readonly sweepS: number;
  readonly decayS: number;
  readonly level: number;
  readonly attackS?: number;
  readonly holdS?: number;
  readonly delayS?: number;
};

export type Noise = {
  readonly filter: BiquadFilterType;
  readonly hz: number;
  readonly q: number;
  readonly attackS: number;
  readonly decayS: number;
  readonly level: number;
  readonly bursts: number;
  readonly gapS: number;
  readonly holdS?: number;
  readonly delayS?: number;
  readonly toHz?: number;
  readonly sweepS?: number;
};

export type Metal = {
  readonly baseHz: number;
  readonly highpassHz: number;
  readonly decayS: number;
  readonly level: number;
};

export type HitRecipe = {
  readonly drum?: string;
  readonly tones?: readonly Tone[];
  readonly noise?: Noise | readonly Noise[];
  readonly metal?: Metal;
};

export const ATTACK_S = 0.002;

function tone(
  wave: OscillatorType,
  startHz: number,
  endHz: number,
  sweepS: number,
  decayS: number,
  level: number,
  shape: Pick<Tone, 'attackS' | 'holdS' | 'delayS'> = {},
): Tone {
  return { wave, startHz, endHz, sweepS, decayS, level, ...shape };
}

function noise(filter: BiquadFilterType, hz: number, q: number, decayS: number, level: number, extra: Partial<Noise> = {}): Noise {
  return {
    filter,
    hz,
    q,
    attackS: ATTACK_S,
    decayS,
    level,
    bursts: 1,
    gapS: 0,
    ...extra,
  };
}

const DRUM_HITS: readonly HitRecipe[] = [
  { drum: 'kick' },
  { drum: 'snare' },
  { drum: 'clap' },
  { drum: 'hat' },
  { drum: 'hat-open' },
  { drum: 'rim' },
  { drum: 'tom-low' },
  { drum: 'tom-high' },
  {
    tones: [tone('sine', 120, 42, 0.08, 0.16, 1)],
    noise: noise('lowpass', 3000, 0.7, 0.005, 0.3),
  },
  {
    tones: [tone('triangle', 240, 200, 0.02, 0.05, 0.5)],
    noise: noise('highpass', 2500, 0.7, 0.045, 0.8),
  },
  {
    tones: [tone('sine', 110, 72, 0.12, 0.12, 1)],
    noise: noise('bandpass', 600, 1, 0.01, 0.15),
  },
  {
    tones: [tone('square', 545, 545, 0.001, 0.07, 0.35), tone('square', 815, 815, 0.001, 0.07, 0.35)],
  },
  {
    metal: { baseHz: 40, highpassHz: 5200, decayS: 0.45, level: 0.9 },
    noise: noise('highpass', 6000, 0.7, 0.4, 0.35),
  },
  {
    metal: { baseHz: 52, highpassHz: 7200, decayS: 0.28, level: 0.6 },
    tones: [tone('sine', 3200, 3200, 0.001, 0.2, 0.06)],
  },
  {
    tones: [tone('sine', 205, 180, 0.02, 0.07, 1)],
    noise: noise('bandpass', 1400, 1.4, 0.008, 0.2),
  },
  {
    tones: [tone('sine', 310, 285, 0.02, 0.055, 1)],
    noise: noise('bandpass', 1800, 1.4, 0.008, 0.2),
  },
];

const PERCUSSION_HITS: readonly HitRecipe[] = [
  { drum: 'clap' },
  { noise: noise('bandpass', 1200, 1, 0.07, 1, { bursts: 4, gapS: 0.012 }) },
  {
    noise: noise('bandpass', 2500, 3, 0.015, 1),
    tones: [tone('sine', 1800, 1800, 0.001, 0.008, 0.3)],
  },
  { noise: noise('highpass', 5000, 0.7, 0.03, 0.8, { attackS: 0.015 }) },
  { noise: noise('highpass', 4500, 0.7, 0.07, 0.8, { attackS: 0.06 }) },
  {
    metal: { baseHz: 260, highpassHz: 7000, decayS: 0.1, level: 0.5 },
    noise: noise('highpass', 8000, 0.7, 0.06, 0.5, { bursts: 2, gapS: 0.03 }),
  },
  { noise: noise('highpass', 6000, 0.7, 0.02, 0.9) },
  { noise: noise('bandpass', 7000, 2, 0.04, 1, { attackS: 0.01 }) },
  {
    tones: [tone('sine', 1000, 900, 0.01, 0.025, 1), tone('triangle', 2100, 2000, 0.01, 0.012, 0.3)],
  },
  { tones: [tone('sine', 2500, 2500, 0.001, 0.03, 1)] },
  {
    tones: [tone('sine', 4000, 4000, 0.001, 0.45, 0.35), tone('sine', 11040, 11040, 0.001, 0.25, 0.12)],
  },
  {
    tones: [tone('sine', 330, 300, 0.02, 0.06, 1)],
    noise: noise('bandpass', 2000, 1.2, 0.006, 0.2),
  },
  {
    tones: [tone('sine', 450, 410, 0.02, 0.05, 1)],
    noise: noise('bandpass', 2400, 1.2, 0.006, 0.2),
  },
  {
    tones: [tone('sine', 90, 50, 0.06, 0.1, 1)],
    noise: noise('lowpass', 400, 0.7, 0.05, 0.6),
  },
  {
    tones: [tone('sine', 160, 130, 0.05, 0.12, 1)],
    noise: noise('bandpass', 800, 1, 0.015, 0.3),
  },
  {
    tones: [
      tone('sine', 1800, 1800, 0.001, 0.6, 0.2),
      tone('sine', 2300, 2300, 0.001, 0.55, 0.2),
      tone('sine', 2900, 2900, 0.001, 0.5, 0.2),
      tone('sine', 3500, 3500, 0.001, 0.45, 0.2),
    ],
  },
];

const ELECTRONIC_HITS: readonly HitRecipe[] = [
  { tones: [tone('sine', 150, 45, 0.06, 0.18, 1)], noise: noise('lowpass', 2000, 0.7, 0.004, 0.25) },
  { tones: [tone('triangle', 190, 160, 0.02, 0.07, 0.6)], noise: noise('highpass', 1800, 0.7, 0.11, 0.8) },
  { noise: noise('bandpass', 1100, 1.2, 0.09, 1, { bursts: 3, gapS: 0.011 }) },
  { metal: { baseHz: 54, highpassHz: 8000, decayS: 0.03, level: 0.7 } },
  { metal: { baseHz: 54, highpassHz: 7500, decayS: 0.22, level: 0.7 } },
  { tones: [tone('square', 820, 820, 0.001, 0.012, 0.5), tone('triangle', 1650, 1650, 0.001, 0.008, 0.3)] },
  { tones: [tone('sine', 130, 85, 0.1, 0.16, 1)] },
  { tones: [tone('sine', 220, 150, 0.08, 0.13, 1)] },
  { tones: [tone('sine', 110, 36, 0.1, 0.32, 1), tone('triangle', 220, 72, 0.1, 0.2, 0.2)] },
  { tones: [tone('triangle', 260, 220, 0.02, 0.04, 0.5)], noise: noise('highpass', 3200, 0.7, 0.05, 0.8) },
  { tones: [tone('sine', 95, 60, 0.12, 0.2, 1), tone('triangle', 190, 120, 0.12, 0.12, 0.2)] },
  { tones: [tone('square', 540, 540, 0.001, 0.12, 0.3), tone('square', 800, 800, 0.001, 0.12, 0.3)] },
  { metal: { baseHz: 46, highpassHz: 6000, decayS: 0.7, level: 0.8 }, noise: noise('highpass', 7000, 0.7, 0.6, 0.3) },
  { metal: { baseHz: 61, highpassHz: 8500, decayS: 0.35, level: 0.5 }, tones: [tone('sine', 4100, 4100, 0.001, 0.25, 0.05)] },
  { tones: [tone('sine', 190, 170, 0.02, 0.09, 1), tone('triangle', 380, 340, 0.02, 0.05, 0.2)] },
  { tones: [tone('sine', 290, 265, 0.02, 0.07, 1), tone('triangle', 580, 530, 0.02, 0.04, 0.2)] },
];

const TRAP_HITS: readonly HitRecipe[] = [
  { tones: [tone('sine', 160, 48, 0.05, 0.55, 1), tone('triangle', 320, 96, 0.05, 0.3, 0.25)] },
  { tones: [tone('triangle', 210, 180, 0.02, 0.05, 0.5)], noise: noise('highpass', 2400, 0.7, 0.14, 0.9) },
  { noise: noise('bandpass', 1500, 0.9, 0.16, 1, { bursts: 4, gapS: 0.009 }) },
  { metal: { baseHz: 70, highpassHz: 10000, decayS: 0.015, level: 0.4 }, noise: noise('highpass', 9500, 0.7, 0.012, 0.8) },
  { metal: { baseHz: 70, highpassHz: 9000, decayS: 0.14, level: 0.6 }, noise: noise('highpass', 9500, 0.7, 0.12, 0.3) },
  { tones: [tone('sine', 1750, 1750, 0.001, 0.01, 0.8)], noise: noise('bandpass', 3500, 3, 0.008, 0.6) },
  { tones: [tone('sine', 105, 62, 0.25, 0.3, 1), tone('triangle', 210, 124, 0.25, 0.2, 0.2)] },
  { tones: [tone('sine', 170, 105, 0.2, 0.24, 1), tone('triangle', 340, 210, 0.2, 0.16, 0.2)] },
  { tones: [tone('sine', 95, 34, 0.09, 0.9, 1), tone('triangle', 190, 68, 0.09, 0.5, 0.25)] },
  { tones: [tone('triangle', 330, 330, 0.001, 0.03, 0.5)], noise: noise('highpass', 4200, 0.7, 0.035, 0.9) },
  { tones: [tone('sine', 80, 44, 0.3, 0.4, 1), tone('triangle', 160, 88, 0.3, 0.25, 0.2)] },
  { tones: [tone('square', 587, 587, 0.001, 0.05, 0.3), tone('square', 880, 880, 0.001, 0.05, 0.3)] },
  { metal: { baseHz: 50, highpassHz: 7000, decayS: 0.8, level: 0.5 }, noise: noise('highpass', 5000, 0.7, 0.9, 0.5) },
  { noise: noise('highpass', 9500, 0.7, 0.012, 0.8, { bursts: 4, gapS: 0.06 }) },
  { tones: [tone('sine', 240, 140, 0.08, 0.1, 1), tone('triangle', 480, 280, 0.08, 0.06, 0.2)] },
  { tones: [tone('sine', 900, 300, 0.05, 0.06, 0.8)] },
];

type NoiseShape = Pick<Noise, 'filter' | 'hz' | 'q'>;
type NoiseStyle = Pick<Noise, 'attackS' | 'decayS' | 'bursts' | 'gapS'>;
type Jingle = { readonly baseHz: number; readonly highpassHz: number; readonly headHz: number };

const SHAKER_BODIES: readonly NoiseShape[] = [
  { filter: 'highpass', hz: 3500, q: 0.7 },
  { filter: 'highpass', hz: 6500, q: 0.7 },
  { filter: 'bandpass', hz: 5000, q: 2 },
  { filter: 'bandpass', hz: 8000, q: 3 },
];

const SHAKER_STYLES: readonly NoiseStyle[] = [
  { attackS: 0.008, decayS: 0.025, bursts: 1, gapS: 0 },
  { attackS: 0.05, decayS: 0.09, bursts: 1, gapS: 0 },
  { attackS: 0.012, decayS: 0.03, bursts: 2, gapS: 0.075 },
  { attackS: 0.01, decayS: 0.03, bursts: 4, gapS: 0.05 },
];

const SHAKER_HITS: readonly HitRecipe[] = SHAKER_BODIES.flatMap((body) =>
  SHAKER_STYLES.map((style) => ({ noise: { ...body, ...style, level: 1 } })),
);

const TAMBOURINE_BODIES: readonly Jingle[] = [
  { baseHz: 320, highpassHz: 8000, headHz: 0 },
  { baseHz: 410, highpassHz: 9500, headHz: 0 },
  { baseHz: 240, highpassHz: 6000, headHz: 0 },
  { baseHz: 320, highpassHz: 7500, headHz: 190 },
];

const TAMBOURINE_STYLES: readonly NoiseStyle[] = [
  { attackS: ATTACK_S, decayS: 0.07, bursts: 1, gapS: 0 },
  { attackS: 0.04, decayS: 0.12, bursts: 1, gapS: 0 },
  { attackS: 0.004, decayS: 0.06, bursts: 2, gapS: 0.08 },
  { attackS: 0.004, decayS: 0.05, bursts: 5, gapS: 0.045 },
];

function jingleHit(body: Jingle, style: NoiseStyle): HitRecipe {
  const ringS = style.decayS + (style.bursts - 1) * style.gapS;
  return {
    metal: { baseHz: body.baseHz, highpassHz: body.highpassHz, decayS: ringS, level: 0.5 },
    noise: { filter: 'highpass', hz: body.highpassHz, q: 0.7, level: 0.6, ...style },
    ...(body.headHz > 0 ? { tones: [tone('sine', body.headHz, body.headHz * 0.8, 0.03, 0.07, 0.8)] } : {}),
  };
}

const TAMBOURINE_HITS: readonly HitRecipe[] = TAMBOURINE_BODIES.flatMap((body) => TAMBOURINE_STYLES.map((style) => jingleHit(body, style)));

export type KitTreatment = {
  readonly rate: number;
  readonly ring: number;
  readonly trim?: number;
  readonly highpassHz: number;
  readonly lowpassHz: number;
  readonly drive: number;
  readonly steps: number;
  readonly level: number;
};

export type HitKit = {
  readonly recipes: readonly HitRecipe[];
  readonly treatment?: KitTreatment;
};

const PULSE_STARTS_S = [0, 0.25, 0.5, 0.75] as const;
const RISER_S = 1.2;
const WHOOSH_S = 0.6;

const BOOM_HITS: readonly HitRecipe[] = [
  {
    tones: [tone('sine', 110, 28, 1.4, 0.5, 1, { holdS: 0.6 }), tone('triangle', 220, 56, 1.4, 0.35, 0.15, { holdS: 0.5 })],
  },
  {
    tones: [tone('sine', 150, 46, 0.05, 0.16, 1, { holdS: 0.04 }), tone('triangle', 300, 92, 0.05, 0.1, 0.2)],
    noise: noise('lowpass', 2500, 0.7, 0.004, 0.2),
  },
  {
    tones: [tone('sine', 150, 46, 0.05, 0.9, 1, { holdS: 0.2 }), tone('triangle', 300, 92, 0.05, 0.45, 0.2)],
    noise: noise('lowpass', 2500, 0.7, 0.004, 0.2),
  },
  {
    tones: [tone('sine', 70, 38, 0.25, 0.9, 1, { holdS: 0.15 }), tone('triangle', 140, 76, 0.25, 0.4, 0.2)],
    noise: noise('lowpass', 700, 0.7, 0.12, 1),
  },
  {
    tones: [
      tone('sawtooth', 55, 55, 0.001, 0.3, 0.5, { attackS: 0.05, holdS: 0.9 }),
      tone('sawtooth', 55.7, 55.7, 0.001, 0.3, 0.5, { attackS: 0.05, holdS: 0.9 }),
      tone('sawtooth', 82.4, 82.4, 0.001, 0.3, 0.3, { attackS: 0.05, holdS: 0.9 }),
      tone('sine', 27.5, 27.5, 0.001, 0.4, 0.8, { attackS: 0.05, holdS: 0.9 }),
    ],
  },
  {
    tones: [
      tone('sine', 36, 36, 0.001, 0.6, 0.5, { attackS: 0.3, holdS: 1.2 }),
      tone('sine', 41, 41, 0.001, 0.6, 0.5, { attackS: 0.3, holdS: 1.2 }),
      tone('triangle', 72, 72, 0.001, 0.5, 0.08, { attackS: 0.3, holdS: 1.2 }),
    ],
    noise: noise('lowpass', 90, 1, 0.6, 6, { attackS: 0.25, holdS: 1.2 }),
  },
  {
    tones: [tone('sine', 55, 32, 1.2, 0.8, 0.7, { delayS: 0.05 })],
    noise: [
      noise('highpass', 1500, 0.7, 0.04, 0.5),
      noise('lowpass', 160, 0.7, 0.9, 6, { attackS: 0.08, delayS: 0.03, bursts: 3, gapS: 0.35 }),
    ],
  },
  {
    tones: [
      tone('sine', 70, 45, 0.06, 0.07, 1),
      tone('triangle', 140, 90, 0.06, 0.05, 0.15),
      tone('sine', 62, 40, 0.06, 0.09, 0.8, { delayS: 0.26 }),
      tone('triangle', 124, 80, 0.06, 0.06, 0.12, { delayS: 0.26 }),
    ],
  },
  {
    tones: [
      tone('sawtooth', 55, 220, RISER_S, 0.02, 0.25, { attackS: RISER_S }),
      tone('sine', 120, 36, 0.08, 0.7, 1, { holdS: 0.1, delayS: RISER_S }),
      tone('triangle', 240, 72, 0.08, 0.3, 0.2, { delayS: RISER_S }),
    ],
    noise: [
      noise('bandpass', 300, 2, 0.02, 0.6, { attackS: RISER_S, toHz: 4000 }),
      noise('lowpass', 800, 0.7, 0.1, 0.9, { delayS: RISER_S }),
    ],
  },
  {
    tones: [tone('sine', 48, 48, 0.001, 0.03, 1, { attackS: 1.3 }), tone('triangle', 96, 96, 0.001, 0.03, 0.2, { attackS: 1.3 })],
    noise: noise('lowpass', 500, 0.7, 0.03, 1.5, { attackS: 1.3 }),
  },
  {
    tones: [tone('sine', 140, 55, 0.12, 0.22, 1), tone('sine', 70, 36, 0.3, 0.5, 0.8, { holdS: 0.05 })],
    noise: noise('bandpass', 500, 1, 0.012, 0.4),
  },
  {
    tones: [tone('sine', 60, 34, 0.2, 0.8, 1, { holdS: 0.1 }), tone('triangle', 120, 68, 0.2, 0.3, 0.2)],
    noise: noise('bandpass', 1800, 1, 0.05, 0.7),
    metal: { baseHz: 95, highpassHz: 900, decayS: 0.35, level: 0.5 },
  },
  {
    tones: [
      tone('sine', 110, 38, 0.08, 0.6, 1, { holdS: 0.1, delayS: WHOOSH_S }),
      tone('triangle', 220, 76, 0.08, 0.3, 0.2, { delayS: WHOOSH_S }),
    ],
    noise: noise('bandpass', 400, 1.5, 0.04, 0.8, { attackS: WHOOSH_S, toHz: 2500 }),
  },
  {
    tones: [
      tone('sine', 41, 41, 0.001, 0.6, 0.8, { attackS: 0.4, holdS: 2.2 }),
      tone('sine', 41.6, 41.6, 0.001, 0.6, 0.8, { attackS: 0.4, holdS: 2.2 }),
      tone('triangle', 82, 82, 0.001, 0.6, 0.15, { attackS: 0.4, holdS: 2.2 }),
      tone('sawtooth', 61.5, 61.5, 0.001, 0.6, 0.06, { attackS: 0.4, holdS: 2.2 }),
    ],
  },
  {
    tones: PULSE_STARTS_S.flatMap((delayS) => [
      tone('sine', 50, 50, 0.001, 0.04, 1, { attackS: 0.01, holdS: 0.08, delayS }),
      tone('triangle', 100, 100, 0.001, 0.04, 0.15, { attackS: 0.01, holdS: 0.08, delayS }),
    ]),
  },
  {
    tones: [tone('sine', 160, 20, 0.9, 0.12, 1, { holdS: 0.7 }), tone('triangle', 320, 24, 0.9, 0.12, 0.25, { holdS: 0.7 })],
    noise: noise('lowpass', 3000, 0.7, 0.2, 0.15, { attackS: 0.005, holdS: 0.5, toHz: 200, sweepS: 0.9 }),
  },
];

const BOOM_HIGHPASS_HZ = 20;
const TRAILER_TREATMENT: KitTreatment = {
  rate: 1,
  ring: 1,
  trim: 0.7,
  highpassHz: BOOM_HIGHPASS_HZ,
  lowpassHz: 5000,
  drive: 2.5,
  steps: 0,
  level: 0.85,
};
const HIP_HOP_TREATMENT: KitTreatment = {
  rate: 1.12,
  ring: 1.5,
  trim: 0.8,
  highpassHz: BOOM_HIGHPASS_HZ,
  lowpassHz: 2500,
  drive: 4.5,
  steps: 0,
  level: 0.8,
};
const AMBIENT_TREATMENT: KitTreatment = {
  rate: 0.9,
  ring: 1.8,
  trim: 0.6,
  highpassHz: BOOM_HIGHPASS_HZ,

  lowpassHz: 900,
  drive: 1.4,
  steps: 0,
  level: 0.85,
};
const HORROR_TREATMENT: KitTreatment = {
  rate: 0.76,
  ring: 1.3,
  highpassHz: BOOM_HIGHPASS_HZ,
  lowpassHz: 1800,
  drive: 8,
  steps: 20,
  level: 0.7,
};

const LOFI_TREATMENT: KitTreatment = { rate: 0.84, ring: 1, highpassHz: 140, lowpassHz: 3200, drive: 5, steps: 14, level: 0.7 };

const KITS: ReadonlyMap<string, HitKit> = new Map([
  ['drums:acoustic', { recipes: DRUM_HITS }],
  ['drums:electronic', { recipes: ELECTRONIC_HITS }],
  ['drums:lofi', { recipes: DRUM_HITS, treatment: LOFI_TREATMENT }],
  ['drums:trap', { recipes: TRAP_HITS }],
  ['percussion:claps', { recipes: PERCUSSION_HITS }],
  ['percussion:shakers', { recipes: SHAKER_HITS }],
  ['percussion:tambourine', { recipes: TAMBOURINE_HITS }],
  ['booms:trailer', { recipes: BOOM_HITS, treatment: TRAILER_TREATMENT }],
  ['booms:808', { recipes: BOOM_HITS, treatment: HIP_HOP_TREATMENT }],
  ['booms:ambient', { recipes: BOOM_HITS, treatment: AMBIENT_TREATMENT }],
  ['booms:horror', { recipes: BOOM_HITS, treatment: HORROR_TREATMENT }],
]);

export function hitKit(key: string): HitKit | undefined {
  return KITS.get(key);
}

const DRUM_STAND_INS: ReadonlyMap<string, HitRecipe> = new Map(
  ['kick', 'snare', 'clap', 'hat', 'hat-open', 'rim', 'tom-low', 'tom-high'].map((drum, index) => [drum, ELECTRONIC_HITS[index]]),
);

export function drumStandIn(drum: string): HitRecipe | undefined {
  return DRUM_STAND_INS.get(drum);
}

export const LOADING_STAND_IN: HitRecipe = {
  tones: [tone('sine', 1000, 900, 0.01, 0.025, 0.8), tone('triangle', 2100, 2000, 0.01, 0.012, 0.25)],
};
