export type SamplePainter = (elapsedMs: number) => void;

const painters = new Set<SamplePainter>();
let handle = 0;
let startedAt = 0;

const STILL_QUERY = '(prefers-reduced-motion: reduce)';

function stillWanted(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(STILL_QUERY).matches;
}

function frame(now: number): void {
  for (const paint of painters) paint(now - startedAt);
  handle = painters.size > 0 ? requestAnimationFrame(frame) : 0;
}

export function addSamplePainter(paint: SamplePainter, stillAtMs: number): () => void {
  if (stillWanted()) {
    paint(stillAtMs);
    return () => undefined;
  }
  painters.add(paint);
  paint(0);
  if (handle === 0) {
    startedAt = performance.now();
    handle = requestAnimationFrame(frame);
  }
  return () => {
    painters.delete(paint);
    if (painters.size === 0 && handle !== 0) {
      cancelAnimationFrame(handle);
      handle = 0;
    }
  };
}
