import { textHost, textParts } from './host-port';
import { landTemplate } from './text-actions';
import { newTextId, textFilm, useAnimateText } from './text-store';

export function TemplatesBlock({ pieceId }: Readonly<{ pieceId: string }>): JSX.Element {
  const textTracks = useAnimateText((state) => state.textTracks);
  const eventList = useAnimateText((state) => state.eventList);
  const lengthMs = textHost().useLengthMs();
  const playMs = textHost().usePlayMs();
  const { TemplateShelf } = textParts();
  return (
    <TemplateShelf
      film={textFilm(textTracks, eventList, lengthMs)}
      playMs={playMs}
      pieceId={pieceId}
      onApply={landTemplate}
      newId={newTextId}
    />
  );
}
