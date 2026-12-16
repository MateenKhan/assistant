const NOTE_LEVELS_DB: Readonly<Record<string, number>> = {
  'bass:finger': 7.5,
  'bass:picked': 13.5,
  'bass:synth': 5,
  'bass:upright': 7,
  'piano:grand': 6.5,
  'piano:electric': 9,
  'piano:organ': 9,
  'piano:toy': 10.5,
  'guitar:acoustic': 5,
  'guitar:clean': 0,
  'guitar:distorted': 0,
  'guitar:nylon': 4,
  'synth:lead': 5.5,
  'synth:pad': 15.5,
  'synth:pluck': 16.5,
  'synth:retro': 19.5,
  'strings:ensemble': 6,
  'strings:pizzicato': 18,
  'strings:cello': 11,
};

const HIT_LEVELS_DB: Readonly<Record<string, readonly number[]>> = {
  'drums:acoustic': [13.5, 16.5, 11.5, 19, 7.5, 18.5, 12, 13.5, 11, 12.5, 12.5, 12, 8, 22.5, 15, 15],
  'drums:electronic': [11, 7.5, 17.5, 30, 23, 20, 11, 12, 7.5, 12, 10, 9.5, 8.5, 21.5, 14, 13.5],
  'drums:lofi': [16.5, 9, 1.5, 21, 12.5, 12, 10, 4, 16.5, 11, 13.5, 4.5, 10.5, 11.5, 9, 8.5],
  'drums:trap': [6, 5, 11.5, 17.5, 16.5, 18.5, 8, 9, 4.5, 13, 7, 16, 3, 3, 13.5, 13],
  'percussion:claps': [10.5, 15, 22, 10.5, 5, 12.5, 13.5, 18, 14, 13.5, 4.5, 13, 11, 12.5, 11.5, 3],
  'percussion:shakers': [11, 2.5, 0.5, 0, 11.5, 3, 1, 0, 19, 10.5, 10, 7.5, 18.5, 11.5, 10.5, 6.5],
  'percussion:tambourine': [13.5, 7, 6.5, 4.5, 13.5, 7, 6.5, 5.5, 13, 6.5, 5.5, 3.5, 10, 6, 5.5, 3.5],
  'booms:trailer': [2, 5.5, 2, 2, 0, 1.5, 2, 3, 0, 0.5, 2.5, 2.5, 0, 2, 2.5, 1.5],
  'booms:808': [0, 3, 2, 2, 0, 2, 0, 3, 0, 0, 2, 0, 0, 2, 3, 0],
  'booms:ambient': [3.5, 6.5, 3.5, 3, 1.5, 2, 3, 6, 2.5, 2, 3, 3, 3, 2, 3, 2.5],
  'booms:horror': [0, 3, 3.5, 2.5, 0, 2.5, 0, 2, 0, 0, 3, 0, 0, 1, 3, 0],
};

export function padLevelDb(voice: string, pad: number): number {
  return HIT_LEVELS_DB[voice]?.[pad] ?? NOTE_LEVELS_DB[voice] ?? 0;
}
