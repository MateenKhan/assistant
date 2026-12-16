import { type Matrix, type Size, type TextItem, textKit } from './host-port';
import { isLoop, type LoopPose, loopPoseAt, ROTATE_PERIODS_PER_TURN } from './motion/loops';
import { isInParts, motionPartsOf } from './motion/motion-parts';
import { TYPEWRITER_ID } from './motion/typewriter';

const SAMPLE_BASE_SIZE_PX = 28;
const ROOM_PER_BASE_SIZE = 0.5;
const BOTH_SIDES = 2;
export const TILE_REST_MS = 700;
const FRAME_BUDGET_MS = 8;
const TILE_PX_PER_PLACEMENT_UNIT = 2;
const HALF = 0.5;
const RADIANS_PER_DEGREE = Math.PI / 180;

function posedMatrix(pose: LoopPose, layout: Size, room: number, ratio: number): Matrix {
  const turn = pose.turnDegrees * RADIANS_PER_DEGREE;
  const a = ratio * pose.scale * Math.cos(turn);
  const b = ratio * pose.scale * Math.sin(turn);
  const halfWidth = layout.width * HALF;
  const halfHeight = layout.height * HALF;
  const centreX = (room + halfWidth + pose.x * TILE_PX_PER_PLACEMENT_UNIT) * ratio;
  const centreY = (room + halfHeight + pose.y * TILE_PX_PER_PLACEMENT_UNIT) * ratio;
  return { a, b, c: -b, d: a, e: centreX - (a * halfWidth - b * halfHeight), f: centreY - (b * halfWidth + a * halfHeight) };
}

export type TileTarget = {
  readonly canvas: HTMLCanvasElement;
  readonly item: TextItem;
};

type Prepared = {
  readonly offscreen: OffscreenCanvas;
  readonly context: OffscreenCanvasRenderingContext2D;
  readonly draw: (localMs: number) => void;
  readonly cycleMs: number;
  readonly stillMs: number;
};

const prepared = new WeakMap<HTMLCanvasElement, { readonly item: TextItem; readonly ready: Prepared }>();

function prepare(target: TileTarget): Prepared | null {
  const known = prepared.get(target.canvas);
  if (known && known.item === target.item) return known.ready;
  const ratio = window.devicePixelRatio || 1;
  const offscreen = new OffscreenCanvas(1, 1);
  const context = offscreen.getContext('2d');
  if (!context) return null;
  const kit = textKit();
  const { motion, ...still } = target.item;
  const loop = motion && isInParts(motion) && isLoop(motion.addOn) ? motionPartsOf(motion) : null;
  const untyped = motion?.when === 'out' && motion.entrance === TYPEWRITER_ID ? motion : null;
  const typing: TextItem | null = untyped ? { ...still, motion: { ...untyped, when: 'in' } } : null;
  const drawing = kit.prepareDrawing(context, typing ?? (loop ? still : target.item), SAMPLE_BASE_SIZE_PX);
  const room = SAMPLE_BASE_SIZE_PX * ROOM_PER_BASE_SIZE;
  const width = drawing.layout.width + BOTH_SIDES * room;
  const height = drawing.layout.height + BOTH_SIDES * room;
  offscreen.width = Math.max(1, Math.ceil(width * ratio));
  offscreen.height = Math.max(1, Math.ceil(height * ratio));
  target.canvas.style.width = `${width}px`;
  target.canvas.style.aspectRatio = `${width} / ${height}`;
  const matrix = {
    a: ratio,
    b: 0,
    c: 0,
    d: ratio,
    e: room * ratio,
    f: room * ratio,
  };
  const cycleMs = loop ? loop.loopMs * ROTATE_PERIODS_PER_TURN : (motion?.delayMs ?? 0) + (motion?.durationMs ?? 0) + TILE_REST_MS;
  const stillMs = loop || motion?.when === 'out' ? 0 : cycleMs - TILE_REST_MS;
  const ready: Prepared = {
    offscreen,
    context,
    cycleMs,
    stillMs,
    draw: (localMs) => {
      context.clearRect(0, 0, offscreen.width, offscreen.height);
      const pose = loop ? loopPoseAt(loop.loopId, localMs, loop.loopMs, loop.loopPercent) : null;
      if (pose && !pose.shown) return;
      const atMs = untyped ? untyped.durationMs - Math.max(0, localMs - TILE_REST_MS) : localMs;
      kit.drawTextAt(context, drawing, pose ? posedMatrix(pose, drawing.layout, room, ratio) : matrix, atMs, cycleMs);
    },
  };
  prepared.set(target.canvas, { item: target.item, ready });
  return ready;
}

function show(target: TileTarget, ready: Prepared): void {
  const shown = target.canvas.getContext('bitmaprenderer');
  shown?.transferFromImageBitmap(ready.offscreen.transferToImageBitmap());
}

export function paintTileAt(target: TileTarget, elapsedMs: number): void {
  const ready = prepare(target);
  if (!ready) return;
  ready.draw(elapsedMs % ready.cycleMs);
  show(target, ready);
}

export function paintTileStill(target: TileTarget): void {
  const ready = prepare(target);
  if (!ready) return;
  ready.draw(ready.stillMs);
  show(target, ready);
}

const waiting = new Set<TileTarget>();
let handle = 0;

function drain(): void {
  const started = performance.now();
  for (const target of waiting) {
    waiting.delete(target);
    if (target.canvas.isConnected) paintTileStill(target);
    if (performance.now() - started > FRAME_BUDGET_MS) break;
  }
  handle = waiting.size > 0 ? requestAnimationFrame(drain) : 0;
}

export function queueStill(target: TileTarget): () => void {
  waiting.add(target);
  if (handle === 0) handle = requestAnimationFrame(drain);
  return () => {
    waiting.delete(target);
  };
}
