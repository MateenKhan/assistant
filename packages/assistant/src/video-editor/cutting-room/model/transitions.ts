import { isTransitionKind, NO_TRANSITION } from '../transitions/transition-table';
import { clipDurationMs, cutTimesMs, type Clip, type Edit } from './timeline';
import type { Transition } from './transition-types';

export type { Transition } from './transition-types';

export type LiveTransition = { readonly fromId: string; readonly toId: string; readonly kind: string; readonly index: number; readonly joinMs: number; readonly lengthMs: number };

export type TransitionMoment = { readonly live: LiveTransition; readonly progress: number; readonly fromLocalMs: number; readonly toLocalMs: number };

const HALF = 2;
const NO_TRANSITIONS: readonly Transition[] = Object.freeze([]);
const NO_LIVE: readonly LiveTransition[] = Object.freeze([]);
const liveCache = new WeakMap<readonly Clip[], WeakMap<readonly Transition[], readonly LiveTransition[]>>();

export function transitionsOf(edit: Pick<Edit, 'transitions'>): readonly Transition[] {
  return edit.transitions ?? NO_TRANSITIONS;
}

export function longestTransitionMs(from: Clip, to: Clip): number {
  return Math.min(clipDurationMs(from), clipDurationMs(to)) / HALF;
}

function computeLive(clips: readonly Clip[], transitions: readonly Transition[]): readonly LiveTransition[] {
  if (transitions.length === 0) return NO_LIVE;
  const indexOf = new Map(clips.map((clip, index) => [clip.id, index]));
  const cuts = cutTimesMs(clips);
  const live: LiveTransition[] = [];
  const taken = new Set<number>();
  for (const transition of transitions) {
    const index = indexOf.get(transition.fromId);
    if (index === undefined || taken.has(index) || clips[index + 1]?.id !== transition.toId || !isTransitionKind(transition.kind)) continue;
    const lengthMs = Math.min(transition.lengthMs, longestTransitionMs(clips[index], clips[index + 1]));
    if (!(lengthMs > 0)) continue;
    taken.add(index);
    live.push({ fromId: transition.fromId, toId: transition.toId, kind: transition.kind, index, joinMs: cuts[index + 1], lengthMs });
  }
  return live.sort((one, other) => one.index - other.index);
}

export function liveTransitions(edit: Pick<Edit, 'clips' | 'transitions'>): readonly LiveTransition[] {
  const transitions = transitionsOf(edit);
  if (transitions.length === 0) return NO_LIVE;
  let byTransitions = liveCache.get(edit.clips);
  if (!byTransitions) {
    byTransitions = new WeakMap();
    liveCache.set(edit.clips, byTransitions);
  }
  const known = byTransitions.get(transitions);
  if (known) return known;
  const live = computeLive(edit.clips, transitions);
  byTransitions.set(transitions, live);
  return live;
}

export function transitionStartMs(live: LiveTransition): number {
  return live.joinMs - live.lengthMs / HALF;
}

export function transitionEndMs(live: LiveTransition): number {
  return live.joinMs + live.lengthMs / HALF;
}

export function transitionMomentAt(edit: Pick<Edit, 'clips' | 'transitions'>, timeMs: number): TransitionMoment | null {
  const live = liveTransitions(edit);
  let low = 0;
  let high = live.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (transitionStartMs(live[middle]) <= timeMs) low = middle + 1;
    else high = middle;
  }
  const found = live[low - 1];
  if (!found || timeMs >= transitionEndMs(found)) return null;
  const startMs = transitionStartMs(found);
  const fromStartMs = found.joinMs - clipDurationMs(edit.clips[found.index]);
  return { live: found, progress: (timeMs - startMs) / found.lengthMs, fromLocalMs: timeMs - fromStartMs, toLocalMs: timeMs - found.joinMs };
}

export function transitionEdgesMs(edit: Pick<Edit, 'clips' | 'transitions'>): number[] {
  return liveTransitions(edit).flatMap((live) => [transitionStartMs(live), transitionEndMs(live)]);
}

