import { inOutCubic, outBack, outCubic } from '../text/motion/easing';
import { arrowHead, fittedPill, FULL_TURN, HALF, linesOf, percentOf, phase, pill, QUARTER_TURN, scaledAbout, withAlpha, type OverlayBox, type OverlayContext, type OverlayPaint } from './overlay-paint';

const CALLOUT = { tailX: 0.06, tailY: 0.9, bendX: 0.12, bendY: 0.3, tipX: 0.46, tipY: 0.3, labelX: 0.74, labelY: 0.3, labelWidth: 0.5, lineShare: 0.022, headShare: 0.09, textShare: 0.16, drawnBy: 0.35, labelFrom: 0.35, labelBy: 0.55, samples: 32 } as const;
const CIRCLE = { centreY: 0.42, radiusShare: 0.36, lineShare: 0.045, overshoot: 1.08, drawnBy: 0.4, labelY: 0.9, textShare: 0.08, labelFrom: 0.35, labelBy: 0.55 } as const;
const SIZE = { lineY: 0.68, reach: 0.46, lineShare: 0.04, headShare: 0.22, tickShare: 0.32, textY: 0.26, textShare: 0.2, drawnBy: 0.4, ticksFrom: 0.35, ticksBy: 0.45, labelFrom: 0.3, labelBy: 0.5 } as const;
const DIVIDER = { from: 0.15, travel: 0.7, movesFrom: 0.05, movesBy: 0.95, lineShare: 0.006, handleShare: 0.045, chevronShare: 0.036, chevronInset: 0.009, labelsBy: 0.15, labelY: 0.08, labelInset: 0.12, textShare: 0.045 } as const;
const CORNERS = { startInset: 0.32, endInset: 0.05, armShare: 0.16, lineShare: 0.014, drawnBy: 0.4, labelY: 0.88, textShare: 0.06, labelFrom: 0.35, labelBy: 0.55 } as const;

const SIDES = [-1, 1] as const;

function quadraticAt(t: number, from: number, bend: number, to: number): number {
  const u = 1 - t;
  return u * u * from + 2 * u * t * bend + t * t * to;
}

function calloutParts(progress: number): { drawn: number; shown: number } {
  return { drawn: outCubic(phase(progress, 0, CALLOUT.drawnBy)), shown: phase(progress, CALLOUT.labelFrom, CALLOUT.labelBy) };
}

export function drawCalloutArrow(context: OverlayContext, box: OverlayBox, progress: number, paint: OverlayPaint): void {
  const { drawn, shown } = calloutParts(progress);
  const short = Math.min(box.width, box.height);
  const point = (t: number) => ({
    x: quadraticAt(t, CALLOUT.tailX, CALLOUT.bendX, CALLOUT.tipX) * box.width,
    y: quadraticAt(t, CALLOUT.tailY, CALLOUT.bendY, CALLOUT.tipY) * box.height,
  });
  if (drawn > 0) {
    context.beginPath();
    const start = point(0);
    context.moveTo(start.x, start.y);
    const steps = Math.max(1, Math.ceil(CALLOUT.samples * drawn));
    for (let step = 1; step <= steps; step += 1) {
      const at = point((drawn * step) / steps);
      context.lineTo(at.x, at.y);
    }
    context.strokeStyle = paint.accent;
    context.lineWidth = CALLOUT.lineShare * short;
    context.lineCap = 'round';
    context.stroke();
    const tip = point(drawn);
    const before = point(Math.max(0, drawn - 1 / CALLOUT.samples));
    arrowHead(context, tip.x, tip.y, Math.atan2(tip.y - before.y, tip.x - before.x), CALLOUT.headShare * short, paint.accent);
  }
  const labelX = CALLOUT.labelX * box.width;
  const labelY = CALLOUT.labelY * box.height;
  withAlpha(context, shown, () => scaledAbout(context, labelX, labelY, outBack(shown), () => fittedPill(context, paint.words, labelX, labelY, CALLOUT.textShare * box.height, CALLOUT.labelWidth * box.width, paint)));
}

export function calloutArrowState(progress: number): string {
  const { drawn, shown } = calloutParts(progress);
  return `arrow ${percentOf(drawn)}%, label ${percentOf(shown)}%`;
}

function ringShare(progress: number): number {
  return outCubic(phase(progress, 0, CIRCLE.drawnBy));
}

export function drawCircleHighlight(context: OverlayContext, box: OverlayBox, progress: number, paint: OverlayPaint): void {
  const short = Math.min(box.width, box.height);
  const ring = ringShare(progress);
  const shown = phase(progress, CIRCLE.labelFrom, CIRCLE.labelBy);
  if (ring > 0) {
    context.beginPath();
    context.arc(box.width * HALF, box.height * CIRCLE.centreY, short * CIRCLE.radiusShare, -QUARTER_TURN, -QUARTER_TURN + FULL_TURN * CIRCLE.overshoot * ring);
    context.strokeStyle = paint.accent;
    context.lineWidth = short * CIRCLE.lineShare;
    context.lineCap = 'round';
    context.stroke();
  }
  const labelY = box.height * CIRCLE.labelY;
  withAlpha(context, shown, () => fittedPill(context, paint.words, box.width * HALF, labelY, short * CIRCLE.textShare, box.width, paint));
}

