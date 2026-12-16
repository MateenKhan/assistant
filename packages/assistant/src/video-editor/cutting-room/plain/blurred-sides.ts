import type { Context2d, Drawable, Surface } from '../export/draw-plan';
import type { PixelBox } from '../export/piece-box';
import type { CanvasMatrix } from '../placement/placement-geometry';
import { backdropMarginPx, blurredSidesFilter, coverRect } from './framing';

export function drawBlurredSides(surface: Surface, source: Drawable, box: PixelBox, matrix: CanvasMatrix): void {
  if (box.width <= 0 || box.height <= 0) return;
  const frame = { width: surface.width, height: surface.height };
  const context: Context2d = surface.context;
  const margin = backdropMarginPx(frame);
  const rect = coverRect(box, { width: frame.width + 2 * margin, height: frame.height + 2 * margin });
  context.save();
  context.filter = blurredSidesFilter(frame);
  context.drawImage(source, box.x, box.y, box.width, box.height, rect.x - margin, rect.y - margin, rect.width, rect.height);
  context.restore();
  context.save();
  context.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
  context.drawImage(source, box.x, box.y, box.width, box.height, box.x, box.y, box.width, box.height);
  context.restore();
}
