import type { CanvasMatrix } from '../placement/placement-geometry';
import { clampUnit } from '../text/motion/easing';
import type { OverlayContext } from './overlay-paint';
import type { OverlayJob } from './overlay-piece';
import { overlayRow } from './overlay-rows';

export function overlayProgress(localMs: number, pieceMs: number): number {
  return pieceMs > 0 ? clampUnit(localMs / pieceMs) : 1;
}

export function overlayStateAt(job: OverlayJob, localMs: number, pieceMs: number): string {
  return overlayRow(job.kindId)?.state(overlayProgress(localMs, pieceMs), job.paint.words) ?? '';
}

export function drawOverlayAt(context: OverlayContext, job: OverlayJob, matrix: CanvasMatrix, localMs: number, pieceMs: number): void {
  const row = overlayRow(job.kindId);
  if (!row) return;
  context.save();
  context.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
  row.draw(context, job.box, overlayProgress(localMs, pieceMs), job.paint);
  context.restore();
}
