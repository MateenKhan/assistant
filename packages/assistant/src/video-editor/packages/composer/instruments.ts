import { MAX_OCTAVE_SHIFT, PADS_PER_INSTRUMENT } from './composer-model';

export type InstrumentKind = 'hits' | 'notes' | 'samples';

export type InstrumentRow = {
  readonly id: string;
  readonly name: string;
  readonly caption: string;
  readonly hue: number;
  readonly kind: InstrumentKind;
  readonly baseMidi: number;
  readonly padNames: readonly string[];
  readonly levelDb: number;
  readonly shade?: PadShadeRange;
  readonly keys?: true;
  readonly bends?: true;
};

type PadShadeRange = {
  readonly darkest: number;
  readonly lightest: number;
  readonly family: number;
};

const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;
const SEMITONES_PER_OCTAVE = 12;
const MIDI_OCTAVE_OFFSET = 1;
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11] as const;
const MINOR_STEPS = [0, 2, 3, 5, 7, 8, 10] as const;
const SHADE_DARKEST = 30;
const SHADE_LIGHTEST = 66;
const SHADE_SATURATION = 62;
const CUSTOM_HUE = 48;
const FAMILY_LIGHTNESS = 48;
const DEEP_SHADE: PadShadeRange = { darkest: 14, lightest: 42, family: 34 };
const LEAST_OCTAVE: Readonly<Record<string, number>> = { bass: -1 };

export const DRUM_PAD_NAMES = [
  'Kick',
  'Snare',
  'Clap',
  'Closed hat',
  'Open hat',
  'Rim',
  'Low tom',
  'High tom',
  'Deep kick',
  'Tight snare',
  'Floor tom',
  'Cowbell',
  'Crash',
  'Ride',
  'Low conga',
  'High conga',
] as const;

export const PERCUSSION_PAD_NAMES = [
  'Clap',
  'Big clap',
  'Snap',
  'Shaker',
  'Long shaker',
  'Tambourine',
  'Maracas',
  'Cabasa',
  'Woodblock',
  'Claves',
  'Triangle',
  'Bongo low',
  'Bongo high',
  'Stomp',
  'Hand drum',
  'Chimes',
] as const;

export const BOOM_PAD_NAMES = [
  'Sub drop',
  '808 short',
  '808 long',
  'Impact',
  'Braam',
  'Rumble',
  'Thunder',
  'Heartbeat',
  'Riser hit',
  'Reverse swell',

  'Tom boom',
  'Metal slam',
  'Whoosh boom',
  'Low drone',
  'Sub pulse',
  'Tape stop',
] as const;

const NO_NAMES: readonly string[] = [];

export const INSTRUMENTS: readonly InstrumentRow[] = [
  {
    id: 'drums',
    name: 'Drums',
    caption: 'Drums',
    hue: 214,
    kind: 'hits',
    baseMidi: 0,
    padNames: DRUM_PAD_NAMES,
    levelDb: -2,
  },
  {
    id: 'bass',
    name: 'Bass',
    caption: 'Bass',
    hue: 2,
    kind: 'notes',
    baseMidi: 36,
    padNames: NO_NAMES,
    levelDb: -9,
    bends: true,
  },
  {
    id: 'piano',
    name: 'Piano',
    caption: 'Piano',
    hue: 268,
    kind: 'notes',
    baseMidi: 48,
    padNames: NO_NAMES,
    levelDb: -3,
    keys: true,
  },
  {
    id: 'guitar',
    name: 'Guitar',
    caption: 'Guitar',
    hue: 28,
    kind: 'notes',
    baseMidi: 48,
    padNames: NO_NAMES,
    levelDb: 2,
    bends: true,
  },
  {
    id: 'synth',
    name: 'Synth',
    caption: 'Synth',
    hue: 168,
    kind: 'notes',
    baseMidi: 48,
    padNames: NO_NAMES,
    levelDb: -4,
    bends: true,
  },
  {
    id: 'strings',
    name: 'Strings',
    caption: 'Strings',
    hue: 328,
    kind: 'notes',
    baseMidi: 48,
    padNames: NO_NAMES,
    levelDb: -2,
    bends: true,
  },
  {
    id: 'percussion',
    name: 'Claps and shakers',
    caption: 'Claps',
    hue: 104,
    kind: 'hits',
    baseMidi: 0,
    padNames: PERCUSSION_PAD_NAMES,
    levelDb: -1,
  },
  {
    id: 'booms',
    name: 'Booms',
    caption: 'Booms',
    hue: 276,
    kind: 'hits',
    baseMidi: 0,
    padNames: BOOM_PAD_NAMES,
    levelDb: 0,
    shade: DEEP_SHADE,
  },
];