export function transitionAtJoin(edit: Pick<Edit, 'clips' | 'transitions'>, fromId: string): LiveTransition | null {
  return liveTransitions(edit).find((live) => live.fromId === fromId) ?? null;
}

export function withTransition(edit: Edit, fromId: string, toId: string, kind: string, lengthMs: number): Edit {
  const index = edit.clips.findIndex((clip) => clip.id === fromId);
  if (index < 0 || edit.clips[index + 1]?.id !== toId) return edit;
  const kept = liveTransitions(edit)
    .filter((live) => live.fromId !== fromId)
    .map((live): Transition => ({ fromId: live.fromId, toId: live.toId, kind: live.kind, lengthMs: live.lengthMs }));
  const longest = longestTransitionMs(edit.clips[index], edit.clips[index + 1]);
  const next = kind === NO_TRANSITION || !isTransitionKind(kind) ? kept : [...kept, { fromId, toId, kind, lengthMs: Math.min(Math.max(0, lengthMs), longest) }];
  const { transitions: _transitions, ...rest } = edit;
  return next.length > 0 ? { ...rest, transitions: next } : rest;
}

function readTransition(saved: unknown): Transition[] {
  if (typeof saved !== 'object' || saved === null) return [];
  const { fromId, toId, kind, lengthMs } = saved as Record<string, unknown>;
  if (typeof fromId !== 'string' || typeof toId !== 'string' || !isTransitionKind(kind) || typeof lengthMs !== 'number' || !Number.isFinite(lengthMs) || lengthMs <= 0) return [];
  return [{ fromId, toId, kind, lengthMs }];
}

export function restoredTransitions(saved: unknown): readonly Transition[] {
  return Array.isArray(saved) ? saved.flatMap(readTransition) : NO_TRANSITIONS;
}

export type FadeSpan = { readonly fromMs: number; readonly toMs: number };

export type CrossFade = { readonly earlyMs: number; readonly lateMs: number; readonly fadeIn: FadeSpan | null; readonly fadeOut: FadeSpan | null };

const NO_CROSS_FADE: CrossFade = Object.freeze({ earlyMs: 0, lateMs: 0, fadeIn: null, fadeOut: null });

function spanOf(live: LiveTransition): FadeSpan {
  return { fromMs: transitionStartMs(live), toMs: transitionEndMs(live) };
}

export function crossFadeOf(edit: Pick<Edit, 'clips' | 'transitions'>, index: number): CrossFade {
  const live = liveTransitions(edit);
  if (live.length === 0) return NO_CROSS_FADE;
  const before = live.find((each) => each.index === index - 1) ?? null;
  const after = live.find((each) => each.index === index) ?? null;
  if (!before && !after) return NO_CROSS_FADE;
  const clip = edit.clips[index];
  const roomBeforeMs = clip.kind === 'take' ? clip.inMs / clip.speed : 0;
  const roomAfterMs = clip.kind === 'take' ? (clip.sourceMs - clip.outMs) / clip.speed : 0;
  return {
    earlyMs: before ? Math.min(before.lengthMs / HALF, roomBeforeMs) : 0,
    lateMs: after ? Math.min(after.lengthMs / HALF, roomAfterMs) : 0,
    fadeIn: before ? spanOf(before) : null,
    fadeOut: after ? spanOf(after) : null,
  };
}

export function crossFadeGainAt(fade: CrossFade, timeMs: number): number {
  const rising = fade.fadeIn && timeMs < fade.fadeIn.toMs ? Math.max(0, (timeMs - fade.fadeIn.fromMs) / (fade.fadeIn.toMs - fade.fadeIn.fromMs)) : 1;
  const falling = fade.fadeOut && timeMs > fade.fadeOut.fromMs ? Math.max(0, (fade.fadeOut.toMs - timeMs) / (fade.fadeOut.toMs - fade.fadeOut.fromMs)) : 1;
  return Math.min(rising, falling);
}
