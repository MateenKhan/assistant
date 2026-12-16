import { installedHost } from '../host/current';
import { DEFAULT_STORAGE } from '../host/standalone';

export const LEGACY_KEY_NAMES: Readonly<Record<string, string>> = {
  'unsaved-': 'interior-cutting-room-unsaved-',
  'animate-history-parts': 'interior-animate-history-parts',
  'display-unit': 'interior-studio:display-unit',
  'drive-multiplier': 'interior-studio.driveMultiplier',
  'joystick-fields-open': 'interior-studio.joystickFieldsOpen',
};

export function storageSettings(): { readonly databaseName: string; readonly keyPrefix: string } {
  return installedHost()?.storage ?? DEFAULT_STORAGE;
}

export function databaseName(): string {
  return storageSettings().databaseName;
}

export function keyOf(name: string): string {
  const prefix = storageSettings().keyPrefix;
  if (prefix === '') return LEGACY_KEY_NAMES[name] ?? name;
  return `${prefix}${name}`;
}