export const FAVOURITES_INSTRUMENT = 'favourites';
const FAVOURITES_HUE = 190;

const FAVOURITES_ROW: InstrumentRow = {
  id: FAVOURITES_INSTRUMENT,
  name: 'Favourites',
  caption: 'Favourites',
  hue: FAVOURITES_HUE,
  kind: 'hits',
  baseMidi: 0,
  padNames: NO_NAMES,
  levelDb: 0,
};

const BY_ID: ReadonlyMap<string, InstrumentRow> = new Map([...INSTRUMENTS, FAVOURITES_ROW].map((row) => [row.id, row]));

export function isBuiltInInstrument(id: string): boolean {
  return id !== FAVOURITES_INSTRUMENT && BY_ID.has(id);
}

export function customInstrumentRow(id: string, name: string): InstrumentRow {
  return {
    id,
    name,
    caption: name,
    hue: CUSTOM_HUE,
    kind: 'samples',
    baseMidi: 0,
    padNames: NO_NAMES,
    levelDb: 0,
  };
}

export function instrumentRow(id: string, customName?: string): InstrumentRow {
  return BY_ID.get(id) ?? customInstrumentRow(id, customName ?? 'My sounds');
}

export function bendsPitch(instrument: string): boolean {
  return BY_ID.get(instrument)?.bends === true;
}

export function padShade(row: Pick<InstrumentRow, 'hue' | 'shade'>, pad: number): string {
  const share = pad / (PADS_PER_INSTRUMENT - 1);
  const darkest = row.shade?.darkest ?? SHADE_DARKEST;
  const lightness = darkest + share * ((row.shade?.lightest ?? SHADE_LIGHTEST) - darkest);
  return `hsl(${row.hue} ${SHADE_SATURATION}% ${lightness.toFixed(0)}%)`;
}

export function familyColour(row: Pick<InstrumentRow, 'hue' | 'shade'>): string {
  return `hsl(${row.hue} ${SHADE_SATURATION}% ${row.shade?.family ?? FAMILY_LIGHTNESS}%)`;
}

export function leastOctave(instrument: string): number {
  return LEAST_OCTAVE[instrument] ?? -MAX_OCTAVE_SHIFT;
}

export function padMidi(row: InstrumentRow, pad: number, root: number, minor: boolean, octave: number): number {
  const steps = minor ? MINOR_STEPS : MAJOR_STEPS;
  const degree = steps[pad % steps.length];
  const octaves = Math.floor(pad / steps.length) + octave;
  return row.baseMidi + root + degree + octaves * SEMITONES_PER_OCTAVE;
}

export const CHORD_VOICE_LEVEL_DB = -4;
const CHORD_DEGREE_STEPS = [0, 2, 4] as const;
const OUT_OF_KEY_TRIAD_SEMITONES = [0, 4, 7] as const;
const MINOR_THIRD_SEMITONES = 3;
const DIMINISHED_FIFTH_SEMITONES = 6;

export type PadVoicing = { readonly allNotes?: boolean; readonly chord?: boolean };

function scaleSteps(minor: boolean): readonly number[] {
  return minor ? MINOR_STEPS : MAJOR_STEPS;
}

function scaleSemitonesAbove(steps: readonly number[], degree: number): number {
  return steps[degree % steps.length] + Math.floor(degree / steps.length) * SEMITONES_PER_OCTAVE;
}

