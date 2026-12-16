import { inOutQuad, outQuad, type Spring, springAt } from './easing';
import type { Pose } from './pose';
import { seeded } from './seeded';
import { NO_ENTRANCE } from './text-motion';

export const TOOL_FONT_PX = 72;

const px = (pixels: number): number => pixels / TOOL_FONT_PX;

const HALF = 0.5;
const PERCENT = 100;
const ODD_EVEN = 2;
const HALF_TURN = Math.PI;
const FULL_TURN = 2 * Math.PI;
const MS_PER_SECOND = 1000;

const STEP = {
  ascendPx: 50,
  shiftPx: 50,
  burstGrow: 0.5,
  burstBlurPx: 10,
  bounceDropPx: 30,
  bounceSwingPx: 20,
  bounceWaves: 2,
  rollDropPx: 60,
  rollTurnShare: 0.5,
  skateSlidePx: 50,
  skateDropPx: 30,
  skateSlant: 0.5,
  riseDropPx: 100,
  riseFadeSpeed: 1.5,
  panSlidePx: 100,
  popGrow: 0.5,
  blurPx: 30,
  blurFadeSpeed: 1.2,
  breatheGrow: 0.1,
  breatheFade: 0.5,
  baselineStretch: 0.5,
  driftSlidePx: 30,
  driftRisePx: 15,
  tectonicSlidePx: 50,
  tectonicDropPx: 30,
  tumbleRisePx: 100,
  tumbleShrink: 0.5,
  neonFloor: 0.2,
  neonGrowth: 0.5,
  neonGlowPx: 20,
  scrapbookSlant: 0.2,
  stompGrow: 3,
  stompShakeWindow: 0.1,
  stompShakePx: 10,
  mergeSpreadPx: 200,
  spreadSpreadPx: 50,
  typewriterShowAt: 0.5,
} as const;

const SPRING_POP: Spring = { mass: 1, damping: 12, stiffness: 200 };
const SQUASH_FROM = 0.7;
const SQUASH_PEAK = 1.2;

export type Reveal = 'wipe' | 'block' | null;

export interface Moment {
  readonly e: number;
  readonly progress: number;
  readonly entering: boolean;
  readonly dir: number;
  readonly relIdx: number;
  readonly index: number;
  readonly intensity: number;
  readonly mag: number;
  readonly step: number;
  readonly elapsedMs: number;
}

export type PoseAt = (pose: Pose, moment: Moment) => void;

export interface EntranceRow {
  readonly id: string;
  readonly name: string;
  readonly pose: PoseAt;
  readonly reveal: Reveal;
  readonly solo: SoloChannel | null;
}

export type SoloChannel = 'reveal';

export const ENTRANCE_JOIN = '+';

const COMBINED_NAME_JOIN = ' + ';

const fade = (pose: Pose, e: number) => {
  pose.alpha *= 1 - e;
};

const row = (
  id: string,
  name: string,
  pose: PoseAt,
  reveal: Reveal = null,
  solo: SoloChannel | null = reveal ? 'reveal' : null,
): EntranceRow => ({ id, name, pose, reveal, solo });

const centreShare = (moment: Moment) => moment.relIdx - HALF;

