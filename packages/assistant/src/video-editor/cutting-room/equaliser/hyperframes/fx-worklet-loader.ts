const ready = new WeakSet<BaseAudioContext>();
const loading = new WeakMap<BaseAudioContext, Promise<boolean>>();

export function fxWorkletsReady(context: BaseAudioContext): boolean {
  return ready.has(context);
}

export function ensureFxWorklets(context: BaseAudioContext): Promise<boolean> {
  const known = loading.get(context);
  if (known) return known;
  const made = (async () => {
    if (!context.audioWorklet) return false;
    try {
      await context.audioWorklet.addModule(new URL('./fx-worklets.js', import.meta.url).href);
      ready.add(context);
      return true;
    } catch {
      loading.delete(context);
      return false;
    }
  })();
  loading.set(context, made);
  return made;
}
