import { captionImageKey } from '../model/caption-turns';
import type { TextTrack } from '../model/text-piece';
import { FITTED_SCALE_PERCENT } from '../placement/placement';
import { containScale, type Size } from '../placement/placement-geometry';
import { NO_WORD } from '../text/caption-timing';
import { prepareTextDrawing, drawText, type TextDrawing } from '../text/draw';
import { FIRST_FONT, fontRow } from '../text/font-catalogue';
import { baseSizePx } from '../text/text-item';
import { blankCanvas } from './blank-canvas';
import type { JobText } from './film-job';
import { loadFilmFonts } from './film-fonts';
import { overlayJobOf } from '../overlays/overlay-piece';

const MIN_TEXT_PIXEL_RATIO = 1;
const MAX_TEXT_PIXEL_RATIO = 4;

function pixelRatio(scalePercent: number, size: Size, frame: Size): number {
  const ratio = Math.ceil((containScale(size, frame) * scalePercent) / FITTED_SCALE_PERCENT);
  return Number.isFinite(ratio) ? Math.min(MAX_TEXT_PIXEL_RATIO, Math.max(MIN_TEXT_PIXEL_RATIO, ratio)) : MIN_TEXT_PIXEL_RATIO;
}

export function highlightStates(drawing: TextDrawing): number[] {
  return [NO_WORD, ...(drawing.caption?.words.map((_, index) => index) ?? [])];
}

export async function textImages(textTracks: readonly TextTrack[], frame: Size): Promise<Record<string, JobText>> {
  await loadFilmFonts(textTracks);
  const [, measuring] = blankCanvas(1, 1);
  const images: Record<string, JobText> = {};
  for (const item of textTracks.flatMap((track) => track.items)) {
    const overlay = overlayJobOf(item);
    if (overlay) {
      images[item.id] = { overlay, width: overlay.box.width, height: overlay.box.height };
      continue;
    }
    const drawing = prepareTextDrawing(measuring, item.content, fontRow(item.content.fontId) ?? FIRST_FONT, baseSizePx(frame.height), frame.width);
    const size = { width: drawing.layout.width, height: drawing.layout.height };
    if (size.width <= 0 || size.height <= 0) continue;
    if (drawing.rich) {
      images[item.id] = { rich: drawing.rich, width: size.width, height: size.height };
      continue;
    }
    const ratio = pixelRatio(item.placement.scalePercent, size, frame);
    for (const highlight of highlightStates(drawing)) {
      const [canvas, context] = blankCanvas(Math.ceil(size.width * ratio), Math.ceil(size.height * ratio));
      drawText(context, drawing, { a: ratio, b: 0, c: 0, d: ratio, e: 0, f: 0 }, highlight);
      images[captionImageKey(item.id, highlight)] = { image: await createImageBitmap(canvas), width: size.width, height: size.height };
    }
  }
  return images;
}
