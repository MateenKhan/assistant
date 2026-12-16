import { create } from 'zustand';

export type RecordPhase = 'idle' | 'count' | 'recording';

type ComposerUi = {
  readonly shown: boolean;
  readonly instrument: string;
  readonly selectedTrackId: string | null;
  readonly phase: RecordPhase;
  readonly jamming: boolean;
  readonly snap: boolean;
  readonly click: boolean;
  readonly countIn: boolean;
  readonly countLeft: number;
  readonly octave: number;
  readonly tempo: number;
  readonly editing: boolean;
  readonly favouriting: boolean;
  readonly padsToFront: number;
  readonly instrumentsAsked: number;
  readonly favouritesFullNotice: boolean;
  readonly editPad: number;
  readonly types: Readonly<Record<string, string>>;
  readonly fullScreen: boolean;
  readonly fullScreenFolded: boolean;
  readonly allNotes: boolean;
  readonly padLabels: boolean;
  readonly chords: boolean;
  readonly tutoring: boolean;
};

const DEFAULT_TEMPO = 100;

export const useComposerUi = create<ComposerUi>(() => ({
  shown: false,
  instrument: 'drums',
  selectedTrackId: null,
  phase: 'idle',
  jamming: false,
  snap: false,

  click: false,
  countIn: true,
  countLeft: 0,
  octave: 0,
  tempo: DEFAULT_TEMPO,
  editing: false,
  favouriting: false,
  padsToFront: 0,
  instrumentsAsked: 0,
  favouritesFullNotice: false,
  editPad: 0,
  types: {},
  fullScreen: false,
  fullScreenFolded: false,
  allNotes: false,
  padLabels: true,
  chords: false,
  tutoring: false,
}));

export function setAllNotes(on: boolean): void {
  useComposerUi.setState({ allNotes: on });
}

export function setChords(on: boolean): void {
  useComposerUi.setState({ chords: on });
}

export function setInstrumentType(instrument: string, type: string): void {
  useComposerUi.setState((state) => ({ types: { ...state.types, [instrument]: type } }));
}

export function patchComposerUi(patch: Partial<ComposerUi>): void {
  useComposerUi.setState(patch);
}

export function bringPadsToFront(): void {
  useComposerUi.setState((state) => ({ padsToFront: state.padsToFront + 1 }));
}

export function setFavouriting(on: boolean): void {
  useComposerUi.setState(
    on ? { favouriting: true, editing: false, favouritesFullNotice: false } : { favouriting: false, favouritesFullNotice: false },
  );
  if (on) bringPadsToFront();
}

export function setEditing(on: boolean): void {
  useComposerUi.setState(on ? { editing: true, favouriting: false, favouritesFullNotice: false } : { editing: false });
}

useComposerUi.subscribe((state, before) => {
  if (state.favouriting && state.phase !== 'idle' && before.phase === 'idle') setFavouriting(false);
});

export function showPads(instrument: string): void {
  useComposerUi.setState({ shown: true, instrument, editing: false });
}

export function pickFavourites(): void {
  setFavouriting(true);
  useComposerUi.setState((state) => ({ instrumentsAsked: state.instrumentsAsked + 1 }));
}

export function openSheetWhenInstrumentsAsked(open: () => void): () => void {
  return useComposerUi.subscribe((state, before) => {
    if (state.instrumentsAsked !== before.instrumentsAsked) open();
  });
}

export function closeSheetWhenPadsShow(close: () => void): () => void {
  return useComposerUi.subscribe((state, before) => {
    if (state.shown && (!before.shown || state.instrument !== before.instrument || state.padsToFront !== before.padsToFront)) close();
  });
}

export function hidePads(): void {
  useComposerUi.setState({ shown: false, editing: false });
}

export const PAD_KEYS = ['z', 'x', 'c', 'v', 'a', 's', 'd', 'f', 'q', 'w', 'e', 'r', '1', '2', '3', '4'] as const;

function typing(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
}

export function padKeyOf(event: KeyboardEvent): number {
  if (!useComposerUi.getState().shown || event.ctrlKey || event.metaKey || event.altKey || typing(event.target)) return -1;
  return PAD_KEYS.indexOf(event.key.toLowerCase() as (typeof PAD_KEYS)[number]);
}