export const ENTRANCES: readonly EntranceRow[] = [
  row(
    'typewriter',
    'Typewriter',
    (pose, m) => {
      if (m.entering) pose.alpha *= m.progress > STEP.typewriterShowAt ? 1 : 0;
    },
    null,
    'reveal',
  ),
  row('ascend', 'Ascend', (pose, m) => {
    pose.y += m.e * px(STEP.ascendPx) * m.mag * m.dir;
    fade(pose, m.e);
  }),
  row('shift', 'Shift', (pose, m) => {
    pose.x -= m.e * px(STEP.shiftPx) * m.mag * m.dir;
    fade(pose, m.e);
  }),
  row('merge', 'Merge', (pose, m) => {
    pose.x += centreShare(m) * m.e * px(STEP.mergeSpreadPx) * m.mag;
  }),
  row('block', 'Block', () => undefined, 'block'),
  row('burst', 'Burst', (pose, m) => {
    const scale = m.entering ? 1 + m.e * STEP.burstGrow * m.mag : 1 - m.e * m.mag;
    pose.scaleX *= scale;
    pose.scaleY *= scale;
    pose.blur += m.e * px(STEP.burstBlurPx) * m.mag;
    fade(pose, m.e);
  }),
  row('bounce', 'Bounce', (pose, m) => {
    const swing = Math.sin(m.e * HALF_TURN * (STEP.bounceWaves + m.intensity * STEP.bounceWaves));
    pose.y += m.e * px(STEP.bounceDropPx) * m.mag + swing * px(STEP.bounceSwingPx) * m.mag;
    fade(pose, m.e);
  }),
  row('roll', 'Roll', (pose, m) => {
    pose.y += m.e * px(STEP.rollDropPx) * m.mag * m.dir;
    pose.turn += m.e * HALF_TURN * STEP.rollTurnShare * m.dir;
    fade(pose, m.e);
  }),
  row('skate', 'Skate', (pose, m) => {
    pose.x += m.e * px(STEP.skateSlidePx) * m.mag * m.dir;
    pose.y += m.e * px(STEP.skateDropPx) * m.mag * m.dir;
    pose.skewX -= m.e * STEP.skateSlant * m.dir;
    fade(pose, m.e);
  }),
  row('spread', 'Spread', (pose, m) => {
    pose.x -= centreShare(m) * m.e * px(STEP.spreadSpreadPx) * m.mag;
  }),
  row('rise', 'Rise', (pose, m) => {
    pose.y += m.e * px(STEP.riseDropPx) * m.mag * m.dir;
    pose.alpha *= Math.max(0, 1 - m.e * STEP.riseFadeSpeed);
  }),
  row('pan', 'Pan', (pose, m) => {
    const side = Math.round(m.relIdx * PERCENT) % ODD_EVEN === 0 ? 1 : -1;
    pose.x += m.e * px(STEP.panSlidePx) * m.mag * side * m.dir;
    fade(pose, m.e);
  }),
  row('fade', 'Fade', (pose, m) => fade(pose, m.e)),
  row('pop', 'Pop', (pose, m) => {
    const scale = m.entering ? 1 + Math.sin(m.e * HALF_TURN) * STEP.popGrow * m.mag : 1 - m.e * m.mag;
    pose.scaleX *= scale;
    pose.scaleY *= scale;
    fade(pose, m.e);
  }),
  row('wipe', 'Wipe', (pose, m) => fade(pose, m.e), 'wipe'),
  row('blur', 'Blur', (pose, m) => {
    pose.blur += m.e * px(STEP.blurPx) * m.mag;
    pose.alpha *= Math.max(0, 1 - m.e * STEP.blurFadeSpeed);
  }),
  row('breathe', 'Breathe', (pose, m) => {
    const scale = 1 + m.e * STEP.breatheGrow * m.mag * m.dir;
    pose.scaleX *= scale;
    pose.scaleY *= scale;
    pose.alpha *= 1 - m.e * STEP.breatheFade;
  }),
  row('baseline', 'Baseline', (pose, m) => {
    pose.y -= m.e * m.mag * m.dir;
    pose.scaleY *= m.entering ? 1 + m.e * STEP.baselineStretch : 1 - m.e * STEP.baselineStretch;
    fade(pose, m.e);
  }),
  row('drift', 'Drift', (pose, m) => {
    pose.x += m.e * px(STEP.driftSlidePx) * m.mag * m.dir;
    pose.y -= m.e * px(STEP.driftRisePx) * m.mag * m.dir;
    fade(pose, m.e);
  }),
  row('tectonic', 'Tectonic', (pose, m) => {
    pose.x += (seeded(m.index, m.step, 1) - HALF) * m.e * px(STEP.tectonicSlidePx) * m.mag;
    pose.y += (seeded(m.index, m.step, 2) - HALF) * m.e * px(STEP.tectonicDropPx) * m.mag;
    pose.alpha *= 1 - Math.sqrt(m.e);
  }),
  row('tumble', 'Tumble', (pose, m) => {
    pose.y -= m.e * px(STEP.tumbleRisePx) * m.mag * m.dir;
    pose.turn += m.e * FULL_TURN * m.dir;
    pose.scaleX *= 1 - m.e * STEP.tumbleShrink;
    pose.scaleY *= 1 - m.e * STEP.tumbleShrink;
    fade(pose, m.e);
  }),
  row('neon', 'Neon', (pose, m) => {
    const lit = seeded(m.index, m.step, 3) > STEP.neonFloor + m.e * STEP.neonGrowth ? 1 : 0;
    pose.alpha *= (1 - m.e) * lit;
    if (lit) pose.glow += px(STEP.neonGlowPx) * m.mag;
  }),
  row('scrapbook', 'Scrapbook', (pose, m) => {
    pose.turn += (seeded(m.index, m.step, 4) - HALF) * m.e * HALF_TURN * m.mag;
    pose.skewY += m.e * STEP.scrapbookSlant * m.dir;
    fade(pose, m.e);
  }),
  row('stomp', 'Stomp', (pose, m) => {
    const scale = m.entering ? 1 + m.e * STEP.stompGrow * m.mag : 1 - m.e;
    pose.scaleX *= scale;
    pose.scaleY *= scale;
    if (m.entering && m.e < STEP.stompShakeWindow) {
      pose.x += (seeded(m.index, m.step, 5) - HALF) * px(STEP.stompShakePx) * m.mag;
      pose.y += (seeded(m.index, m.step, 6) - HALF) * px(STEP.stompShakePx) * m.mag;
    }
    pose.alpha *= 1 - m.e * m.e;
  }),
  row('spring', 'Spring', (pose, m) => {
    const scale = m.entering ? springAt(SPRING_POP, m.elapsedMs / MS_PER_SECOND) : 1 - m.e;
    pose.scaleX *= scale;
    pose.scaleY *= scale;
  }),
  row('squash', 'Squash', (pose, m) => {
    const scale =
      m.progress < HALF
        ? SQUASH_FROM + (SQUASH_PEAK - SQUASH_FROM) * outQuad(m.progress / HALF)
        : SQUASH_PEAK + (1 - SQUASH_PEAK) * inOutQuad((m.progress - HALF) / HALF);
    pose.scaleX *= m.entering ? scale : 1 - m.e;
    pose.scaleY *= m.entering ? scale : 1 - m.e;
  }),
];

