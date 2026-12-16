export type Steps<T> = Generator<void, T, void>;

const SLICE_MS = 8;

export function finish<T>(steps: Steps<T>): T {
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
  }
}

export async function sliced<T>(steps: Steps<T>, pause: () => Promise<void>): Promise<T> {
  let start = performance.now();
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
    if (performance.now() - start >= SLICE_MS) {
      await pause();
      start = performance.now();
    }
  }
}
