export const SCRUB_HOLD_MS = 300;

let lastScrubMs = Number.NEGATIVE_INFINITY;

export function markScrubbed(nowMs: number): void {
  lastScrubMs = nowMs;
}

export function scrubbingAt(nowMs: number): boolean {
  return nowMs - lastScrubMs < SCRUB_HOLD_MS;
}
