import { TOOL_FONT_PX } from './entrance-rows';
import type { Pose } from './pose';
import { randomStep, seeded } from './seeded';
import { NO_ADD_ON } from './text-motion';

const px = (pixels: number): number => pixels / TOOL_FONT_PX;

const HALF_TURN = Math.PI;
const FULL_TURN = 2 * Math.PI;
const MS_PER_SECOND = 1000;
const FLICKER_SALT = 7;

const STEP = {
  rotateTurnsPerSecond: 0.5,
  pulseGrow: 0.1,
  wiggleSideWaves: 4,
  wiggleUpWaves: 3,
  wiggleSidePx: 10,
  wiggleUpPx: 5,
  wiggleTilt: 0.05,
  flickerFloor: 0.8,
  flickerByIntensity: 0.3,
  flickerDim: 0.3,
} as const;

export interface AddOnMoment {
  readonly localMs: number;
  readonly intensity: number;
  readonly mag: number;
}

export interface AddOnRow {
  readonly id: string;
  readonly name: string;
  readonly pose: (pose: Pose, moment: AddOnMoment) => void;
}

export const ADD_ONS: readonly AddOnRow[] = [
  {
    id: 'rotate',
    name: 'Rotate',
    pose: (pose, m) => {
      pose.turn += (m.localMs / MS_PER_SECOND) * HALF_TURN * STEP.rotateTurnsPerSecond * m.mag;
    },
  },
  {
    id: 'flicker',
    name: 'Flicker',
    pose: (pose, m) => {
      if (seeded(0, randomStep(m.localMs), FLICKER_SALT) > STEP.flickerFloor - m.intensity * STEP.flickerByIntensity) pose.alpha *= STEP.flickerDim;
    },
  },
  {
    id: 'pulse',
    name: 'Pulse',
    pose: (pose, m) => {
      const scale = 1 + Math.sin((m.localMs / MS_PER_SECOND) * FULL_TURN) * STEP.pulseGrow * m.mag;
      pose.scaleX *= scale;
      pose.scaleY *= scale;
    },
  },
  {
    id: 'wiggle',
    name: 'Wiggle',
    pose: (pose, m) => {
      const seconds = m.localMs / MS_PER_SECOND;
      pose.x += Math.sin(seconds * HALF_TURN * STEP.wiggleSideWaves * m.mag) * px(STEP.wiggleSidePx) * m.mag;
      pose.y += Math.cos(seconds * HALF_TURN * STEP.wiggleUpWaves * m.mag) * px(STEP.wiggleUpPx) * m.mag;
      pose.turn += Math.sin(seconds * FULL_TURN) * STEP.wiggleTilt * m.mag;
    },
  },
];

const ADD_ON_BY_ID = new Map(ADD_ONS.map((each) => [each.id, each]));

export function addOnRow(id: string): AddOnRow | null {
  if (id === NO_ADD_ON) return null;
  return ADD_ON_BY_ID.get(id) ?? null;
}

export function isAddOn(id: string): boolean {
  return id === NO_ADD_ON || ADD_ON_BY_ID.has(id);
}
