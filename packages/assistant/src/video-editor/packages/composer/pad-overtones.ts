const OVERTONES_DB: Readonly<Record<string, Readonly<Record<number, number>>>> = {
  'drums:acoustic': { 0: 3, 6: -5.5, 8: 4, 10: -0.5, 14: -6 },
  'drums:electronic': { 0: 3.5, 6: -3, 7: -8.5, 8: 5.5, 10: 0 },
  'drums:lofi': { 8: -3.5 },
  'drums:trap': { 0: 2, 6: -2.5, 7: -8, 8: 6, 10: 0.5 },
  'bass:upright': { 0: 1, 1: -1, 2: -2.5, 3: -3.5, 4: -5, 5: -7, 6: -8.5, 7: -9.5 },
  'percussion:claps': { 13: 4, 14: -7 },
  'booms:trailer': { 1: 1, 2: -3.5, 3: -4, 5: -6, 7: -4, 10: -2, 13: -7.5, 14: -3.5 },
  'booms:808': { 1: -5.5 },
  'booms:ambient': { 0: -6.5, 1: 4, 2: 2, 3: -3.5, 5: 0, 7: -2, 10: 2, 13: -1.5, 14: 2.5, 15: -8 },
  'booms:horror': { 1: -5.5 },
};

const DB_PER_DECADE = 20;
const OVERTONE_DRIVE = 4;
const OVERTONES_FROM_HZ = 300;
const CURVE_POINTS = 2049;
const OVERTONE_CURVE = Float32Array.from({ length: CURVE_POINTS }, (_, index) =>
  Math.tanh(OVERTONE_DRIVE * ((2 * index) / (CURVE_POINTS - 1) - 1)),
);

export function addPadOvertones(context: BaseAudioContext, from: AudioNode, out: AudioNode, voice: string, pad: number): void {
  const db = OVERTONES_DB[voice]?.[pad];
  if (db === undefined) return;
  const shaper = context.createWaveShaper();
  shaper.curve = OVERTONE_CURVE;
  const above = context.createBiquadFilter();
  above.type = 'highpass';
  above.frequency.value = OVERTONES_FROM_HZ;
  const level = context.createGain();
  level.gain.value = 10 ** (db / DB_PER_DECADE);
  from.connect(shaper).connect(above).connect(level).connect(out);
}
