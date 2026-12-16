import { create } from 'zustand';
import { type Film, type ListedEvent, type Selected, type SheetInput, type TextTrack, textHost, textKit } from './host-port';
import { drawnTracks } from './motion/drawn-pieces';
import { restoredTextTracks } from './motion/saved-parts';

type TextState = {
  readonly textTracks: readonly TextTrack[];
  readonly eventList: readonly ListedEvent[];
  readonly selectedId: string | null;
};

export const useAnimateText = create<TextState>(() => ({
  textTracks: [],
  eventList: [],
  selectedId: null,
}));

let nextNumber = 0;

export function newTextId(): string {
  nextNumber += 1;
  return `animate-text-${Date.now().toString(36)}-${nextNumber}`;
}

export function textFilm(textTracks: readonly TextTrack[], eventList: readonly ListedEvent[], lengthMs: number): Film {
  return textKit().film(textTracks, eventList, lengthMs);
}

export function currentTextFilm(): Film {
  const { textTracks, eventList } = useAnimateText.getState();
  return textFilm(textTracks, eventList, textHost().lengthMs());
}

export function applyTextFilm(next: Film): void {
  const textTracks = next.textTracks.filter((track) => track.items.length > 0);
  const eventList = next.eventList ?? [];
  const now = useAnimateText.getState();
  const kit = textKit();
  if (kit.samePlainValue(now.textTracks, textTracks) && kit.samePlainValue(now.eventList, eventList)) return;
  useAnimateText.setState({ textTracks, eventList });
}

export function selectText(itemId: string | null): void {
  useAnimateText.setState({ selectedId: itemId });
}

export function selectedTextIn(film: Film, selectedId: string | null): Selected {
  return textKit().selectedIn(film, selectedId);
}

export function textInput(film: Film, selectedId: string | null, playMs: number): SheetInput {
  return textKit().sheetInput(film, selectedId, playMs, {
    onChange: applyTextFilm,
    onSelect: selectText,
    newId: newTextId,
  });
}

export function loadAnimateText(saved: unknown): void {
  const raw = typeof saved === 'object' && saved !== null ? (saved as Record<string, unknown>) : {};
  const kit = textKit();
  useAnimateText.setState({
    textTracks: restoredTextTracks(raw.textTracks),
    eventList: kit.restoredEventList(raw.eventList),
    selectedId: null,
  });
}

export type SavedText = {
  readonly textTracks: readonly TextTrack[];
  readonly eventList: readonly ListedEvent[];
};

export function savedAnimateText(): SavedText {
  const { textTracks, eventList } = useAnimateText.getState();
  return { textTracks, eventList };
}

export function drawnAnimateText(): SavedText {
  const { textTracks, eventList } = useAnimateText.getState();
  return { textTracks: drawnTracks(textTracks), eventList };
}
