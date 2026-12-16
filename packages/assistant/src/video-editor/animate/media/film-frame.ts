import { shapeOf } from '../legacy/cutting-room/plain/film-shapes';
import { useAnimateMedia } from './media-store';

export type FrameSize = { readonly width: number; readonly height: number };

export const ORIGINAL_FRAME: FrameSize = { width: 1920, height: 1080 };

type FrameChoice = Pick<ReturnType<typeof useAnimateMedia.getState>, 'shape' | 'custom'>;

export function chosenFrame(choice: FrameChoice = useAnimateMedia.getState()): FrameSize | null {
  return choice.custom ?? shapeOf(choice.shape).size;
}

export function filmFrameSize(choice: FrameChoice = useAnimateMedia.getState()): FrameSize {
  return chosenFrame(choice) ?? ORIGINAL_FRAME;
}

export function useChosenFrame(): FrameSize | null {
  const shape = useAnimateMedia((state) => state.shape);
  const custom = useAnimateMedia((state) => state.custom);
  return chosenFrame({ shape, custom });
}

export function useFilmFrameSize(): FrameSize {
  return useChosenFrame() ?? ORIGINAL_FRAME;
}
