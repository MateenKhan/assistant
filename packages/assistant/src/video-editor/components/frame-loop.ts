export type FrameFn = (now: number) => void;

const subscribers = new Set<FrameFn>();
let handle = 0;
let pumping = false;

function pump(now: number): void {
  handle = 0;
  pumping = true;
  for (const fn of Array.from(subscribers)) {
    if (subscribers.has(fn)) fn(now);
  }
  pumping = false;
  if (subscribers.size > 0) handle = requestAnimationFrame(pump);
}

export function onFrame(fn: FrameFn): () => void {
  subscribers.add(fn);
  if (handle === 0 && !pumping && typeof requestAnimationFrame === 'function') {
    handle = requestAnimationFrame(pump);
  }
  return () => {
    subscribers.delete(fn);
    if (subscribers.size === 0 && handle !== 0) {
      cancelAnimationFrame(handle);
      handle = 0;
    }
  };
}

export function afterFrames(frames: number, fn: () => void): () => void {
  let left = Math.max(1, Math.floor(frames));
  const stop = onFrame(() => {
    left -= 1;
    if (left > 0) return;
    stop();
    fn();
  });
  return stop;
}

export function frameSubscriberCount(): number {
  return subscribers.size;
}

export function frameLoopRunning(): boolean {
  return handle !== 0 || pumping;
}
