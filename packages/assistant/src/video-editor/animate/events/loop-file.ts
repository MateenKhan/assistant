import {
  clampedCount,
  type EventLoop,
  isHexColour,
  LOOP_KINDS,
  type LoopKind,
  type LoopPalette,
  type LoopTiming,
  MAX_BEAT_EVERY,
} from './loop-model';
import { replaceLoops, useEventLoops } from './loop-store';

const MAX_SAVED_LOOPS = 200;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function paletteOf(raw: unknown): LoopPalette | null {
  if (!isRecord(raw)) return null;
  if (raw.kind === 'rainbow') return { kind: 'rainbow' };
  if (raw.kind === 'shades' && isHexColour(raw.base)) return { kind: 'shades', base: raw.base };
  if (raw.kind === 'blend' && isHexColour(raw.from) && isHexColour(raw.to)) return { kind: 'blend', from: raw.from, to: raw.to };
  if (raw.kind === 'list' && Array.isArray(raw.colours)) return { kind: 'list', colours: raw.colours.filter(isHexColour) };
  return null;
}

function timingOf(raw: unknown): LoopTiming | null {
  if (!isRecord(raw)) return null;
  if (raw.kind === 'even') return { kind: 'even' };
  if (raw.kind === 'beats' && finite(raw.every))
    return {
      kind: 'beats',
      every: Math.min(MAX_BEAT_EVERY, Math.max(1, Math.round(raw.every))),
    };
  return null;
}

function overridesOf(raw: unknown): Record<number, string> {
  if (!isRecord(raw)) return {};
  const kept: Record<number, string> = {};
  for (const [key, value] of Object.entries(raw)) if (Number.isInteger(Number(key)) && isHexColour(value)) kept[Number(key)] = value;
  return kept;
}

export function parsedLoop(raw: unknown, eventIds: ReadonlySet<number>): EventLoop | null {
  if (!isRecord(raw)) return null;
  const kind = LOOP_KINDS.find((one: LoopKind) => one === raw.kind);
  const palette = paletteOf(raw.palette);
  const timing = timingOf(raw.timing);
  const { id, cupboardId, startSeconds, endSeconds, count } = raw;
  if (!kind || !palette || !timing || typeof id !== 'string' || typeof cupboardId !== 'string') return null;
  if (!finite(startSeconds) || !finite(endSeconds) || !finite(count) || endSeconds <= startSeconds || startSeconds < 0) return null;
  const ids = Array.isArray(raw.eventIds) ? raw.eventIds.filter((one): one is number => finite(one) && eventIds.has(one)) : [];
  return {
    id,
    kind,
    cupboardId,
    startSeconds,
    endSeconds,
    count: clampedCount(count),
    timing,
    palette,
    overrides: overridesOf(raw.overrides),
    eventIds: ids,
  };
}

export function savedEventLoops(): readonly EventLoop[] | undefined {
  const { loops } = useEventLoops.getState();
  return loops.length > 0 ? loops : undefined;
}

export function loadEventLoops(raw: unknown, eventIds: ReadonlySet<number>): void {
  const loops = Array.isArray(raw)
    ? raw.slice(0, MAX_SAVED_LOOPS).flatMap((one) => {
        const loop = parsedLoop(one, eventIds);
        return loop ? [loop] : [];
      })
    : [];
  replaceLoops(loops);
}
