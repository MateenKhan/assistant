import { NO_WORD, turnAt, wordTurnEnds } from './caption-timing';
import { addOnRow } from './motion/add-on-rows';
import { inOutCubic } from './motion/easing';
import { entranceRow, type Moment } from './motion/entrance-rows';
import {
  type GroupMoment,
  groupMomentAt,
  intensityOf,
  magnitudeOf,
  movingMoment,
  type RevealMoment,
  revealAt,
} from './motion/motion-clock';
import { type Pose, rest, restingPose } from './motion/pose';
import { randomStep } from './motion/seeded';
import { repeatCycleMs } from './motion/text-motion';
import type { RichGlyph, RichText } from './rich-plan';
import { boxRadius } from './style-look';
import type { TextBox } from './text-look';
import { FULL_OPACITY_PERCENT, type TextEffect } from './text-style';

type Context2d = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export type TextMatrix = {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  readonly e: number;
  readonly f: number;
};

export type GlyphReport = (glyph: number, left: number, top: number, right: number, bottom: number, alpha: number, blur: number) => void;

const BOTH_SIDES = 2;
const NO_SHADOW = 'transparent';
const PERCENT = 100;
const MS_PER_SECOND = 1000;
const FLOW_CYCLES_PER_SECOND = 0.2;
const RADIANS_PER_DEGREE = Math.PI / 180;
const NEON_GLOW_TIMES = 2.5;
const DEPTH_STEP_PER_SIZE = 0.25;
const OUTLINE_WIDTH_PER_SIZE = 0.125;
const BLOCK_BAR_BASE_PX = 20;
const BLOCK_BAR_BY_INTENSITY_PX = 30;
const TOOL_FONT_PX = 72;
const GRADIENT_MIDDLE = 0.5;
const NO_FILTER = 'none';

type Scratch = {
  poses: Pose[];
  moments: GroupMoment[];
  whole: Pose;
  reveal: RevealMoment;
  turnsFor: number;
  turnStarts: Float64Array;
  turnEnds: Float64Array;
  gradientContext: Context2d | null;
  gradient: CanvasGradient | null;
};

const scratches = new WeakMap<RichText, Scratch>();
const blurFilters: string[] = [];

function blurFilter(pixels: number): string {
  const whole = Math.round(pixels);
  if (whole <= 0) return NO_FILTER;
  let known = blurFilters[whole];
  if (!known) {
    known = `blur(${whole}px)`;
    blurFilters[whole] = known;
  }
  return known;
}

function scratchOf(rich: RichText): Scratch {
  let known = scratches.get(rich);
  if (!known) {
    known = {
      poses: rich.groups.map(restingPose),
      moments: rich.groups.map(movingMoment),
      whole: restingPose(),
      reveal: { share: 1, entering: true, moving: false },
      turnsFor: -1,
      turnStarts: new Float64Array(rich.lettersPerWord.length),
      turnEnds: new Float64Array(rich.lettersPerWord.length),
      gradientContext: null,
      gradient: null,
    };
    scratches.set(rich, known);
  }
  return known;
}

function turnStartsFor(rich: RichText, scratch: Scratch, pieceMs: number): Float64Array {
  if (scratch.turnsFor === pieceMs) return scratch.turnStarts;
  const ends = wordTurnEnds(
    rich.words.map((word) => word.text),
    pieceMs,
  );
  scratch.turnEnds = ends;
  scratch.turnStarts = new Float64Array(ends.length);
  for (let index = 1; index < ends.length; index += 1) scratch.turnStarts[index] = ends[index - 1];
  scratch.turnsFor = pieceMs;
  return scratch.turnStarts;
}

export function richHighlight(rich: RichText, localMs: number, pieceMs: number): number {
  if (rich.highlight === null) return NO_WORD;
  const scratch = scratchOf(rich);
  turnStartsFor(rich, scratch, pieceMs);
  return turnAt(scratch.turnEnds, pieceMs, localMs);
}

const moment = { e: 0, progress: 0, entering: true, dir: 1, relIdx: 0, index: 0, intensity: 0, mag: 0, step: 0, elapsedMs: 0 };
const addOnMoment = { localMs: 0, intensity: 0, mag: 0 };

