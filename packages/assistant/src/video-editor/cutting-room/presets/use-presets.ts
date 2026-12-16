import { create } from 'zustand';
import { type BodyOf, makePreset, PRESET_MOST_BYTES, type Preset, type PresetKind, presetBytes, presetName } from './preset-record';
import { presetStore, presetsFromCloud } from './presets-source';

type PresetsState = { readonly presets: readonly Preset[]; readonly loaded: boolean; readonly failure: string | null };

export const usePresets = create<PresetsState>(() => ({ presets: [], loaded: false, failure: null }));

export const KIND_NAMES: Readonly<Record<PresetKind, string>> = {
  'text-style': 'Text style',
  animation: 'Animation',
  effect: 'Effect',
  'text-template': 'Template',
  'film-template': 'Film template',
};

const KEEP_FAILED = 'The preset could not be kept on this device.';
const TOO_LARGE = 'This piece has too many settings to keep as one preset.';

function newPresetId(): string {
  return `preset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function nextPresetName(presets: readonly Preset[], kind: PresetKind): string {
  const names = new Set(presets.map((each) => each.name));
  let number = presets.filter((each) => each.kind === kind).length + 1;
  while (names.has(`${KIND_NAMES[kind]} ${number}`)) number += 1;
  return `${KIND_NAMES[kind]} ${number}`;
}

function failed(): void {
  usePresets.setState({ failure: KEEP_FAILED });
}

export async function loadPresets(): Promise<void> {
  try {
    usePresets.setState({ presets: await presetStore().list(), loaded: true });
  } catch {
    usePresets.setState({ loaded: true });
    return;
  }
  if (await presetsFromCloud()) usePresets.setState({ presets: await presetStore().list() });
}

export function savePreset<K extends PresetKind>(kind: K, body: BodyOf<K>, typedName?: string): Preset | null {
  const name = presetName(typedName) ?? nextPresetName(usePresets.getState().presets, kind);
  const preset = makePreset(kind, newPresetId(), name, body, Date.now());
  if (presetBytes(preset) > PRESET_MOST_BYTES) {
    usePresets.setState({ failure: TOO_LARGE });
    return null;
  }
  usePresets.setState((state) => ({ presets: [...state.presets, preset], failure: null }));
  presetStore().create(preset).catch(failed);
  return preset;
}

export function renamePreset(id: string, typed: string): void {
  const name = presetName(typed);
  if (name === null) return;
  usePresets.setState((state) => ({ presets: state.presets.map((each) => (each.id === id ? { ...each, name } : each)) }));
  presetStore().rename(id, name).catch(failed);
}

export function deletePreset(id: string): void {
  usePresets.setState((state) => ({ presets: state.presets.filter((each) => each.id !== id) }));
  presetStore().remove(id).catch(failed);
}
