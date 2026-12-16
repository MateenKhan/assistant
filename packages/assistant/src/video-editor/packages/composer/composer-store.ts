import { create } from 'zustand';
import {
  type ComposerMusic,
  type ComposerTrack,
  EMPTY_MUSIC,
  type FavouritePad,
  type MusicKey,
  type PadSample,
  retimedTrack,
  sampleKey,
  splitTrackAt,
  type TempoPreset,
  trimmedEnd,
  trimmedStart,
} from './composer-model';
import { favouriteSlotOf, withFavourite, withoutFavouriteAt } from './favourites';
import { type FadeEdge, withFadeMs, withFadesFitted } from './piece-fades';

export const useComposer = create<ComposerMusic>(() => EMPTY_MUSIC);

let made = 0;

export function freshId(prefix: string): string {
  made += 1;
  return `${prefix}-${Date.now().toString(36)}-${made}`;
}

export function addTrack(track: ComposerTrack): void {
  useComposer.setState((state) => ({ tracks: [...state.tracks, track] }));
}

export function changeTrack(id: string, change: (track: ComposerTrack) => ComposerTrack): void {
  useComposer.setState((state) => ({
    tracks: state.tracks.map((track) => (track.id === id ? change(track) : track)),
  }));
}

export function removeTrack(id: string): void {
  useComposer.setState((state) => ({
    tracks: state.tracks.filter((track) => track.id !== id),
  }));
}

export function setTrackTempo(id: string, bpm: number): void {
  changeTrack(id, (track) => retimedTrack(track, bpm));
}

export function setTrackFade(id: string, edge: FadeEdge, fadeMs: number): void {
  changeTrack(id, (track) => withFadeMs(track, edge, fadeMs));
}

export function setMusicKey(key: MusicKey): void {
  useComposer.setState({ key });
}

export function addTempo(bpm: number): TempoPreset {
  const preset: TempoPreset = { id: freshId('tempo'), name: `${bpm} bpm`, bpm };
  useComposer.setState((state) => ({ tempos: [...state.tempos, preset] }));
  return preset;
}

export function setPadSample(instrument: string, pad: number, sample: PadSample | null): void {
  useComposer.setState((state) => {
    const samples = { ...state.samples };
    if (sample) samples[sampleKey(instrument, pad)] = sample;
    else delete samples[sampleKey(instrument, pad)];
    return { samples };
  });
}

export function keepSound(fileId: string, data: string): void {
  useComposer.setState((state) => ({
    sounds: { ...state.sounds, [fileId]: data },
  }));
}

export function addCustomInstrument(): string {
  const id = freshId('custom');
  useComposer.setState((state) => ({
    customs: [...state.customs, { id, name: `My sounds ${state.customs.length + 1}` }],
  }));
  return id;
}

export type FavouriteToggle = 'added' | 'removed' | 'full';

export function toggleFavourite(pad: FavouritePad): FavouriteToggle {
  const favourites = useComposer.getState().favourites;
  const slot = favouriteSlotOf(favourites, pad);
  if (slot >= 0) {
    useComposer.setState({ favourites: withoutFavouriteAt(favourites, slot) });
    return 'removed';
  }
  const added = withFavourite(favourites, structuredClone(pad));
  if (!added) return 'full';
  useComposer.setState({ favourites: added });
  return 'added';
}

export function removeFavouriteAt(slot: number): void {
  const favourites = useComposer.getState().favourites;
  const next = withoutFavouriteAt(favourites, slot);
  if (next !== favourites) useComposer.setState({ favourites: next });
}

export function replaceMusic(music: ComposerMusic): void {
  useComposer.setState(music, true);
}

export function nextNoteId(track: ComposerTrack): number {
  return track.notes.reduce((top, note) => Math.max(top, note.id), 0) + 1;
}

export type TrimEdge = 'start' | 'end';

export type PieceTrimGrip = {
  readonly startMs: number;
  readonly lengthMs: number;
  readonly trimBy: (deltaMs: number) => void;
};

const TRIMMERS: Readonly<Record<TrimEdge, (track: ComposerTrack, deltaMs: number) => ComposerTrack>> = {
  start: trimmedStart,
  end: trimmedEnd,
};

export function trimGripOf(id: string, edge: TrimEdge): PieceTrimGrip | null {
  const pressed = useComposer.getState().tracks.find((one) => one.id === id);
  if (!pressed) return null;
  const trim = TRIMMERS[edge];
  return {
    startMs: pressed.startMs,
    lengthMs: pressed.lengthMs,
    trimBy: (deltaMs) => changeTrack(id, () => withFadesFitted(trim(pressed, deltaMs))),
  };
}

export type PieceSpan = {
  readonly startMs: number;
  readonly lengthMs: number;
  readonly rowId: string | undefined;
};

export function pieceSpan(id: string): PieceSpan | null {
  const piece = useComposer.getState().tracks.find((one) => one.id === id);
  return piece ? { startMs: piece.startMs, lengthMs: piece.lengthMs, rowId: piece.rowId } : null;
}

function onRow(track: ComposerTrack, rowId: string | undefined): ComposerTrack {
  const { rowId: _dropped, ...rest } = track;
  return rowId === undefined ? rest : { ...rest, rowId };
}

export function movePiece(id: string, rowId: string | undefined, startMs: number): void {
  changeTrack(id, (track) => ({ ...onRow(track, rowId), startMs: Math.max(0, startMs) }));
}

export function movePiecesOffRow(rowId: string, heirRowId: string | undefined): void {
  useComposer.setState((state) => ({
    tracks: state.tracks.map((track) => (track.rowId === rowId ? onRow(track, heirRowId) : track)),
  }));
}

export function splitTrack(id: string, atMs: number): string | null {
  const track = useComposer.getState().tracks.find((one) => one.id === id);
  const split = track ? splitTrackAt(track, atMs, freshId('track')) : null;
  if (!split) return null;
  const parts = split.map(withFadesFitted);
  useComposer.setState((state) => ({
    tracks: state.tracks.flatMap((one) => (one.id === id ? parts : [one])),
  }));
  return parts[1].id;
}
