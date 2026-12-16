import { clampUnit, inCubic, outCubic } from './easing';
import type { TextMotion } from './text-motion';
import { INTENSITY_MAX_PERCENT } from './text-motion';

const STAGGER_BASE_MS = 600;
const STAGGER_BY_CALM_MS = 800;
const OVERLAP_BY_INTENSITY_MS = 800;
const MAG_FLOOR = 0.5;

export interface GroupMoment {
  e: number;
  progress: number;
  entering: boolean;
  moving: boolean;
  elapsedMs: number;
}

export function movingMoment(): GroupMoment {
  return { e: 0, progress: 1, entering: true, moving: false, elapsedMs: 0 };
}

export function intensityOf(motion: TextMotion): number {
  return clampUnit(motion.intensityPercent / INTENSITY_MAX_PERCENT);
}

export function magnitudeOf(motion: TextMotion): number {
  return MAG_FLOOR + intensityOf(motion);
}

type Window = { start: number; length: number };

const scratch: Window = { start: 0, length: 0 };

function staggered(motion: TextMotion, groups: number, relIdx: number, out: Window): Window {
  const length = Math.max(1, motion.durationMs);
  if (groups <= 1) {
    out.start = 0;
    out.length = length;
    return out;
  }
  const intensity = intensityOf(motion);
  const stagger = STAGGER_BASE_MS + (1 - intensity) * STAGGER_BY_CALM_MS;
  const overlap = OVERLAP_BY_INTENSITY_MS * intensity;
  const fit = length / (stagger + overlap);
  out.start = relIdx * overlap * fit;
  out.length = stagger * fit;
  return out;
}

function spokenWindow(turnStartMs: number, motion: TextMotion, out: Window): Window {
  out.start = turnStartMs;
  out.length = Math.max(1, motion.durationMs);
  return out;
}

export function groupMomentAt(motion: TextMotion, groups: number, relIdx: number, turnStartMs: number | null, localMs: number, pieceMs: number, out: GroupMoment): GroupMoment {
  const spoken = turnStartMs !== null;
  const window = spoken ? spokenWindow(turnStartMs, motion, scratch) : staggered(motion, groups, relIdx, scratch);
  const enters = motion.when !== 'out';
  const exits = motion.when !== 'in' && !spoken;
  const enterStart = motion.delayMs + window.start;
  const enterProgress = enters ? clampUnit((localMs - enterStart) / window.length) : 1;
  const exitStart = pieceMs - Math.max(1, motion.durationMs) + (spoken ? 0 : window.start);
  const exitProgress = exits ? clampUnit((localMs - exitStart) / window.length) : 0;
  if (enterProgress < 1) {
    out.e = 1 - outCubic(enterProgress);
    out.progress = enterProgress;
    out.entering = true;
    out.moving = true;
    out.elapsedMs = Math.max(0, localMs - enterStart);
  } else if (exitProgress > 0) {
    out.e = inCubic(exitProgress);
    out.progress = exitProgress;
    out.entering = false;
    out.moving = true;
    out.elapsedMs = Math.max(0, localMs - exitStart);
  } else {
    out.e = 0;
    out.progress = 1;
    out.entering = true;
    out.moving = false;
    out.elapsedMs = 0;
  }
  return out;
}

export interface RevealMoment {
  share: number;
  entering: boolean;
  moving: boolean;
}

export function revealAt(motion: TextMotion, localMs: number, pieceMs: number, out: RevealMoment): RevealMoment {
  const length = Math.max(1, motion.durationMs);
  const enterProgress = motion.when !== 'out' ? clampUnit((localMs - motion.delayMs) / length) : 1;
  const exitProgress = motion.when !== 'in' ? clampUnit((localMs - (pieceMs - length)) / length) : 0;
  out.moving = enterProgress < 1 || exitProgress > 0;
  out.entering = enterProgress < 1;
  out.share = enterProgress < 1 ? enterProgress : exitProgress;
  return out;
}
