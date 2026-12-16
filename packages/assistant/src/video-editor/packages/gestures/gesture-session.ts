import { composeChanges } from './compose-changes';
import { DRAG_SLOP_PX, passedSlop } from './drag-slop';
import { type GestureChange, NO_CHANGE, type Point, type PointerSample } from './gesture-types';
import { midpoint } from './midpoint';
import { pinchScale } from './pinch-scale';
import { advanceTwist, startTwist, type TwistTracker } from './twist-angle';

const MAX_TRACKED_POINTERS = 2;

export type GesturePhase = 'start' | 'change' | 'end' | 'cancel' | 'tap';

export interface GestureUpdate {
  readonly phase: GesturePhase;
  readonly change: GestureChange;
  readonly pointerCount: number;
  readonly point: Point;
}

export interface GestureSessionOptions {
  readonly slopPx?: number;
}

export interface GestureSession {
  down(sample: PointerSample): GestureUpdate | null;
  move(sample: PointerSample): GestureUpdate | null;
  up(pointerId: number): GestureUpdate | null;
  cancel(pointerId: number): GestureUpdate | null;
  readonly active: boolean;
  readonly pointerCount: number;
}

interface Segment {
  readonly starts: ReadonlyMap<number, Point>;
  twist: TwistTracker;
}

export function createGestureSession(options: GestureSessionOptions = {}): GestureSession {
  const slopPx = options.slopPx ?? DRAG_SLOP_PX;
  const pointers = new Map<number, Point>();
  let segment: Segment | null = null;
  let committed: GestureChange = NO_CHANGE;
  let latest: GestureChange = NO_CHANGE;
  let started = false;
  let firstPoint: Point = { x: 0, y: 0 };

  const pair = (): [Point, Point] => {
    const [a, b] = [...pointers.values()];
    return [a, b];
  };
  const centre = (): Point =>
    pointers.size >= MAX_TRACKED_POINTERS ? midpoint(...pair()) : (pointers.values().next().value ?? firstPoint);

  const beginSegment = (): void => {
    const starts = new Map(pointers);
    const points = [...starts.values()];
    segment = { starts, twist: points.length >= MAX_TRACKED_POINTERS ? startTwist(points[0], points[1]) : { lastAngle: 0, total: 0 } };
  };

  const segmentChange = (): GestureChange => {
    if (!segment) return NO_CHANGE;
    const ids = [...segment.starts.keys()];
    const startA = segment.starts.get(ids[0]) as Point;
    const nowA = pointers.get(ids[0]) ?? startA;
    if (ids.length < MAX_TRACKED_POINTERS) {
      return { ...NO_CHANGE, pivotX: startA.x, pivotY: startA.y, moveX: nowA.x - startA.x, moveY: nowA.y - startA.y };
    }
    const startB = segment.starts.get(ids[1]) as Point;
    const nowB = pointers.get(ids[1]) ?? startB;
    const pivot = midpoint(startA, startB);
    const now = midpoint(nowA, nowB);
    return {
      pivotX: pivot.x,
      pivotY: pivot.y,
      moveX: now.x - pivot.x,
      moveY: now.y - pivot.y,
      scale: pinchScale(startA, startB, nowA, nowB),
      turn: segment.twist.total,
    };
  };

  const total = (): GestureChange => composeChanges(committed, segmentChange());
  const update = (phase: GesturePhase, change: GestureChange): GestureUpdate => ({
    phase,
    change,
    pointerCount: pointers.size,
    point: centre(),
  });

  const reset = (): void => {
    pointers.clear();
    segment = null;
    committed = NO_CHANGE;
    latest = NO_CHANGE;
    started = false;
  };

  return {
    get active() {
      return started;
    },
    get pointerCount() {
      return pointers.size;
    },
    down(sample) {
      if (pointers.size >= MAX_TRACKED_POINTERS || pointers.has(sample.pointerId)) return null;
      const point = { x: sample.x, y: sample.y };
      if (pointers.size === 0) {
        reset();
        firstPoint = point;
        pointers.set(sample.pointerId, point);
        committed = { ...NO_CHANGE, pivotX: point.x, pivotY: point.y };
        beginSegment();
        return null;
      }
      if (segment) committed = total();
      pointers.set(sample.pointerId, point);
      beginSegment();
      if (started) return update('change', committed);
      started = true;
      latest = committed;
      return update('start', committed);
    },
    move(sample) {
      if (!pointers.has(sample.pointerId) || !segment) return null;
      const point = { x: sample.x, y: sample.y };
      pointers.set(sample.pointerId, point);
      if (pointers.size >= MAX_TRACKED_POINTERS) segment.twist = advanceTwist(segment.twist, ...pair());
      if (!started) {
        if (!passedSlop(firstPoint, point, slopPx)) return null;
        started = true;
        latest = total();
        return update('start', latest);
      }
      latest = total();
      return update('change', latest);
    },
    up(pointerId) {
      if (!pointers.has(pointerId)) return null;
      if (pointers.size > 1) {
        committed = total();
        pointers.delete(pointerId);
        beginSegment();
        return null;
      }
      const point = centre();
      const wasStarted = started;
      const change = latest;
      reset();
      return { phase: wasStarted ? 'end' : 'tap', change, pointerCount: 0, point };
    },
    cancel(pointerId) {
      if (!pointers.has(pointerId)) return null;
      const point = centre();
      const wasStarted = started;
      const change = latest;
      reset();
      return wasStarted ? { phase: 'cancel', change, pointerCount: 0, point } : null;
    },
  };
}