export function circleHighlightState(progress: number): string {
  return `ring ${percentOf(ringShare(progress))}%, label ${percentOf(phase(progress, CIRCLE.labelFrom, CIRCLE.labelBy))}%`;
}

export function drawSizeLabel(context: OverlayContext, box: OverlayBox, progress: number, paint: OverlayPaint): void {
  const spread = outCubic(phase(progress, 0, SIZE.drawnBy));
  const centreX = box.width * HALF;
  const lineY = box.height * SIZE.lineY;
  const half = box.width * SIZE.reach * spread;
  const head = box.height * SIZE.headShare;
  if (spread > 0) {
    context.beginPath();
    context.moveTo(centreX - half, lineY);
    context.lineTo(centreX + half, lineY);
    context.strokeStyle = paint.accent;
    context.lineWidth = box.height * SIZE.lineShare;
    context.stroke();
    for (const side of SIDES) arrowHead(context, centreX + side * half, lineY, side > 0 ? 0 : Math.PI, head, paint.accent);
  }
  withAlpha(context, phase(progress, SIZE.ticksFrom, SIZE.ticksBy), () => {
    const tick = box.height * SIZE.tickShare;
    context.beginPath();
    for (const side of SIDES) {
      context.moveTo(centreX + side * box.width * SIZE.reach, lineY - tick);
      context.lineTo(centreX + side * box.width * SIZE.reach, lineY + tick);
    }
    context.strokeStyle = paint.accent;
    context.lineWidth = box.height * SIZE.lineShare;
    context.stroke();
  });
  withAlpha(context, phase(progress, SIZE.labelFrom, SIZE.labelBy), () => fittedPill(context, paint.words, centreX, box.height * SIZE.textY, box.height * SIZE.textShare, box.width * SIZE.reach * 2, paint));
}

export function sizeLabelState(progress: number): string {
  return `arrows ${percentOf(outCubic(phase(progress, 0, SIZE.drawnBy)))}%, label ${percentOf(phase(progress, SIZE.labelFrom, SIZE.labelBy))}%`;
}

function dividerShare(progress: number): number {
  return DIVIDER.from + DIVIDER.travel * inOutCubic(phase(progress, DIVIDER.movesFrom, DIVIDER.movesBy));
}

export function drawBeforeAfter(context: OverlayContext, box: OverlayBox, progress: number, paint: OverlayPaint): void {
  const short = Math.min(box.width, box.height);
  const x = box.width * dividerShare(progress);
  context.fillStyle = paint.accent;
  context.fillRect(x - (short * DIVIDER.lineShare) / 2, 0, short * DIVIDER.lineShare, box.height);
  const handle = short * DIVIDER.handleShare;
  context.beginPath();
  context.arc(x, box.height * HALF, handle, 0, FULL_TURN);
  context.fill();
  const chevron = short * DIVIDER.chevronShare;
  for (const side of SIDES) arrowHead(context, x + side * (handle - short * DIVIDER.chevronInset), box.height * HALF, side > 0 ? 0 : Math.PI, chevron, paint.ink);
  const [left = '', right = ''] = linesOf(paint.words);
  const labelY = box.height * DIVIDER.labelY;
  withAlpha(context, phase(progress, 0, DIVIDER.labelsBy), () => {
    pill(context, left, box.width * DIVIDER.labelInset, labelY, short * DIVIDER.textShare, paint);
    pill(context, right, box.width * (1 - DIVIDER.labelInset), labelY, short * DIVIDER.textShare, paint);
  });
}

export function beforeAfterState(progress: number): string {
  return `divider ${percentOf(dividerShare(progress))}%`;
}

function cornerShare(progress: number): number {
  return outBack(phase(progress, 0, CORNERS.drawnBy));
}

export function drawCornerFrame(context: OverlayContext, box: OverlayBox, progress: number, paint: OverlayPaint): void {
  const short = Math.min(box.width, box.height);
  const drawn = cornerShare(progress);
  if (drawn > 0) {
    const inset = CORNERS.startInset + (CORNERS.endInset - CORNERS.startInset) * drawn;
    const arm = short * CORNERS.armShare * Math.min(1, drawn);
    context.beginPath();
    for (const sideX of SIDES) {
      for (const sideY of SIDES) {
        const x = box.width * HALF + sideX * box.width * (HALF - inset);
        const y = box.height * HALF + sideY * box.height * (HALF - inset);
        context.moveTo(x - sideX * arm, y);
        context.lineTo(x, y);
        context.lineTo(x, y - sideY * arm);
      }
    }
    context.strokeStyle = paint.accent;
    context.lineWidth = short * CORNERS.lineShare;
    context.lineCap = 'square';
    context.stroke();
  }
  withAlpha(context, phase(progress, CORNERS.labelFrom, CORNERS.labelBy), () => fittedPill(context, paint.words, box.width * HALF, box.height * CORNERS.labelY, short * CORNERS.textShare, box.width * HALF, paint));
}

export function cornerFrameState(progress: number): string {
  return `corners ${percentOf(phase(progress, 0, CORNERS.drawnBy))}%, label ${percentOf(phase(progress, CORNERS.labelFrom, CORNERS.labelBy))}%`;
}
