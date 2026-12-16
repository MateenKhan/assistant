const running = new Set<Promise<unknown>>();

export function trackKeep<T>(work: Promise<T>): Promise<T> {
  running.add(work);
  work.then(
    () => running.delete(work),
    () => running.delete(work),
  );
  return work;
}

export async function keepsSettled(): Promise<boolean> {
  const waiting = [...running];
  await Promise.allSettled(waiting);
  return waiting.length > 0;
}
