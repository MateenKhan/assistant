export const PADS_PER_INSTRUMENT = 16;
export const PADS_PER_ROW = 4;
export const MS_PER_SECOND = 1000;
export const SECONDS_PER_MINUTE = 60;
export const DEFAULT_TEMPO_BPM = 100;
export const MIN_TEMPO_BPM = 40;
export const MAX_TEMPO_BPM = 240;
export const SNAP_STEPS_PER_BEAT = 4;
export const COUNT_IN_BEATS = 3;
export const BEATS_PER_BAR = 4;
export const DEFAULT_TRACK_VOLUME = 0.8;
export const MAX_TRACK_VOLUME = 1.5;
export const MIN_LOOP_MS = 200;
export const MAX_OCTAVE_SHIFT = 2;

export const NOTE_LEVEL_AS_PLAYED = 1;
export const QUIETEST_NOTE_LEVEL = 0.1;
export const LOUDEST_NOTE_LEVEL = 2;

export type ComposerNote = {
  readonly id: number;
  readonly pad: number;
  readonly atMs: number;
  readonly holdMs?: number;
  readonly chord?: true;
  readonly bend?: readonly number[];
  readonly level?: number;
};

export function noteLevel(level: number): number {
  return Math.min(LOUDEST_NOTE_LEVEL, Math.max(QUIETEST_NOTE_LEVEL, level));
}

export type PadHit = {
  readonly pad: number;
  readonly ms: number;
  readonly holdMs?: number;
  readonly chord?: true;
  readonly bend?: readonly number[];
  readonly level?: number;
};

export type FavouritePad = {
  readonly instrument: string;
  readonly type: string;
  readonly pad: number;
  readonly octave: number;
  readonly allNotes?: true;
  readonly chord?: true;
};

export type FavouriteKit = readonly (FavouritePad | null)[];

export type ComposerTrack = {
  readonly id: string;
  readonly instrument: string;
  readonly name: string;
  readonly bpm: number;
  readonly octave: number;
  readonly loopMs: number;
  readonly startMs: number;
  readonly lengthMs: number;
  readonly volume: number;
  readonly muted: boolean;
  readonly solo: boolean;
  readonly notes: readonly ComposerNote[];
  readonly equaliser?: unknown;
  readonly type?: string;
  readonly fadeInMs?: number;
  readonly fadeOutMs?: number;
  readonly kit?: FavouriteKit;
  readonly allNotes?: true;
  readonly rowId?: string;
  readonly guide?: readonly ComposerNote[];
};

export type PadSample = {
  readonly fileId: string;
  readonly name: string;
  readonly startMs: number;
  readonly endMs: number;
  readonly gain: number;
  readonly bpm: number | null;
};

export type CustomInstrument = { readonly id: string; readonly name: string };

export type TempoPreset = {
  readonly id: string;
  readonly name: string;
  readonly bpm: number;
};

export type MusicKey = { readonly root: number; readonly minor: boolean };

export type ComposerMusic = {
  readonly tracks: readonly ComposerTrack[];
  readonly tempos: readonly TempoPreset[];
  readonly customs: readonly CustomInstrument[];
  readonly samples: Readonly<Record<string, PadSample>>;
  readonly key: MusicKey;
  readonly sounds: Readonly<Record<string, string>>;
  readonly favourites: FavouriteKit;
};

export const EMPTY_MUSIC: ComposerMusic = {
  tracks: [],
  tempos: [
    { id: 'tempo-slow', name: 'Slow', bpm: 80 },
    { id: 'tempo-steady', name: 'Steady', bpm: DEFAULT_TEMPO_BPM },
    { id: 'tempo-dance', name: 'Dance', bpm: 124 },
  ],
  customs: [],
  samples: {},
  key: { root: 0, minor: false },
  sounds: {},
  favourites: [],
};

export function sampleKey(instrument: string, pad: number): string {
  return `${instrument}:${pad}`;
}

export function beatMs(bpm: number): number {
  return (SECONDS_PER_MINUTE * MS_PER_SECOND) / bpm;
}

export function clampTempo(bpm: number): number {
  return Math.min(MAX_TEMPO_BPM, Math.max(MIN_TEMPO_BPM, Math.round(bpm)));
}

export function snappedMs(ms: number, bpm: number): number {
  const step = beatMs(bpm) / SNAP_STEPS_PER_BEAT;
  return Math.round(ms / step) * step;
}

export function foldedMs(ms: number, loopMs: number): number {
  const folded = ms % loopMs;
  return folded < 0 ? folded + loopMs : folded;
}

export function retimedTrack(track: ComposerTrack, bpm: number): ComposerTrack {
  const next = clampTempo(bpm);
  const ratio = track.bpm / next;
  const repeats = Math.max(1, Math.round(track.lengthMs / track.loopMs));
  const loopMs = track.loopMs * ratio;
  return {
    ...track,
    bpm: next,
    loopMs,
    lengthMs: loopMs * repeats,
    notes: track.notes.map((note) => ({
      ...note,
      atMs: note.atMs * ratio,
      ...(note.holdMs !== undefined ? { holdMs: note.holdMs * ratio } : {}),
      ...(note.bend ? { bend: note.bend.map((value, index) => (index % 2 === 0 ? value * ratio : value)) } : {}),
    })),
    ...(track.fadeInMs !== undefined ? { fadeInMs: track.fadeInMs * ratio } : {}),
    ...(track.fadeOutMs !== undefined ? { fadeOutMs: track.fadeOutMs * ratio } : {}),
  };
}