export function posesAt(rich: RichText, localMs: number, pieceMs: number): Scratch {
  const scratch = scratchOf(rich);
  const { motion } = rich;
  const entrance = entranceRow(motion.entrance);
  const spoken = motion.unit === 'spoken';
  const starts = spoken ? turnStartsFor(rich, scratch, pieceMs) : null;
  const repeats = motion.repeat && !spoken;
  const cycleMs = repeats ? repeatCycleMs(motion) : pieceMs;
  const entranceMs = repeats ? localMs % cycleMs : localMs;
  moment.intensity = intensityOf(motion);
  moment.mag = magnitudeOf(motion);
  moment.step = randomStep(entranceMs);
  for (let index = 0; index < rich.groups.length; index += 1) {
    const pose = rest(scratch.poses[index]);
    if (!entrance) continue;
    const group = rich.groups[index];
    const at = groupMomentAt(
      motion,
      rich.groups.length,
      group.relIdx,
      starts ? (starts[group.word] ?? 0) : null,
      entranceMs,
      cycleMs,
      scratch.moments[index],
    );
    if (!at.moving) continue;
    moment.e = at.e;
    moment.progress = at.progress;
    moment.entering = at.entering;
    moment.dir = at.entering ? 1 : -1;
    moment.relIdx = group.relIdx;
    moment.index = index;
    moment.elapsedMs = at.elapsedMs;
    entrance.pose(pose, moment as Moment);
  }
  const whole = rest(scratch.whole);
  const addOn = addOnRow(motion.addOn);
  if (addOn) {
    addOnMoment.localMs = localMs;
    addOnMoment.intensity = moment.intensity;
    addOnMoment.mag = moment.mag;
    addOn.pose(whole, addOnMoment);
  }
  if (entrance?.reveal) revealAt(motion, entranceMs, cycleMs, scratch.reveal);
  else scratch.reveal.moving = false;
  return scratch;
}

function applyPose(context: Context2d, pose: Pose, centreX: number, centreY: number, unit: number): void {
  context.translate(centreX + pose.x * unit, centreY + pose.y * unit);
  if (pose.turn !== 0) context.rotate(pose.turn);
  if (pose.skewX !== 0 || pose.skewY !== 0) context.transform(1, pose.skewY, pose.skewX, 1, 0, 0);
  if (pose.scaleX !== 1 || pose.scaleY !== 1) context.scale(pose.scaleX, pose.scaleY);
  context.translate(-centreX, -centreY);
}

function gradientOf(context: Context2d, rich: RichText, scratch: Scratch): CanvasGradient | null {
  const gradient = rich.style.gradient;
  if (!gradient) return null;
  if (scratch.gradientContext === context && scratch.gradient) return scratch.gradient;
  const angle = gradient.angleDegrees * RADIANS_PER_DEGREE;
  const centreX = rich.ink.x + rich.ink.width / BOTH_SIDES;
  const centreY = rich.ink.y + rich.ink.height / BOTH_SIDES;
  const reach = (rich.ink.width * Math.abs(Math.cos(angle)) + rich.baseSize * Math.abs(Math.sin(angle))) / BOTH_SIDES;
  const made = context.createLinearGradient(
    centreX - Math.cos(angle) * reach,
    centreY - Math.sin(angle) * reach,
    centreX + Math.cos(angle) * reach,
    centreY + Math.sin(angle) * reach,
  );
  made.addColorStop(0, gradient.from);
  made.addColorStop(GRADIENT_MIDDLE, gradient.via);
  made.addColorStop(1, gradient.to);
  scratch.gradientContext = context;
  scratch.gradient = made;
  return made;
}

function flowOffset(rich: RichText, localMs: number, axis: 'x' | 'y'): number {
  const gradient = rich.style.gradient;
  if (!gradient?.flowing) return 0;
  const angle = gradient.angleDegrees * RADIANS_PER_DEGREE;
  const reach = (rich.ink.width * Math.abs(Math.cos(angle)) + rich.baseSize * Math.abs(Math.sin(angle))) / BOTH_SIDES;
  const cycle = ((localMs / MS_PER_SECOND) * FLOW_CYCLES_PER_SECOND) % 1;
  const shift = reach * (cycle * BOTH_SIDES - 1);
  return axis === 'x' ? Math.cos(angle) * shift : Math.sin(angle) * shift;
}

function effectSize(effect: TextEffect, rich: RichText): number {
  return (effect.sizePercent / PERCENT) * rich.baseSize;
}

function castGlow(context: Context2d, rich: RichText, pose: Pose, scale: number): void {
  const effect = rich.style.effect;
  const lookShadow = rich.look.shadow;
  if (pose.glow > 0) {
    context.shadowColor = rich.colour;
    context.shadowBlur = pose.glow * rich.baseSize * scale;
    context.shadowOffsetY = 0;
  } else if (effect && (effect.kind === 'glow' || effect.kind === 'neon')) {
    context.shadowColor = effect.colour;
    context.shadowBlur = effectSize(effect, rich) * scale * (effect.kind === 'neon' ? NEON_GLOW_TIMES : 1);
    context.shadowOffsetY = 0;
  } else if (lookShadow) {
    context.shadowColor = lookShadow.colour;
    context.shadowBlur = lookShadow.blurPerBaseSize * rich.baseSize * scale;
    context.shadowOffsetY = lookShadow.dropPerBaseSize * rich.baseSize * scale;
  } else {
    context.shadowColor = NO_SHADOW;
    context.shadowBlur = 0;
    context.shadowOffsetY = 0;
  }
}

