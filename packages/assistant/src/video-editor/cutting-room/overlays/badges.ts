import { outBack, outBounce, outCubic } from '../text/motion/easing';
import { centredText, fittedPill, fittedSize, fontOf, FULL_TURN, HALF, linesOf, percentOf, phase, pill, pillPad, pillWidth, QUARTER_TURN, roundedRect, scaledAbout, withAlpha, type OverlayBox, type OverlayContext, type OverlayPaint } from './overlay-paint';

const TAG = { swingStartRadians: -0.6, swungBy: 0.4, shownBy: 0.1, holeX: 0.1, tipX: 0.02, bodyX: 0.16, endX: 0.97, topY: 0.12, radiusShare: 0.12, holeShare: 0.07, textShare: 0.4, textX: 0.57, textWidth: 0.72 } as const;
const BAR = { trackTop: 0.58, trackHeight: 0.3, trackAlpha: 0.35, textY: 0.25, textShare: 0.28 } as const;
const COUNT = { first: 3, most: 9, discShare: 0.42, discAlpha: 0.9, ringShare: 0.47, lineShare: 0.04, digitShare: 0.5, popGrow: 0.3, poppedBy: 0.3 } as const;
const BUTTON = { risenBy: 0.3, shownBy: 0.15, dropShare: 0.6, pressFrom: 0.45, pressBy: 0.55, pressedAt: 0.5, pressDip: 0.08, widthShare: 0.9, heightShare: 0.7, lineShare: 0.04, textShare: 0.34, tickShare: 0.16, tickGap: 0.6 } as const;
const PIN = { x: 0.14, headY: 0.36, headShare: 0.24, pointY: 0.94, holeShare: 0.42, droppedBy: 0.35, labelFrom: 0.35, labelBy: 0.55, labelGap: 0.06, textShare: 0.2 } as const;
const STING = { drawnBy: 0.35, fillFrom: 0.35, fillBy: 0.45, wordsFrom: 0.4, wordsBy: 0.6, inset: 0.06, radiusShare: 0.12, lineShare: 0.03, textShare: 0.24 } as const;
const LIST = { most: 6, from: 0.08, spanShare: 0.55, eachShare: 0.15, slideShare: 0.12, textShare: 0.42, dotShare: 0.18, dotX: 0.06, textX: 0.14, textWidth: 0.84 } as const;

const TICK_POINTS = [
  [-1, 0],
  [-0.35, 0.65],
  [1, -0.7],
] as const;

function tagSwing(progress: number): number {
  return outBack(phase(progress, 0, TAG.swungBy));
}

export function drawPriceTag(context: OverlayContext, box: OverlayBox, progress: number, paint: OverlayPaint): void {
  const swing = tagSwing(progress);
  const pivotX = box.width * TAG.holeX;
  const pivotY = box.height * HALF;
  withAlpha(context, phase(progress, 0, TAG.shownBy), () => {
    context.save();
    context.translate(pivotX, pivotY);
    context.rotate(TAG.swingStartRadians * (1 - swing));
    context.translate(-pivotX, -pivotY);
    const top = box.height * TAG.topY;
    const bottom = box.height * (1 - TAG.topY);
    const end = box.width * TAG.endX;
    const radius = box.height * TAG.radiusShare;
    context.beginPath();
    context.moveTo(box.width * TAG.tipX, pivotY);
    context.lineTo(box.width * TAG.bodyX, top);
    context.lineTo(end - radius, top);
    context.arcTo(end, top, end, top + radius, radius);
    context.lineTo(end, bottom - radius);
    context.arcTo(end, bottom, end - radius, bottom, radius);
    context.lineTo(box.width * TAG.bodyX, bottom);
    context.closePath();
    context.fillStyle = paint.accent;
    context.fill();
    context.beginPath();
    context.arc(pivotX, pivotY, box.height * TAG.holeShare, 0, FULL_TURN);
    context.fillStyle = paint.ink;
    context.fill();
    const text = linesOf(paint.words).join(' ');
    centredText(context, text, box.width * TAG.textX, pivotY, fittedSize(context, text, box.height * TAG.textShare, box.width * TAG.textWidth, paint.family), paint.family, paint.ink);
    context.restore();
  });
}

export function priceTagState(progress: number): string {
  return `swung ${percentOf(phase(progress, 0, TAG.swungBy))}%`;
}

