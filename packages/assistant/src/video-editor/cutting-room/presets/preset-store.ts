import type { Preset } from './preset-record';

export interface PresetStore {
  readonly list: () => Promise<readonly Preset[]>;
  readonly create: (preset: Preset) => Promise<void>;
  readonly rename: (id: string, name: string) => Promise<void>;
  readonly remove: (id: string) => Promise<void>;
}