function roundedBox(
  context: Context2d,
  x: number,
  y: number,
  width: number,
  height: number,
  padding: number,
  radius: number,
  colour: string,
): void {
  context.fillStyle = colour;
  context.beginPath();
  context.roundRect(x - padding, y - padding, width + BOTH_SIDES * padding, height + BOTH_SIDES * padding, radius);
  context.fill();
}

function textBox(context: Context2d, rich: RichText, box: TextBox, alpha: number): void {
  context.globalAlpha = alpha * (box.opacityShare ?? 1);
  roundedBox(
    context,
    rich.ink.x,
    rich.ink.y,
    rich.ink.width,
    rich.ink.height,
    box.paddingPerBaseSize * rich.baseSize,
    boxRadius(box, rich.ink.height, rich.baseSize),
    box.colour,
  );
  if (!box.border) return;
  context.globalAlpha = alpha;
  context.strokeStyle = box.border.colour;
  context.lineWidth = box.border.widthPerBaseSize * rich.baseSize;
  context.stroke();
}

function drawGlyph(
  context: Context2d,
  rich: RichText,
  glyph: RichGlyph,
  lit: boolean,
  fill: string | CanvasGradient,
  localMs: number,
): void {
  const { look, style, baseSize } = rich;
  const effect = style.effect;
  if (lit && look.wordBox && glyph.firstOfWord) {
    const word = rich.words[glyph.word];
    roundedBox(
      context,
      word.x,
      word.y,
      word.width,
      word.height,
      look.wordBox.paddingPerBaseSize * baseSize,
      look.wordBox.radiusPerBaseSize * baseSize,
      rich.highlight ?? rich.colour,
    );
  }
  if (effect?.kind === 'depth') {
    const steps = Math.max(1, Math.round(effectSize(effect, rich) * DEPTH_STEP_PER_SIZE));
    context.fillStyle = effect.colour;
    for (let step = steps; step >= 1; step -= 1) context.fillText(glyph.text, glyph.x + step, glyph.y + step);
  }
  if (look.outline) {
    context.strokeStyle = look.outline.colour;
    context.lineWidth = BOTH_SIDES * look.outline.widthPerBaseSize * baseSize;
    context.strokeText(glyph.text, glyph.x, glyph.y);
  }
  const ink = lit ? (look.wordBox ? look.wordBox.ink : (rich.highlight ?? rich.colour)) : fill;
  context.fillStyle = ink;
  if (!lit && typeof fill !== 'string') {
    const shiftX = flowOffset(rich, localMs, 'x');
    const shiftY = flowOffset(rich, localMs, 'y');
    context.translate(shiftX, shiftY);
    context.fillText(glyph.text, glyph.x - shiftX, glyph.y - shiftY);
    context.translate(-shiftX, -shiftY);
  } else context.fillText(glyph.text, glyph.x, glyph.y);
  if (effect?.kind === 'outline') {
    context.shadowColor = NO_SHADOW;
    context.strokeStyle = effect.colour;
    context.lineWidth = Math.max(1, effectSize(effect, rich) * OUTLINE_WIDTH_PER_SIZE);
    context.strokeText(glyph.text, glyph.x, glyph.y);
  }
}

function clipReveal(context: Context2d, rich: RichText, reveal: RevealMoment): void {
  const sweep = inOutCubic(reveal.share);
  const edge = rich.ink.x + sweep * rich.ink.width;
  context.beginPath();
  if (reveal.entering) context.rect(0, 0, edge, rich.height);
  else context.rect(edge, 0, rich.width - edge, rich.height);
  context.clip();
}

function blockBar(context: Context2d, rich: RichText, reveal: RevealMoment): void {
  const intensity = intensityOf(rich.motion);
  const bar = ((BLOCK_BAR_BASE_PX + BLOCK_BAR_BY_INTENSITY_PX * intensity) / TOOL_FONT_PX) * rich.baseSize;
  const sweep = inOutCubic(reveal.share);
  context.fillStyle = rich.style.gradient ? rich.style.gradient.from : rich.colour;
  context.fillRect(rich.ink.x + sweep * (rich.ink.width + bar) - bar, rich.ink.y, bar, rich.ink.height);
}

