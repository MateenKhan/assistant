import { BEATS_PER_BAR, beatMs, type ComposerNote, type MusicKey } from './composer-model';

export type TutorialStep = readonly [beat: number, pad: number, holdBeats?: number];

export type TutorialPart = {
  readonly name: string;
  readonly instrument: string;
  readonly volume: number;
  readonly chords: boolean;
  readonly steps: readonly TutorialStep[];
};

export type TutorialSong = {
  readonly id: string;
  readonly name: string;
  readonly bpm: number;
  readonly key: MusicKey;
  readonly parts: readonly TutorialPart[];
};

export const SONG_BARS = 2;
const EIGHTH_BEATS = 0.5;
const C_MAJOR: MusicKey = { root: 0, minor: false };
const A_MINOR: MusicKey = { root: 9, minor: true };

function bars(first: readonly TutorialStep[], second: readonly TutorialStep[]): TutorialStep[] {
  return [...first, ...second.map(([beat, pad, hold]): TutorialStep => [beat + BEATS_PER_BAR, pad, hold])];
}

function eachBar(steps: readonly TutorialStep[]): TutorialStep[] {
  return bars(steps, steps);
}

function spaced(pads: readonly number[], beats: number): TutorialStep[] {
  return pads.map((pad, index): TutorialStep => [index * beats, pad]);
}

function eighths(pads: readonly number[]): TutorialStep[] {
  return spaced(pads, EIGHTH_BEATS);
}

function quarters(pads: readonly number[]): TutorialStep[] {
  return spaced(pads, 1);
}

function held(beat: number, pad: number, beats: number): TutorialStep {
  return [beat, pad, beats];
}

function part(name: string, instrument: string, volume: number, steps: readonly TutorialStep[], chords = false): TutorialPart {
  return { name, instrument, volume, chords, steps };
}

export const TUTORIAL_SONGS: readonly TutorialSong[] = [
  {
    id: 'pop',
    name: 'Pop beat',
    bpm: 100,
    key: C_MAJOR,
    parts: [
      part(
        'Drums',
        'drums',
        0.7,
        eachBar([
          [0, 3],
          [0.5, 3],
          [1, 1],
          [2, 3],
          [2.5, 3],
          [3, 1],
        ]),
      ),
      part('Bass', 'bass', 0.8, bars([held(0, 5, 2), held(2, 3, 2)], [held(0, 7, 2), held(2, 4, 2)])),
      part(
        'Piano',
        'piano',
        0.9,
        bars(
          [
            [0, 12],
            [0.5, 12],
            [1, 14],
            [2, 14],
            [2.5, 14],
            [3, 12],
          ],
          [
            [0, 11],
            [0.5, 11],
            [1, 14],
            [2, 13],
            [2.5, 13],
            [3, 11],
          ],
        ),
      ),
      part(
        'Guitar',
        'guitar',
        0.55,
        bars(
          [
            [0, 5],
            [2, 3],
          ],
          [
            [0, 0],
            [2, 4],
          ],
        ),
        true,
      ),
      part('Strings', 'strings', 0.5, bars([held(0, 9, 2), held(2, 10, 2)], [held(0, 9, 2), held(2, 8, 2)])),
    ],
  },
  {
    id: 'rock',
    name: 'Guitar rock',
    bpm: 120,
    key: A_MINOR,
    parts: [
      part('Guitar', 'guitar', 0.8, bars(eighths([0, 0, 2, 0, 3, 0, 2, 0]), eighths([5, 5, 7, 5, 6, 6, 8, 6]))),
      part(
        'Drums',
        'drums',
        0.75,
        bars(
          [
            [0, 0],
            [1, 1],
            [2, 0],
            [2.5, 0],
            [3, 1],
          ],
          [
            [0, 0],
            [1, 1],
            [2, 0],
            [2.5, 0],
            [3, 1],
            [3.5, 1],
          ],
        ),
      ),
      part('Bass', 'bass', 0.8, bars([held(0, 0, 4)], [held(0, 5, 2), held(2, 6, 2)])),
      part('Piano', 'piano', 0.7, bars(quarters([7, 9, 11, 9]), quarters([5, 7, 6, 8]))),
      part('Strings', 'strings', 0.5, bars([held(0, 4, 4)], [held(0, 5, 2), held(2, 6, 2)])),
    ],
  },
  {
    id: 'ballad',
    name: 'Slow ballad',
    bpm: 80,
    key: C_MAJOR,
    parts: [
      part('Piano', 'piano', 0.9, bars(eighths([7, 9, 11, 9, 5, 7, 9, 7]), eighths([3, 5, 7, 5, 4, 6, 8, 6]))),
      part('Strings', 'strings', 0.5, bars([held(0, 9, 2), held(2, 9, 2)], [held(0, 10, 2), held(2, 8, 2)])),
      part('Bass', 'bass', 0.8, bars([held(0, 7, 2), held(2, 5, 2)], [held(0, 3, 2), held(2, 4, 2)])),
      part(
        'Drums',
        'drums',
        0.55,
        eachBar([
          [0, 3],
          [1, 5],
          [2, 3],
          [3, 5],
        ]),
      ),
      part(
        'Guitar',
        'guitar',
        0.5,
        bars(
          [
            [0, 0],
            [2, 5],
          ],
          [
            [0, 3],
            [2, 4],
          ],
        ),
        true,
      ),
    ],
  },
];

export function tutorialSong(songId: string): TutorialSong | null {
  return TUTORIAL_SONGS.find((song) => song.id === songId) ?? null;
}

export function songLoopMs(song: TutorialSong): number {
  return SONG_BARS * BEATS_PER_BAR * beatMs(song.bpm);
}

export function partNotes(song: TutorialSong, tutorialPart: TutorialPart): ComposerNote[] {
  const beat = beatMs(song.bpm);
  return tutorialPart.steps
    .map(([atBeat, pad, holdBeats], index): ComposerNote => {
      const note: ComposerNote = { id: index + 1, pad, atMs: atBeat * beat };
      const withHold = holdBeats === undefined ? note : { ...note, holdMs: holdBeats * beat };
      return tutorialPart.chords ? { ...withHold, chord: true } : withHold;
    })
    .sort((a, b) => a.atMs - b.atMs);
}
