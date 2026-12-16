import { fittedBox, fullFrameBox, type PixelBox } from '../export/piece-box';
import type { PictureOnScreen } from '../model/on-screen';
import { clipDurationMs } from '../model/timeline';
import type { Placement } from '../placement/placement';
import type { Size } from '../placement/placement-geometry';
import { framingOf } from './framed-pieces';
import { fitOf, shownSize, zoomedPlacement, type FitMode } from './framing';

export type FramedPicture = { readonly placement: Placement; readonly fit: FitMode; readonly box: PixelBox };

export function framedPicture(picture: PictureOnScreen, frame: Size, natural: Size | undefined): FramedPicture {
  const framing = framingOf(picture.clip);
  const fit = fitOf(framing);
  const box = fit === 'fill' ? fullFrameBox(frame) : fittedBox(natural, frame);
  if (!natural || !framing.slowZoom) return { placement: picture.placement, fit, box };
  const placement = zoomedPlacement(picture.placement, framing.slowZoom, shownSize(natural, frame, fit), frame, picture.localMs, clipDurationMs(picture.clip));
  return { placement, fit, box };
}
