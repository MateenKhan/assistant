import { useAnimate } from '../animate-store';
import { type Edit, EMPTY_EDIT } from '../legacy/cutting-room/model/timeline';
import { type Selected, selectedIn } from '../legacy/cutting-room/tools/selected';
import { NOTHING_SELECTED, type ToolsInput } from '../legacy/cutting-room/tools/tool-input';
import { selectAudioClip, selectedAudioClip, useAnimateAudio } from '../rows/audio-store';

let nextPieceId = 0;

function soundFilm(): Edit {
  return { ...EMPTY_EDIT, audio: useAnimateAudio.getState().clips };
}

export function writeSoundFilm(next: Edit): void {
  useAnimateAudio.setState({ clips: next.audio });
}

function nothing(): void {
  return undefined;
}

export type SoundSheet = {
  readonly input: ToolsInput;
  readonly selected: Selected;
};

export function soundSheetNow(): SoundSheet {
  const film = soundFilm();
  const clip = selectedAudioClip(useAnimateAudio.getState());
  const selection = clip ? { kind: 'music' as const, itemId: clip.id } : NOTHING_SELECTED;
  const input: ToolsInput = {
    selection,
    film,
    playMs: useAnimate.getState().playMs,
    onChange: writeSoundFilm,
    onDone: nothing,
    onSelect: (next) => selectAudioClip(next.kind === 'music' ? next.itemId : null),
    newId: () => {
      nextPieceId += 1;
      return `animate-sound-${Date.now().toString(36)}-${nextPieceId}`;
    },
    onAddFromDevice: nothing,
    onAddMusic: nothing,
  };
  return { input, selected: selectedIn(film, selection) };
}
