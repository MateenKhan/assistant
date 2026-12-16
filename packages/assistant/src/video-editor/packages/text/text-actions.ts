import { type EventSettings, type Film, type ListedEvent, type NamedRow, textKit } from './host-port';
import { showToolsFor } from './show-text-tools';
import { applyTextFilm, currentTextFilm, newTextId, selectText, useAnimateText } from './text-store';

const MS_PER_SECOND = 1000;

function landAt(seconds: number, place: (film: Film, ms: number, pieceId: string) => Film): string | null {
  const film = currentTextFilm();
  const pieceId = newTextId();
  const next = place(film, Math.max(0, seconds) * MS_PER_SECOND, pieceId);
  if (next === film) return null;
  applyTextFilm(next);
  selectText(pieceId);
  const landed = textKit().selectedIn(next, pieceId);
  if (landed.kind === 'text') showToolsFor(landed.piece, 'now');
  return pieceId;
}

export function landTemplate(next: Film, firstId: string): void {
  applyTextFilm(next);
  selectText(firstId);
  const landed = textKit().selectedIn(next, firstId);
  if (landed.kind === 'text') showToolsFor(landed.piece, 'now');
}

export function addTextAt(seconds: number): string | null {
  return landAt(seconds, (film, ms, pieceId) => textKit().withTextAt(film, ms, pieceId, newTextId()));
}

export function addCaptionAt(seconds: number): string | null {
  return landAt(seconds, (film, ms, pieceId) => textKit().withCaptionAt(film, ms, pieceId, newTextId()));
}

export function addOverlayAt(row: NamedRow, seconds: number): string | null {
  return landAt(seconds, (film, ms, pieceId) => textKit().withOverlayAt(film, ms, row, pieceId, newTextId()));
}

export type LoopEventRow = {
  readonly id: string;
  readonly atSeconds: number;
  readonly kindId: string;
  readonly settings: EventSettings;
};

export function setLoopEvents(prefix: string, rows: readonly LoopEventRow[]): void {
  const { eventList } = useAnimateText.getState();
  const kept = eventList.filter((row) => !row.id.startsWith(prefix));
  if (kept.length === eventList.length && rows.length === 0) return;
  const made: ListedEvent[] = rows.map((row) => ({ ...row, repeat: textKit().noRepeat }));
  applyTextFilm({ ...currentTextFilm(), eventList: [...kept, ...made] });
}

export function addEventAt(kind: { readonly id: string; readonly defaults: EventSettings }, seconds: number): string {
  const id = newTextId();
  const { eventList } = useAnimateText.getState();
  const row: ListedEvent = {
    id,
    atSeconds: Math.max(0, seconds),
    kindId: kind.id,
    settings: kind.defaults,
    repeat: textKit().noRepeat,
  };
  applyTextFilm({ ...currentTextFilm(), eventList: [...eventList, row] });
  return id;
}
