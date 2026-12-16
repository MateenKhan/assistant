import {
  type ComposerMusic,
  type ComposerNote,
  type ComposerTrack,
  type CustomInstrument,
  clampTempo,
  EMPTY_MUSIC,
  type FavouriteKit,
  type FavouritePad,
  MAX_OCTAVE_SHIFT,
  MAX_TRACK_VOLUME,
  MIN_LOOP_MS,
  NOTE_LEVEL_AS_PLAYED,
  noteLevel,
  PADS_PER_INSTRUMENT,
  type PadSample,
  type TempoPreset,
} from './composer-model';
import { replaceMusic, useComposer } from './composer-store';
import { FAVOURITES_INSTRUMENT, favouriteCount } from './favourites';
import { composerHost } from './host-port';
import { isInstrumentType, typeRows } from './instrument-types';
import { fittedFadeMs, NO_FADE_MS } from './piece-fades';

const MAX_TRACKS = 64;
const MAX_SOUND_CHARS = 2_000_000;
const MAX_NOTES = 4000;
const SEMITONES = 12;
const MAX_BEND_VALUES = 400;
const MAX_BEND_CENTS = 100;

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function text(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function noteOf(raw: unknown, loopMs: number): ComposerNote | null {
  if (!isRecord(raw) || !finite(raw.id) || !finite(raw.pad) || !finite(raw.atMs)) return null;
  if (raw.pad < 0 || raw.pad >= PADS_PER_INSTRUMENT || raw.atMs < 0 || raw.atMs >= loopMs) return null;
  const bend = bendOf(raw.bend);
  const note: ComposerNote = {
    id: raw.id,
    pad: Math.round(raw.pad),
    atMs: raw.atMs,
    ...onlyTrue('chord', raw.chord),
    ...(bend ? { bend } : {}),
    ...(finite(raw.level) && raw.level > 0 && raw.level !== NOTE_LEVEL_AS_PLAYED ? { level: noteLevel(raw.level) } : {}),
  };
  return finite(raw.holdMs) && raw.holdMs >= 0 ? { ...note, holdMs: raw.holdMs } : note;
}

function bendOf(raw: unknown): readonly number[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length % 2 !== 0 || raw.length > MAX_BEND_VALUES) return undefined;
  if (!raw.every(finite)) return undefined;
  return raw.map((value: number, index) =>
    index % 2 === 0 ? Math.max(0, value) : Math.min(MAX_BEND_CENTS, Math.max(-MAX_BEND_CENTS, value)),
  );
}

function onlyTrue<K extends string>(name: K, raw: unknown): Partial<Record<K, true>> {
  return raw === true ? ({ [name]: true } as Record<K, true>) : {};
}

function fadeOf(raw: unknown, lengthMs: number): number | undefined {
  if (!finite(raw) || raw <= NO_FADE_MS) return undefined;
  return fittedFadeMs(lengthMs, raw);
}

function favouriteOf(raw: unknown): FavouritePad | null {
  if (!isRecord(raw) || !text(raw.instrument) || raw.instrument === FAVOURITES_INSTRUMENT) return null;
  const { instrument, type, pad, octave } = raw;
  if (typeof type !== 'string' || !finite(pad) || !finite(octave)) return null;
  if (pad < 0 || pad >= PADS_PER_INSTRUMENT || Math.abs(octave) > MAX_OCTAVE_SHIFT) return null;
  if (type === '' ? typeRows(instrument).length > 0 : !isInstrumentType(instrument, type)) return null;
  return {
    instrument,
    type,
    pad: Math.round(pad),
    octave: Math.round(octave),
    ...onlyTrue('allNotes', raw.allNotes),
    ...onlyTrue('chord', raw.chord),
  };
}

function kitOf(raw: unknown): FavouriteKit {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, PADS_PER_INSTRUMENT).map(favouriteOf);
}

const MAX_ROW_ID_LENGTH = 64;

function guideOf(raw: unknown, loopMs: number): readonly ComposerNote[] | undefined {
  if (!Array.isArray(raw) || raw.length > MAX_NOTES) return undefined;
  const guide = raw.map((note) => noteOf(note, loopMs));
  return guide.every((note): note is ComposerNote => note !== null) ? guide : undefined;
}