export function drawProgressBar(context: OverlayContext, box: OverlayBox, progress: number, paint: OverlayPaint): void {
  const top = box.height * BAR.trackTop;
  const height = box.height * BAR.trackHeight;
  withAlpha(context, BAR.trackAlpha, () => {
    roundedRect(context, 0, top, box.width, height, height / 2);
    context.fillStyle = paint.ink;
    context.fill();
  });
  const filled = box.width * Math.min(1, Math.max(0, progress));
  if (filled > 0) {
    roundedRect(context, 0, top, Math.max(filled, height), height, height / 2);
    context.save();
    context.clip();
    context.fillStyle = paint.accent;
    context.fillRect(0, top, filled, height);
    context.restore();
  }
  const text = linesOf(paint.words).join(' ');
  if (text.length === 0) return;
  const size = fittedSize(context, text, box.height * BAR.textShare, box.width, paint.family);
  context.font = fontOf(size, paint.family);
  context.textAlign = 'left';
  context.textBaseline = 'middle';
  context.fillStyle = paint.accent;
  context.fillText(text, 0, box.height * BAR.textY);
}

export function progressBarState(progress: number): string {
  return `filled ${percentOf(progress)}%`;
}

export function countFrom(words: string): number {
  const count = Number.parseInt(words.trim(), 10);
  return Number.isInteger(count) && count >= 1 && count <= COUNT.most ? count : COUNT.first;
}

function countMoment(progress: number, words: string): { digit: number; local: number } {
  const count = countFrom(words);
  const clamped = Math.min(1, Math.max(0, progress));
  const step = Math.min(count - 1, Math.floor(clamped * count));
  return { digit: count - step, local: clamped * count - step };
}

export function drawCountdown(context: OverlayContext, box: OverlayBox, progress: number, paint: OverlayPaint): void {
  const short = Math.min(box.width, box.height);
  const { digit, local } = countMoment(progress, paint.words);
  const centreX = box.width * HALF;
  const centreY = box.height * HALF;
  withAlpha(context, COUNT.discAlpha, () => {
    context.beginPath();
    context.arc(centreX, centreY, short * COUNT.discShare, 0, FULL_TURN);
    context.fillStyle = paint.accent;
    context.fill();
  });
  context.beginPath();
  context.arc(centreX, centreY, short * COUNT.ringShare, -QUARTER_TURN, -QUARTER_TURN + FULL_TURN * (1 - local));
  context.strokeStyle = paint.accent;
  context.lineWidth = short * COUNT.lineShare;
  context.stroke();
  const pop = 1 + COUNT.popGrow * (1 - outCubic(phase(local, 0, COUNT.poppedBy)));
  scaledAbout(context, centreX, centreY, pop, () => centredText(context, String(digit), centreX, centreY, short * COUNT.digitShare, paint.family, paint.ink));
}

export function countdownState(progress: number, words: string): string {
  return `shows ${countMoment(progress, words).digit}`;
}

function isPressed(progress: number): boolean {
  return progress >= BUTTON.pressedAt;
}

export function drawFollowButton(context: OverlayContext, box: OverlayBox, progress: number, paint: OverlayPaint): void {
  const risen = outBack(phase(progress, 0, BUTTON.risenBy));
  const dip = 1 - BUTTON.pressDip * Math.sin(Math.PI * phase(progress, BUTTON.pressFrom, BUTTON.pressBy));
  const width = box.width * BUTTON.widthShare;
  const height = box.height * BUTTON.heightShare;
  const centreX = box.width * HALF;
  const centreY = box.height * HALF + (1 - risen) * box.height * BUTTON.dropShare;
  const pressed = isPressed(progress);
  const text = linesOf(paint.words).join(' ');
  withAlpha(context, phase(progress, 0, BUTTON.shownBy), () =>
    scaledAbout(context, centreX, centreY, dip, () => {
      roundedRect(context, centreX - width / 2, centreY - height / 2, width, height, height / 2);
      if (pressed) {
        context.fillStyle = paint.accent;
        context.fill();
      } else {
        context.strokeStyle = paint.accent;
        context.lineWidth = box.height * BUTTON.lineShare;
        context.stroke();
      }
      const size = fittedSize(context, text, box.height * BUTTON.textShare, width * BUTTON.widthShare, paint.family);
      centredText(context, text, centreX, centreY, size, paint.family, pressed ? paint.ink : paint.accent);
      if (!pressed) return;
      const tick = box.height * BUTTON.tickShare;
      context.font = fontOf(size, paint.family);
      const tickX = centreX - context.measureText(text).width / 2 - tick * (1 + BUTTON.tickGap);
      context.beginPath();
      TICK_POINTS.forEach(([x, y], index) => (index === 0 ? context.moveTo(tickX + x * tick, centreY + y * tick) : context.lineTo(tickX + x * tick, centreY + y * tick)));
      context.strokeStyle = paint.ink;
      context.lineWidth = box.height * BUTTON.lineShare;
      context.stroke();
    }),
  );
}

export function followButtonState(progress: number): string {
  return isPressed(progress) ? 'pressed' : `rising ${percentOf(phase(progress, 0, BUTTON.risenBy))}%`;
}