export function drawRich(
  context: Context2d,
  rich: RichText,
  matrix: TextMatrix,
  localMs: number,
  pieceMs: number,
  report?: GlyphReport,
): void {
  const highlight = richHighlight(rich, localMs, pieceMs);
  const scratch = posesAt(rich, localMs, pieceMs);
  const scale = Math.hypot(matrix.a, matrix.b);
  const centreX = rich.ink.x + rich.ink.width / BOTH_SIDES;
  const centreY = rich.ink.y + rich.ink.height / BOTH_SIDES;
  context.save();
  context.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
  context.font = rich.font;
  context.textAlign = 'left';
  context.textBaseline = 'top';
  context.lineJoin = 'round';
  context.globalAlpha = (rich.style.opacityPercent / FULL_OPACITY_PERCENT) * scratch.whole.alpha;
  applyPose(context, scratch.whole, centreX, centreY, rich.baseSize);
  const baseAlpha = context.globalAlpha;
  const reveal = scratch.reveal;
  if (rich.look.box) textBox(context, rich, rich.look.box, baseAlpha * (scratch.poses[0]?.alpha ?? 1));
  if (reveal.moving) {
    context.save();
    clipReveal(context, rich, reveal);
  }
  const fill = gradientOf(context, rich, scratch) ?? rich.colour;
  for (let index = 0; index < rich.glyphs.length; index += 1) {
    const glyph = rich.glyphs[index];
    const pose = scratch.poses[glyph.group];
    const group = rich.groups[glyph.group];
    const alpha = baseAlpha * pose.alpha;
    if (report)
      reportGlyph(
        report,
        index,
        glyph,
        pose,
        scratch.whole,
        { groupX: group.centreX, groupY: group.centreY, wholeX: centreX, wholeY: centreY },
        rich.baseSize,
        alpha * (reveal.moving ? revealedShare(rich, glyph, reveal) : 1),
      );
    if (alpha <= 0 || pose.hidden) continue;
    context.save();
    applyPose(context, pose, group.centreX, group.centreY, rich.baseSize);
    context.globalAlpha = alpha;
    context.filter = blurFilter(pose.blur * rich.baseSize * scale);
    castGlow(context, rich, pose, scale);
    const lineLook = rich.lineLooks?.[glyph.line ?? 0];
    if (lineLook) context.font = lineLook.font;
    drawGlyph(context, rich, glyph, glyph.word === highlight, lineLook && typeof fill === 'string' ? lineLook.colour : fill, localMs);
    context.restore();
  }
  if (reveal.moving) {
    context.restore();
    if (entranceRow(rich.motion.entrance)?.reveal === 'block') {
      context.globalAlpha = baseAlpha;
      blockBar(context, rich, reveal);
    }
  }
  context.restore();
}

function revealedShare(rich: RichText, glyph: RichGlyph, reveal: RevealMoment): number {
  const edge = rich.ink.x + inOutCubic(reveal.share) * rich.ink.width;
  const shown = reveal.entering ? edge - glyph.x : glyph.x + glyph.width - edge;
  return Math.min(1, Math.max(0, shown / Math.max(1, glyph.width)));
}

const corner = { x: 0, y: 0 };

function movePoint(pose: Pose, centreX: number, centreY: number, unit: number, x: number, y: number): void {
  const scaledX = (x - centreX) * pose.scaleX;
  const scaledY = (y - centreY) * pose.scaleY;
  const skewedX = scaledX + pose.skewX * scaledY;
  const skewedY = scaledY + pose.skewY * scaledX;
  const cos = Math.cos(pose.turn);
  const sin = Math.sin(pose.turn);
  corner.x = centreX + pose.x * unit + skewedX * cos - skewedY * sin;
  corner.y = centreY + pose.y * unit + skewedX * sin + skewedY * cos;
}

function reportGlyph(
  report: GlyphReport,
  index: number,
  glyph: RichGlyph,
  pose: Pose,
  whole: Pose,
  centres: { readonly groupX: number; readonly groupY: number; readonly wholeX: number; readonly wholeY: number },
  unit: number,
  alpha: number,
): void {
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (let at = 0; at < 4; at += 1) {
    movePoint(
      pose,
      centres.groupX,
      centres.groupY,
      unit,
      at & 1 ? glyph.x + glyph.width : glyph.x,
      at & BOTH_SIDES ? glyph.y + glyph.height : glyph.y,
    );
    movePoint(whole, centres.wholeX, centres.wholeY, unit, corner.x, corner.y);
    left = Math.min(left, corner.x);
    right = Math.max(right, corner.x);
    top = Math.min(top, corner.y);
    bottom = Math.max(bottom, corner.y);
  }
  report(index, left, top, right, bottom, pose.hidden ? 0 : alpha, pose.blur * unit);
}
