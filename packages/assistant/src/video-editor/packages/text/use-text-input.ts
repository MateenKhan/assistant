import { useMemo } from 'react';
import { type Selected, type SheetInput, textHost } from './host-port';
import { selectedTextIn, textFilm, textInput, useAnimateText } from './text-store';

export type TextInput = {
  readonly input: SheetInput;
  readonly selected: Selected;
  readonly close: () => void;
};

export function useTextInput(): TextInput {
  const textTracks = useAnimateText((state) => state.textTracks);
  const eventList = useAnimateText((state) => state.eventList);
  const selectedId = useAnimateText((state) => state.selectedId);
  const lengthMs = textHost().useLengthMs();
  const playMs = textHost().usePlayMs();
  return useMemo(() => {
    const film = textFilm(textTracks, eventList, lengthMs);
    return {
      input: textInput(film, selectedId, playMs),
      selected: selectedTextIn(film, selectedId),
      close: () => undefined,
    };
  }, [textTracks, eventList, lengthMs, selectedId, playMs]);
}