export function drawLocationPin(context: OverlayContext, box: OverlayBox, progress: number, paint: OverlayPaint): void {
  const dropped = outBounce(phase(progress, 0, PIN.droppedBy));
  const shift = -(1 - dropped) * box.height;
  const x = box.width * PIN.x;
  const headY = box.height * PIN.headY + shift;
  const head = box.height * PIN.headShare;
  context.beginPath();
  context.arc(x, headY, head, Math.PI, 0);
  context.lineTo(x, box.height * PIN.pointY + shift);
  context.closePath();
  context.fillStyle = paint.accent;
  context.fill();
  context.beginPath();
  context.arc(x, headY, head * PIN.holeShare, 0, FULL_TURN);
  context.fillStyle = paint.ink;
  context.fill();
  const reveal = outCubic(phase(progress, PIN.labelFrom, PIN.labelBy));
  if (reveal <= 0) return;
  const left = x + head + box.width * PIN.labelGap;
  const text = linesOf(paint.words).join(' ');
  const sizeUnits = box.height * PIN.textShare;
  const size = fittedSize(context, text, sizeUnits, box.width - left - pillPad(sizeUnits), paint.family);
  const width = Math.min(box.width - left, pillWidth(context, text, size, paint.family));
  context.save();
  context.beginPath();
  context.rect(left, 0, width * reveal, box.height);
  context.clip();
  pill(context, text, left + width / 2, box.height * PIN.headY, size, paint);
  context.restore();
}

export function locationPinState(progress: number): string {
  return `dropped ${percentOf(phase(progress, 0, PIN.droppedBy))}%, name ${percentOf(phase(progress, PIN.labelFrom, PIN.labelBy))}%`;
}

export function drawLogoSting(context: OverlayContext, box: OverlayBox, progress: number, paint: OverlayPaint): void {
  const short = Math.min(box.width, box.height);
  const inset = short * STING.inset;
  const width = box.width - 2 * inset;
  const height = box.height - 2 * inset;
  const radius = short * STING.radiusShare;
  const traced = outCubic(phase(progress, 0, STING.drawnBy));
  const around = 2 * (width + height);
  roundedRect(context, inset, inset, width, height, radius);
  withAlpha(context, phase(progress, STING.fillFrom, STING.fillBy), () => {
    context.fillStyle = paint.accent;
    context.fill();
  });
  if (traced > 0) {
    context.save();
    context.setLineDash([around * traced, around]);
    context.strokeStyle = paint.accent;
    context.lineWidth = short * STING.lineShare;
    context.stroke();
    context.restore();
  }
  const grown = phase(progress, STING.wordsFrom, STING.wordsBy);
  const text = linesOf(paint.words).join(' ');
  withAlpha(context, grown, () =>
    scaledAbout(context, box.width * HALF, box.height * HALF, outBack(grown), () => centredText(context, text, box.width * HALF, box.height * HALF, fittedSize(context, text, box.height * STING.textShare, width - 2 * inset, paint.family), paint.family, paint.ink)),
  );
}

export function logoStingState(progress: number): string {
  return `traced ${percentOf(phase(progress, 0, STING.drawnBy))}%, name ${percentOf(phase(progress, STING.wordsFrom, STING.wordsBy))}%`;
}

function listLines(words: string): string[] {
  return linesOf(words).slice(0, LIST.most);
}

function lineShown(progress: number, index: number, count: number): number {
  const start = LIST.from + (count > 1 ? (LIST.spanShare * index) / (count - 1) : 0);
  return outCubic(phase(progress, start, start + LIST.eachShare));
}

export function drawBulletList(context: OverlayContext, box: OverlayBox, progress: number, paint: OverlayPaint): void {
  const lines = listLines(paint.words);
  if (lines.length === 0) return;
  const rowHeight = box.height / LIST.most;
  lines.forEach((line, index) => {
    const shown = lineShown(progress, index, lines.length);
    const centreY = rowHeight * (index + HALF);
    withAlpha(context, shown, () => {
      context.save();
      context.translate(-(1 - shown) * box.width * LIST.slideShare, 0);
      context.beginPath();
      context.arc(box.width * LIST.dotX, centreY, rowHeight * LIST.dotShare, 0, FULL_TURN);
      context.fillStyle = paint.accent;
      context.fill();
      const size = fittedSize(context, line, rowHeight * LIST.textShare, box.width * LIST.textWidth, paint.family);
      const width = Math.min(box.width * LIST.textWidth, pillWidth(context, line, size, paint.family));
      fittedPill(context, line, box.width * LIST.textX + width / 2, centreY, size, box.width * LIST.textWidth, paint);
      context.restore();
    });
  });
}

export function bulletListState(progress: number, words: string): string {
  const lines = listLines(words);
  return `${lines.filter((_, index) => lineShown(progress, index, lines.length) >= 1).length} of ${lines.length} lines`;
}
