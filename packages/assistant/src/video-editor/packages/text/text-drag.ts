import type { Placement, Size } from './host-port';
import { type FrameOrigin, screenPlacementOf, textPlacementOf } from './text-box';
import type { TextGestureChange, TextGestures } from './text-gesture-port';

export type TextDrag = {
  readonly pieceId: string;
  readonly start: Placement;
  readonly placementAfter: (change: TextGestureChange) => Placement;
};

export function startTextDrag(pieceId: string, start: Placement, frame: Size, origin: FrameOrigin, apply: TextGestures['apply']): TextDrag {
  const screenStart = screenPlacementOf(start, frame, origin);
  return {
    pieceId,
    start,
    placementAfter: (change) => textPlacementOf(apply(screenStart, change), frame, origin),
  };
}
