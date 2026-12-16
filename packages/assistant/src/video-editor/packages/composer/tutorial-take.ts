import { type ComposerNote, type ComposerTrack, DEFAULT_TRACK_VOLUME } from './composer-model';

export type TakePress = {
  readonly pad: number;
  readonly atPerfMs: number;
  liftPerfMs: number | null;
};

export type TakeShape = {
  readonly id: string;
  readonly name: string;
  readonly instrument: string;
  readonly bpm: number;
  readonly chords: boolean;
  readonly roundMs: number;
  readonly rounds: number;
  readonly lessonNotes: readonly ComposerNote[];
};

const LAST_MS_INSIDE = 1;

export function keepPress(presses: TakePress[], pad: number, atPerfMs: number): TakePress {
  const press: TakePress = { pad, atPerfMs, liftPerfMs: null };
  presses.push(press);
  return press;
}

export function guideNotes(lessonNotes: readonly ComposerNote[], roundMs: number, rounds: number): ComposerNote[] {
  const guide: ComposerNote[] = [];
  for (let round = 0; round < rounds; round += 1)
    for (const note of lessonNotes) guide.push({ ...note, id: guide.length + 1, atMs: round * roundMs + note.atMs });
  return guide;
}

function takeNote(press: TakePress, id: number, startPerfMs: number, loopMs: number, chords: boolean): ComposerNote {
  const atMs = Math.min(loopMs - LAST_MS_INSIDE, Math.max(0, press.atPerfMs - startPerfMs));
  const note: ComposerNote = { id, pad: press.pad, atMs, ...(chords ? { chord: true } : {}) };
  return press.liftPerfMs === null ? note : { ...note, holdMs: Math.max(0, press.liftPerfMs - press.atPerfMs) };
}

export function takeTrack(presses: readonly TakePress[], startPerfMs: number, shape: TakeShape): ComposerTrack {
  const loopMs = shape.rounds * shape.roundMs;
  return {
    id: shape.id,
    instrument: shape.instrument,
    name: shape.name,
    bpm: shape.bpm,
    octave: 0,
    loopMs,
    startMs: 0,
    lengthMs: loopMs,
    volume: DEFAULT_TRACK_VOLUME,
    muted: false,
    solo: false,
    notes: presses.map((press, index) => takeNote(press, index + 1, startPerfMs, loopMs, shape.chords)),
    guide: guideNotes(shape.lessonNotes, shape.roundMs, shape.rounds),
  };
}

export type KeptTake = { readonly lesson: string; readonly track: ComposerTrack };

export function uneditedTakeId(tracks: readonly ComposerTrack[], kept: KeptTake | null, lesson: string): string | null {
  if (!kept || kept.lesson !== lesson) return null;
  return tracks.find((one) => one.id === kept.track.id) === kept.track ? kept.track.id : null;
}
