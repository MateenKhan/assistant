import { NO_SLOT, type FrameCache } from './frame-cache';

export const SCRUB_SHOWING_ATTRIBUTE = 'data-showing';
export const SCRUB_SLOT_ATTRIBUTE = 'data-scrub-slot';

export interface ScrubCover {
  readonly src: string;
  readonly canvas: HTMLCanvasElement;
  shownSlot: number;
  showing: boolean;
}

export function newScrubCover(src: string, canvas: HTMLCanvasElement): ScrubCover {
  return { src, canvas, shownSlot: NO_SLOT, showing: false };
}

function setShowing(cover: ScrubCover, showing: boolean): void {
  if (cover.showing === showing) return;
  cover.showing = showing;
  cover.canvas.toggleAttribute(SCRUB_SHOWING_ATTRIBUTE, showing);
}

export function paintScrubCover<T extends CanvasImageSource & { readonly width: number; readonly height: number }>(cover: ScrubCover, cache: FrameCache<T>, seconds: number, scrubbing: boolean): void {
  if (!scrubbing) {
    setShowing(cover, false);
    return;
  }
  const slot = cache.nearestSlot(cover.src, seconds);
  const frame = slot === NO_SLOT ? null : cache.frameAt(cover.src, slot);
  if (!frame) {
    setShowing(cover, false);
    return;
  }
  if (slot !== cover.shownSlot) {
    const { canvas } = cover;
    if (canvas.width !== frame.width) canvas.width = frame.width;
    if (canvas.height !== frame.height) canvas.height = frame.height;
    canvas.getContext('2d')?.drawImage(frame, 0, 0);
    cover.shownSlot = slot;
    canvas.setAttribute(SCRUB_SLOT_ATTRIBUTE, String(slot));
  }
  setShowing(cover, true);
}
