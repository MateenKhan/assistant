import type { NamedRow } from '../host-port';

export type LoopPose = {
  readonly scale: number;
  readonly turnDegrees: number;
  readonly x: number;
  readonly y: number;
  readonly shown: boolean;
};

type LoopRow = NamedRow & { readonly pose: (cycles: number, strength: number) => LoopPose };

export const LOOP_PERIOD_MIN_MS = 100;
export const LOOP_PERIOD_MAX_MS = 5000;
export const LOOP_PERIOD_DEFAULT_MS = 1000;
export const ROTATE_PERIODS_PER_TURN = 4;

const FULL_TURN = 2 * Math.PI;
const FULL_TURN_DEGREES = 360;
const PERCENT = 100;
const STRENGTH_FLOOR = 0.5;
const PULSE_GROW = 0.1;
const WIGGLE_SIDE_WAVES = 2;
const WIGGLE_UP_WAVES = 3;
const WIGGLE_SIDE = 1.2;
const WIGGLE_UP = 0.6;
const WIGGLE_TILT_DEGREES = 3;
const FLICKER_STEPS_PER_PERIOD = 10;
const FLICKER_OFF_SHARE = 0.15;
const NOISE_STEP = 12.9898;
const NOISE_SPREAD = 43758.5453;
const REST: LoopPose = { scale: 1, turnDegrees: 0, x: 0, y: 0, shown: true };

function noise(step: number): number {
  const wave = Math.sin((step + 1) * NOISE_STEP) * NOISE_SPREAD;
  return wave - Math.floor(wave);
}

export const LOOP_ROWS: readonly LoopRow[] = [
  {
    id: 'rotate',
    name: 'Rotate',
    pose: (cycles) => ({ ...REST, turnDegrees: (cycles / ROTATE_PERIODS_PER_TURN) * FULL_TURN_DEGREES }),
  },
  {
    id: 'flicker',
    name: 'Flicker',
    pose: (cycles, strength) => ({
      ...REST,
      shown: noise(Math.floor(cycles * FLICKER_STEPS_PER_PERIOD)) > FLICKER_OFF_SHARE * strength,
    }),
  },
  {
    id: 'pulse',
    name: 'Pulse',
    pose: (cycles, strength) => ({ ...REST, scale: 1 + Math.sin(cycles * FULL_TURN) * PULSE_GROW * strength }),
  },
  {
    id: 'wiggle',
    name: 'Wiggle',
    pose: (cycles, strength) => ({
      ...REST,
      x: Math.sin(cycles * FULL_TURN * WIGGLE_SIDE_WAVES) * WIGGLE_SIDE * strength,
      y: Math.sin(cycles * FULL_TURN * WIGGLE_UP_WAVES) * WIGGLE_UP * strength,
      turnDegrees: Math.sin(cycles * FULL_TURN) * WIGGLE_TILT_DEGREES * strength,
    }),
  },
];

const LOOP_BY_ID = new Map(LOOP_ROWS.map((row) => [row.id, row]));

export function isLoop(id: string): boolean {
  return LOOP_BY_ID.has(id);
}

export function loopPoseAt(id: string, elapsedMs: number, periodMs: number, strengthPercent: number): LoopPose {
  const row = LOOP_BY_ID.get(id);
  if (!row) return REST;
  return row.pose(elapsedMs / Math.max(1, periodMs), STRENGTH_FLOOR + strengthPercent / PERCENT);
}