const ENTRANCE_BY_ID = new Map(ENTRANCES.map((each) => [each.id, each]));

const combinedKnown = new Map<string, EntranceRow | null>();

function combinedRow(id: string): EntranceRow | null {
  const rows: EntranceRow[] = [];
  for (const each of id.split(ENTRANCE_JOIN)) {
    const found = ENTRANCE_BY_ID.get(each);
    if (!found) return null;
    rows.push(found);
  }
  if (rows.length < 2) return null;
  return {
    id,
    name: rows.map((each) => each.name).join(COMBINED_NAME_JOIN),
    pose: (pose, moment) => {
      for (const each of rows) each.pose(pose, moment);
    },
    reveal: rows.find((each) => each.reveal)?.reveal ?? null,
    solo: rows.find((each) => each.solo)?.solo ?? null,
  };
}

export function entranceRow(id: string): EntranceRow | null {
  if (id === NO_ENTRANCE) return null;
  const single = ENTRANCE_BY_ID.get(id);
  if (single) return single;
  let known = combinedKnown.get(id);
  if (known === undefined) {
    known = combinedRow(id);
    combinedKnown.set(id, known);
  }
  return known;
}

export function isEntrance(id: string): boolean {
  return id === NO_ENTRANCE || entranceRow(id) !== null;
}