export function audibleTracks(tracks: readonly ComposerTrack[]): ReadonlySet<string> {
  const soloed = tracks.some((track) => track.solo);
  return new Set(tracks.filter((track) => !track.muted && (!soloed || track.solo)).map((track) => track.id));
}

export function musicEndMs(tracks: readonly ComposerTrack[]): number {
  return tracks.reduce((end, track) => Math.max(end, track.startMs + track.lengthMs), 0);
}

export function hitsInWindow(track: ComposerTrack, fromMs: number, toMs: number): PadHit[] {
  const out: PadHit[] = [];
  if (track.loopMs <= 0 || toMs <= fromMs) return out;
  const first = Math.max(0, Math.floor(fromMs / track.loopMs));
  const last = Math.floor(toMs / track.loopMs);
  for (let round = first; round <= last; round += 1) {
    const base = round * track.loopMs;
    for (const note of track.notes) {
      const ms = base + note.atMs;
      if (ms < fromMs || ms >= toMs) continue;
      out.push({
        pad: note.pad,
        ms,
        ...(note.holdMs !== undefined ? { holdMs: note.holdMs } : {}),
        ...(note.chord ? { chord: true } : {}),
        ...(note.bend ? { bend: note.bend } : {}),
        ...(note.level !== undefined ? { level: note.level } : {}),
      });
    }
  }
  return out;
}

export function filmHitsInWindow(track: ComposerTrack, fromMs: number, toMs: number): PadHit[] {
  const endMs = track.startMs + track.lengthMs;
  const from = Math.max(fromMs, track.startMs);
  const to = Math.min(toMs, endMs);
  if (to <= from) return [];
  return hitsInWindow(track, from - track.startMs, to - track.startMs).map((hit) => ({ ...hit, ms: hit.ms + track.startMs }));
}

export function longestHoldMs(tracks: readonly ComposerTrack[]): number {
  let longest = 0;
  for (const track of tracks) for (const note of track.notes) longest = Math.max(longest, note.holdMs ?? 0);
  return longest;
}

export function detectedBpm(beatsMs: readonly number[]): number | null {
  if (beatsMs.length < 3) return null;
  const gaps = beatsMs
    .slice(1)
    .map((ms, index) => ms - beatsMs[index])
    .filter((gap) => gap > 0)
    .sort((a, b) => a - b);
  if (gaps.length === 0) return null;
  const middle = gaps[Math.floor(gaps.length / 2)];
  return clampTempo((SECONDS_PER_MINUTE * MS_PER_SECOND) / middle);
}

export const MIN_PIECE_MS = MIN_LOOP_MS;

function loopTimeMs(ms: number, loopMs: number): number {
  const folded = foldedMs(ms, loopMs);
  return folded >= loopMs ? 0 : folded;
}

export function trimmedStart(track: ComposerTrack, deltaMs: number): ComposerTrack {
  if (track.loopMs <= 0) return track;
  const mostMs = Math.max(0, track.lengthMs - MIN_PIECE_MS);
  const shiftMs = Math.min(mostMs, Math.max(-track.startMs, deltaMs));
  if (shiftMs === 0) return track;
  return {
    ...track,
    startMs: track.startMs + shiftMs,
    lengthMs: track.lengthMs - shiftMs,
    notes: track.notes.map((note) => ({ ...note, atMs: loopTimeMs(note.atMs - shiftMs, track.loopMs) })).sort((a, b) => a.atMs - b.atMs),
  };
}

export function trimmedEnd(track: ComposerTrack, deltaMs: number): ComposerTrack {
  const leastMs = Math.min(track.lengthMs, MIN_PIECE_MS);
  return { ...track, lengthMs: Math.max(leastMs, track.lengthMs + deltaMs) };
}

export function splitTrackAt(track: ComposerTrack, atMs: number, secondId: string): readonly [ComposerTrack, ComposerTrack] | null {
  const headMs = atMs - track.startMs;
  if (headMs <= 0 || headMs >= track.lengthMs) return null;
  const phaseMs = headMs % track.loopMs;
  const notes = track.notes
    .map((note) => ({
      ...note,
      atMs: (note.atMs - phaseMs + track.loopMs) % track.loopMs,
    }))
    .sort((a, b) => a.atMs - b.atMs);
  const { fadeInMs, fadeOutMs, ...plain } = track;
  return [
    { ...plain, lengthMs: headMs, ...(fadeInMs !== undefined ? { fadeInMs } : {}) },
    {
      ...plain,
      ...(fadeOutMs !== undefined ? { fadeOutMs } : {}),
      id: secondId,
      startMs: atMs,
      lengthMs: track.lengthMs - headMs,
      notes,
    },
  ];
}