function trackOf(raw: unknown): ComposerTrack | null {
  if (!isRecord(raw) || !text(raw.id) || !text(raw.instrument) || !text(raw.name)) return null;
  const { bpm, octave, loopMs, startMs, lengthMs, volume } = raw;
  if (!finite(bpm) || !finite(octave) || !finite(loopMs) || !finite(startMs) || !finite(lengthMs) || !finite(volume)) return null;
  if (loopMs < MIN_LOOP_MS || lengthMs < loopMs || startMs < 0 || Math.abs(octave) > MAX_OCTAVE_SHIFT) return null;
  if (!Array.isArray(raw.notes) || raw.notes.length > MAX_NOTES) return null;
  const equaliser = composerHost().readTrackSound(raw.equaliser);
  const type = text(raw.type) && isInstrumentType(raw.instrument, raw.type) ? raw.type : undefined;
  const notes = raw.notes.map((note) => noteOf(note, loopMs));
  if (notes.some((note) => note === null)) return null;
  const fadeInMs = fadeOf(raw.fadeInMs, lengthMs);
  const fadeOutMs = fadeOf(raw.fadeOutMs, lengthMs);
  const kit = raw.instrument === FAVOURITES_INSTRUMENT ? kitOf(raw.kit) : undefined;
  const rowId = text(raw.rowId) && raw.rowId.length <= MAX_ROW_ID_LENGTH ? raw.rowId : undefined;
  const guide = guideOf(raw.guide, loopMs);
  return {
    id: raw.id,
    instrument: raw.instrument,
    name: raw.name,
    bpm: clampTempo(bpm),
    octave,
    loopMs,
    startMs,
    lengthMs,
    volume: Math.min(MAX_TRACK_VOLUME, Math.max(0, volume)),
    muted: raw.muted === true,
    solo: raw.solo === true,
    notes: notes as ComposerNote[],
    ...(equaliser !== undefined ? { equaliser } : {}),
    ...(type !== undefined ? { type } : {}),
    ...(fadeInMs !== undefined ? { fadeInMs } : {}),
    ...(fadeOutMs !== undefined ? { fadeOutMs } : {}),
    ...(kit !== undefined ? { kit } : {}),
    ...(rowId !== undefined ? { rowId } : {}),
    ...(guide !== undefined ? { guide } : {}),
    ...onlyTrue('allNotes', raw.allNotes),
  };
}

function sampleOf(raw: unknown): PadSample | null {
  if (!isRecord(raw) || !text(raw.fileId) || !text(raw.name) || !finite(raw.startMs) || !finite(raw.endMs) || !finite(raw.gain))
    return null;
  if (raw.startMs < 0 || raw.endMs <= raw.startMs) return null;
  return {
    fileId: raw.fileId,
    name: raw.name,
    startMs: raw.startMs,
    endMs: raw.endMs,
    gain: raw.gain,
    bpm: finite(raw.bpm) ? clampTempo(raw.bpm) : null,
  };
}

function listOf<T>(raw: unknown, each: (item: unknown) => T | null, limit: number): T[] | null {
  if (!Array.isArray(raw) || raw.length > limit) return null;
  const out = raw.map(each);
  return out.some((item) => item === null) ? null : (out as T[]);
}

function tempoOf(raw: unknown): TempoPreset | null {
  return isRecord(raw) && text(raw.id) && text(raw.name) && finite(raw.bpm)
    ? { id: raw.id, name: raw.name, bpm: clampTempo(raw.bpm) }
    : null;
}

function customOf(raw: unknown): CustomInstrument | null {
  return isRecord(raw) && text(raw.id) && text(raw.name) ? { id: raw.id, name: raw.name } : null;
}

function soundsOf(raw: unknown, samples: Readonly<Record<string, PadSample>>): Record<string, string> {
  if (!isRecord(raw)) return {};
  const used = new Set(Object.values(samples).map((sample) => sample.fileId));
  const out: Record<string, string> = {};
  for (const [fileId, data] of Object.entries(raw))
    if (used.has(fileId) && typeof data === 'string' && data.length <= MAX_SOUND_CHARS) out[fileId] = data;
  return out;
}

export function parsedMusic(raw: unknown): ComposerMusic | null {
  if (!isRecord(raw)) return null;
  const tracks = listOf(raw.tracks, trackOf, MAX_TRACKS);
  const tempos = listOf(raw.tempos, tempoOf, MAX_TRACKS);
  const customs = listOf(raw.customs, customOf, MAX_TRACKS);
  if (!tracks || !tempos || !customs || !isRecord(raw.samples) || !isRecord(raw.key)) return null;
  const samples: Record<string, PadSample> = {};
  for (const [key, value] of Object.entries(raw.samples)) {
    const sample = sampleOf(value);
    if (!sample) return null;
    samples[key] = sample;
  }
  const { root, minor } = raw.key;
  if (!finite(root) || root < 0 || root >= SEMITONES || typeof minor !== 'boolean') return null;
  return {
    tracks,
    tempos,
    customs,
    samples,
    key: { root: Math.round(root), minor },
    sounds: soundsOf(raw.sounds, samples),
    favourites: kitOf(raw.favourites),
  };
}

export function currentMusic(): ComposerMusic | undefined {
  const music = useComposer.getState();
  const kept = music.tracks.length > 0 || music.customs.length > 0 || Object.keys(music.samples).length > 0;
  return kept || favouriteCount(music.favourites) > 0 ? music : undefined;
}

export function applyMusic(raw: unknown): void {
  const music = parsedMusic(raw) ?? EMPTY_MUSIC;
  replaceMusic(music);
  if (Object.keys(music.sounds).length > 0) void import('./sound-embed').then((embed) => embed.restoreSounds(music.sounds));
}
