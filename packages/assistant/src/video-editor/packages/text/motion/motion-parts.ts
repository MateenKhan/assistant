import { type TextMotion, textKit } from '../host-port';
import { LOOP_PERIOD_DEFAULT_MS } from './loops';

export type MotionParts = {
  readonly inId: string;
  readonly inMs: number;
  readonly outId: string;
  readonly outMs: number;
  readonly loopId: string;
  readonly loopMs: number;
  readonly loopPercent: number;
};

export function isInParts(motion: TextMotion): boolean {
  return motion.exit !== undefined;
}

export function motionPartsOf(motion: TextMotion): MotionParts {
  const none = textKit().noEntrance;
  if (motion.exit !== undefined)
    return {
      inId: motion.entrance,
      inMs: motion.durationMs,
      outId: motion.exit,
      outMs: motion.exitMs ?? motion.durationMs,
      loopId: motion.addOn,
      loopMs: motion.loopMs ?? LOOP_PERIOD_DEFAULT_MS,
      loopPercent: motion.loopPercent ?? motion.intensityPercent,
    };
  return {
    inId: motion.when === 'out' ? none : motion.entrance,
    inMs: motion.durationMs,
    outId: motion.when === 'in' ? none : motion.entrance,
    outMs: motion.durationMs,
    loopId: motion.addOn,
    loopMs: LOOP_PERIOD_DEFAULT_MS,
    loopPercent: motion.intensityPercent,
  };
}

export function withMotionParts(motion: TextMotion, patch: Partial<MotionParts>): TextMotion {
  const parts = { ...motionPartsOf(motion), ...patch };
  return {
    ...motion,
    entrance: parts.inId,
    durationMs: parts.inMs,
    when: 'in',
    exit: parts.outId,
    exitMs: parts.outMs,
    addOn: parts.loopId,
    loopMs: parts.loopMs,
    loopPercent: parts.loopPercent,
  };
}

export function legacyMotion(motion: TextMotion, patch: Partial<TextMotion>): TextMotion {
  return {
    entrance: motion.entrance,
    addOn: motion.addOn,
    unit: motion.unit,
    when: motion.when,
    durationMs: motion.durationMs,
    delayMs: motion.delayMs,
    intensityPercent: motion.intensityPercent,
    repeat: motion.repeat,
    ...patch,
  };
}
