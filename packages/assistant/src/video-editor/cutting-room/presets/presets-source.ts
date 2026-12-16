import { syncedPresets, syncPresets } from '../cloud/preset-sync';
import { PLATFORM_FORMAT_CONFIRMED } from '../storage/platform-format';
import { DEVICE_PRESETS } from './device-presets';
import type { PresetStore } from './preset-store';

const SYNCED_PRESETS = syncedPresets(DEVICE_PRESETS, () => void syncPresets(DEVICE_PRESETS));

export function presetStore(): PresetStore {
  return PLATFORM_FORMAT_CONFIRMED ? SYNCED_PRESETS : DEVICE_PRESETS;
}

export async function presetsFromCloud(): Promise<boolean> {
  return PLATFORM_FORMAT_CONFIRMED ? syncPresets(DEVICE_PRESETS) : false;
}
