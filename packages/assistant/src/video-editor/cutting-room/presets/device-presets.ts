import { keptStore } from '../storage/take-store';
import { readPresets, type Preset } from './preset-record';
import type { PresetStore } from './preset-store';

export const PRESETS_KEY = 'presets';

let queue: Promise<unknown> = Promise.resolve();

function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
}

async function stored(): Promise<Preset[]> {
  const store = await keptStore();
  return readPresets(await store.state(PRESETS_KEY));
}

function changed(change: (presets: Preset[]) => Preset[]): Promise<void> {
  return inTurn(async () => {
    const store = await keptStore();
    await store.putState(PRESETS_KEY, change(readPresets(await store.state(PRESETS_KEY))));
  });
}

export const DEVICE_PRESETS: PresetStore = {
  list: () => inTurn(stored),
  create: (preset) => changed((presets) => [...presets.filter((each) => each.id !== preset.id), preset]),
  rename: (id, name) => changed((presets) => presets.map((each) => (each.id === id ? { ...each, name } : each))),
  remove: (id) => changed((presets) => presets.filter((each) => each.id !== id)),
};