function allNotesTriad(lowest: number, semitone: number, minor: boolean): readonly number[] {
  const steps = scaleSteps(minor);
  const degree = steps.indexOf(semitone);
  if (degree < 0) return OUT_OF_KEY_TRIAD_SEMITONES.map((above) => lowest + above);
  const base = scaleSemitonesAbove(steps, degree);
  return CHORD_DEGREE_STEPS.map((step) => lowest + scaleSemitonesAbove(steps, degree + step) - base);
}

export function padPitches(
  row: InstrumentRow,
  pad: number,
  root: number,
  minor: boolean,
  octave: number,
  allNotes: boolean,
  chord: boolean,
): readonly number[] {
  if (!allNotes) {
    if (!chord) return [padMidi(row, pad, root, minor, octave)];
    return CHORD_DEGREE_STEPS.map((step) => padMidi(row, pad + step, root, minor, octave));
  }
  const lowest = row.baseMidi + root + pad + octave * SEMITONES_PER_OCTAVE;
  return chord ? allNotesTriad(lowest, pad % SEMITONES_PER_OCTAVE, minor) : [lowest];
}

export function padInKey(pad: number, minor: boolean, allNotes: boolean): boolean {
  return !allNotes || scaleSteps(minor).includes(pad % SEMITONES_PER_OCTAVE);
}

export function padOnWhiteKey(row: InstrumentRow, pad: number, root: number, minor: boolean, octave: number, allNotes: boolean): boolean {
  const [lowest] = padPitches(row, pad, root, minor, octave, allNotes, false);
  return scaleSteps(false).includes(lowest % SEMITONES_PER_OCTAVE);
}

function triadSuffix(third: number, fifth: number): string {
  if (fifth === DIMINISHED_FIFTH_SEMITONES) return ' dim';
  return third === MINOR_THIRD_SEMITONES ? 'm' : '';
}

export function padChordName(row: InstrumentRow, pad: number, root: number, minor: boolean, octave: number, allNotes: boolean): string {
  const [lowest, third, fifth] = padPitches(row, pad, root, minor, octave, allNotes, true);
  return `${NOTE_NAMES[lowest % SEMITONES_PER_OCTAVE]}${triadSuffix(third - lowest, fifth - lowest)}`;
}

type PickedLayout = { readonly instrument: string; readonly allNotes?: boolean };

export function showsKeyboard(instrument: string, fullScreen: boolean, editing: boolean): boolean {
  return instrumentRow(instrument).keys === true && fullScreen && !editing;
}

export function heardAllNotes(instrument: string, picked: PickedLayout | null | undefined, uiAllNotes: boolean, keyboard = false): boolean {
  const row = instrumentRow(instrument);
  if (row.kind !== 'notes') return false;
  if (keyboard && row.keys) return true;
  return picked && picked.instrument === instrument ? picked.allNotes === true : uiAllNotes;
}

export function heardChords(instrument: string, uiChords: boolean): boolean {
  return uiChords && instrumentRow(instrument).kind === 'notes';
}

export function midiName(midi: number): string {
  return `${NOTE_NAMES[midi % SEMITONES_PER_OCTAVE]}${Math.floor(midi / SEMITONES_PER_OCTAVE) - MIDI_OCTAVE_OFFSET}`;
}

export function keyName(root: number): string {
  return NOTE_NAMES[root % SEMITONES_PER_OCTAVE];
}

export const KEY_ROOTS: readonly number[] = NOTE_NAMES.map((_, index) => index);

export function padLabel(row: InstrumentRow, pad: number, root: number, minor: boolean, octave: number, allNotes = false): string {
  if (row.kind === 'hits') return row.padNames[pad] ?? `Pad ${pad + 1}`;
  if (row.kind === 'samples') return `Pad ${pad + 1}`;
  return midiName(padPitches(row, pad, root, minor, octave, allNotes, false)[0]);
}

const A4_MIDI = 69;
const A4_HZ = 440;

export function midiHz(midi: number): number {
  return A4_HZ * 2 ** ((midi - A4_MIDI) / SEMITONES_PER_OCTAVE);
}
