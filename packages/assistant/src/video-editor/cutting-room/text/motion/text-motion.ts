export type MotionUnit = 'letter' | 'word' | 'whole' | 'spoken';

export type MotionWhen = 'in' | 'out' | 'both';

export const MOTION_UNITS: readonly MotionUnit[] = ['letter', 'word', 'whole', 'spoken'];

export const MOTION_WHENS: readonly MotionWhen[] = ['in', 'out', 'both'];

export const NO_ENTRANCE = 'none';
export const NO_ADD_ON = 'none';

export const MOTION_DURATION_MIN_MS = 100;
export const MOTION_DURATION_MAX_MS = 5000;
export const MOTION_DELAY_MAX_MS = 5000;
export const INTENSITY_MAX_PERCENT = 100;

export interface TextMotion {
  readonly entrance: string;
  readonly addOn: string;
  readonly unit: MotionUnit;
  readonly when: MotionWhen;
  readonly durationMs: number;
  readonly delayMs: number;
  readonly intensityPercent: number;
  readonly repeat: boolean;
}

export const DEFAULT_MOTION: TextMotion = {
  entrance: NO_ENTRANCE,
  addOn: NO_ADD_ON,
  unit: 'letter',
  when: 'in',
  durationMs: 1000,
  delayMs: 0,
  intensityPercent: 50,
  repeat: false,
};

export const REPEAT_REST_MS = 1000;

export function repeatCycleMs(motion: TextMotion): number {
  const plays = motion.when === 'both' ? 2 : 1;
  return motion.delayMs + Math.max(1, motion.durationMs) * plays + REPEAT_REST_MS;
}

export function isStill(motion: TextMotion | undefined): boolean {
  return !motion || (motion.entrance === NO_ENTRANCE && motion.addOn === NO_ADD_ON);
}
