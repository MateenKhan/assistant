import { applyVignetteToPixels } from '../effects/vignette';
import { applyColorMatrix } from '../look/pixels';
import type { CanvasMatrix } from '../placement/placement-geometry';
import { FULL_OPACITY } from '../model/piece-keyframes';
import { drawRich } from '../text/draw-rich';
import { drawOverlayAt } from '../overlays/draw-overlay';
import { drawBlurredSides } from '../plain/blurred-sides';
import type { JobText } from './film-job';
import type { DrawStep, PictureStep, TextStep } from './frame-plan';

export type Context2d = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
export type Drawable = OffscreenCanvas | HTMLCanvasElement | ImageBitmap;
export type Surface = { readonly context: Context2d; readonly width: number; readonly height: number };

export type MaterialBlend = { readonly sides: () => readonly [Surface, Surface]; readonly into: (target: Surface, from: Surface, to: Surface) => void };

export type FrameMaterial = { readonly pictures: readonly (Drawable | null)[]; readonly texts: Readonly<Record<string, JobText>>; readonly scratch: () => Surface; readonly background?: string | null; readonly blend?: MaterialBlend };

const BLEND_SIDES = 2;

function drawAt(context: Context2d, source: Drawable, matrix: CanvasMatrix, neutral: boolean, width: number, height: number): void {
  if (neutral) {
    context.drawImage(source, 0, 0, width, height);
    return;
  }
  context.save();
  context.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
  context.drawImage(source, 0, 0, width, height);
  context.restore();
}

function coloured(step: PictureStep, source: Drawable, scratch: Surface): Drawable {
  const { context, width, height } = scratch;
  const { box } = step;
  context.clearRect(0, 0, width, height);
  context.drawImage(source, 0, 0, width, height);
  const image = context.getImageData(box.x, box.y, box.width, box.height);
  if (step.colour) applyColorMatrix(step.colour, image.data);
  if (step.vignette !== null) applyVignetteToPixels(image.data, box.width, box.height, step.vignette);
  context.putImageData(image, box.x, box.y);
  return context.canvas;
}

function drawPicture(surface: Surface, step: PictureStep, source: Drawable, material: FrameMaterial): void {
  const needsColour = step.colour !== null || step.vignette !== null;
  const drawn = needsColour ? coloured(step, source, material.scratch()) : source;
  surface.context.globalAlpha = step.opacity;
  if (step.fit === 'blur') drawBlurredSides(surface, drawn, step.box, step.matrix);
  else drawAt(surface.context, drawn, step.matrix, step.neutral, surface.width, surface.height);
  surface.context.globalAlpha = FULL_OPACITY;
}

function drawTextStep(surface: Surface, step: TextStep, text: JobText | undefined): void {
  if (text?.rich) drawRich(surface.context, text.rich, step.matrix, step.localMs, step.pieceMs);
  else if (text?.overlay) drawOverlayAt(surface.context, text.overlay, step.matrix, step.localMs, step.pieceMs);
  else if (text?.image) drawAt(surface.context, text.image, step.matrix, false, step.width, step.height);
}

function holdsLastFrame(steps: readonly DrawStep[], pictures: readonly (Drawable | null)[]): boolean {
  const shown = steps.filter((step): step is PictureStep => step.kind === 'picture');
  return shown.length > 0 && pictures.every((picture) => picture === null) && shown.some((step) => step.source.kind === 'take');
}

export function drawFrame(surface: Surface, steps: readonly DrawStep[], material: FrameMaterial): void {
  if (holdsLastFrame(steps, material.pictures)) return;
  surface.context.clearRect(0, 0, surface.width, surface.height);
  if (material.background) {
    surface.context.fillStyle = material.background;
    surface.context.fillRect(0, 0, surface.width, surface.height);
  }
  let pictureIndex = 0;
  for (const step of steps) {
    if (step.kind === 'text') {
      drawTextStep(surface, step, material.texts[step.textId]);
      continue;
    }
    const source = material.pictures[pictureIndex];
    const sides = material.blend && pictureIndex < BLEND_SIDES ? material.blend.sides() : null;
    const target = sides ? sides[pictureIndex] : surface;
    pictureIndex += 1;
    if (sides) target.context.clearRect(0, 0, target.width, target.height);
    if (source) drawPicture(target, step, source, material);
    if (sides && pictureIndex === BLEND_SIDES) material.blend?.into(surface, sides[0], sides[1]);
  }
}
