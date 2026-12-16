import type { Look } from '../look/look';

export type EventLookSpan = { readonly startMs: number; readonly endMs: number; readonly look: Look };

export type EventLooks = { readonly looks: readonly EventLookSpan[]; readonly flashes: readonly EventLookSpan[] };

function lastStartingBy(spans: readonly EventLookSpan[], timeMs: number): number {
  let low = 0;
  let high = spans.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (spans[middle].startMs <= timeMs) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}

function coveringLook(spans: readonly EventLookSpan[], timeMs: number): Look | null {
  const at = lastStartingBy(spans, timeMs);
  return at >= 0 && spans[at].endMs > timeMs ? spans[at].look : null;
}

export function eventLookAt(looks: EventLooks | undefined, timeMs: number): Look | null {
  if (!looks) return null;
  return coveringLook(looks.flashes, timeMs) ?? coveringLook(looks.looks, timeMs);
}

export function withEventLook<T extends { readonly look: Look }>(pictures: T[], looks: EventLooks | undefined, timeMs: number): T[] {
  const look = eventLookAt(looks, timeMs);
  if (look === null) return pictures;
  for (let index = 0; index < pictures.length; index += 1) pictures[index] = { ...pictures[index], look };
  return pictures;
}
