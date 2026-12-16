import { useMemo } from 'react';
import { EventListPanel, type ListedEvent } from '../host/event-list';
import { filmLengthMs } from '../model/film-length';
import { MS_PER_SECOND } from '../model/frames';
import { SheetFrame } from '../sheets/SheetFrame';
import type { SheetProps } from '../tools/SoundSheets';
import { applyOnce } from '../tools/tool-input';
import { EDITOR_EVENT_KINDS } from './editor-event-kinds';
import { filmBeatsMs } from './film-beats';
import { EVENT_LIST_FPS } from './listed-film';

const TEMPLATE_SPACE = 'film-editor';
const NO_ROWS: readonly ListedEvent[] = [];

export function EventsSheet({ input }: Readonly<SheetProps>): JSX.Element {
  const film = input.film;
  const beats = useMemo(() => filmBeatsMs(film).map((ms) => ms / MS_PER_SECOND), [film]);
  const view = { fps: EVENT_LIST_FPS, beats, playSeconds: input.playMs / MS_PER_SECOND, endSeconds: filmLengthMs(film) / MS_PER_SECOND };
  const onRows = (rows: readonly ListedEvent[]): void => {
    const { eventList: dropped, ...rest } = input.film;
    applyOnce(input, rows.length > 0 ? { ...rest, eventList: rows } : dropped ? rest : input.film);
  };
  return (
    <SheetFrame title="Events" testId="cutting-events-sheet" onKeep={input.onDone}>
      <EventListPanel kinds={EDITOR_EVENT_KINDS} rows={film.eventList ?? NO_ROWS} onRows={onRows} view={view} templateSpace={TEMPLATE_SPACE} newId={input.newId} />
    </SheetFrame>
  );
}
