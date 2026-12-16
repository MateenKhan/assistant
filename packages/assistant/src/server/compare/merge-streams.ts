type Pulled<T> = { index: number; step: IteratorResult<T, void> };

export async function* mergeStreams<T>(sources: readonly AsyncGenerator<T, void>[]): AsyncGenerator<T, void> {
  const pull = (index: number): Promise<Pulled<T>> =>
    (sources[index] as AsyncGenerator<T, void>).next().then((step) => ({ index, step }));
  const pending = new Map<number, Promise<Pulled<T>>>(sources.map((_, index) => [index, pull(index)]));
  try {
    while (pending.size > 0) {
      const { index, step } = await Promise.race(pending.values());
      if (step.done) {
        pending.delete(index);
        continue;
      }
      pending.set(index, pull(index));
      yield step.value;
    }
  } finally {
    for (const index of pending.keys()) void sources[index]?.return(undefined);
  }
}
