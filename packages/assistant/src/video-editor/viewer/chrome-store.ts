import { create } from 'zustand';
import { DEFAULT_DRIVE_MULTIPLIER } from '../components/drive-multiplier';
import type { GestureRegion } from './gesture-chrome';
import { keyOf } from '../cutting-room/storage/storage-keys';

export const CHROME_KEYS = [
  'showCube',
  'showUnits',
  'showJoystick',
  'showOperate',
] as const;

export type ChromeKey = (typeof CHROME_KEYS)[number];

export type ChromeVisibility = Record<ChromeKey, boolean>;

export const SUPPRESSED_CHROME_KEYS: readonly ChromeKey[] = CHROME_KEYS;

export function hiddenChrome<K extends string>(keys: readonly K[]): Record<K, boolean> {
  return Object.fromEntries(keys.map((key) => [key, false])) as Record<K, boolean>;
}

export const CHROME_HIDDEN_ON_LOAD: ChromeVisibility = hiddenChrome(CHROME_KEYS);

type ChromeStore = {
  showCube: boolean;
  toggleCube: () => void;

  showFloor: boolean;
  showUnits: boolean;
  toggleUnits: () => void;
  toggleFloor: () => void;

  setCorner: (shown: boolean) => void;

  showMasonry: boolean;
  toggleMasonry: () => void;

  showJoystick: boolean;
  toggleJoystick: () => void;

  showOperate: boolean;
  toggleOperate: () => void;

  toolbarOpen: boolean;
  toggleToolbar: () => void;

  driveMultiplier: number;
  setDriveMultiplier: (value: number) => void;

  joystickFieldsOpen: boolean;
  toggleJoystickFields: () => void;

  chromeSuppressed: boolean;
  suppressedChrome: ChromeVisibility | null;
  setChromeSuppressed: (suppressed: boolean) => void;

  gestureManipulating: boolean;
  gestureRegion: GestureRegion | null;
  setGesture: (manipulating: boolean, region: GestureRegion | null) => void;

  scrubFadeCount: number;
  bumpScrubFading: (delta: 1 | -1) => void;
};

export function isScrubFading(state: Pick<ChromeStore, 'scrubFadeCount'>): boolean {
  return state.scrubFadeCount > 0;
}

const MULTIPLIER_KEY = 'drive-multiplier';

function readDriveMultiplier(): number {
  try {
    const raw = globalThis.localStorage?.getItem(keyOf(MULTIPLIER_KEY));
    if (raw === null || raw === undefined) return DEFAULT_DRIVE_MULTIPLIER;
    const value = Number(raw);
    return Number.isFinite(value) ? value : DEFAULT_DRIVE_MULTIPLIER;
  } catch {
    return DEFAULT_DRIVE_MULTIPLIER;
  }
}

function writeDriveMultiplier(value: number): void {
  try {
    globalThis.localStorage?.setItem(keyOf(MULTIPLIER_KEY), String(value));
  } catch {
    /* keep: does nothing: A refused write costs the preference, not the session. */
  }
}

const JOYSTICK_FIELDS_KEY = 'joystick-fields-open';

function readJoystickFieldsOpen(): boolean {
  try {
    return globalThis.localStorage?.getItem(keyOf(JOYSTICK_FIELDS_KEY)) === 'true';
  } catch {
    return false;
  }
}

function writeJoystickFieldsOpen(value: boolean): void {
  try {
    globalThis.localStorage?.setItem(keyOf(JOYSTICK_FIELDS_KEY), String(value));
  } catch {
    /* keep: does nothing: A refused write costs the preference, not the session. */
  }
}

function writeChrome<K extends keyof ChromeVisibility>(
  state: ChromeStore,
  key: K,
  value: boolean
): Partial<ChromeStore> {
  if (state.suppressedChrome) {
    return { suppressedChrome: { ...state.suppressedChrome, [key]: value } };
  }
  return { [key]: value } as Partial<ChromeStore>;
}

function flipChrome<K extends keyof ChromeVisibility>(
  state: ChromeStore,
  key: K
): Partial<ChromeStore> {
  const current = state.suppressedChrome ? state.suppressedChrome[key] : state[key];
  return writeChrome(state, key, !current);
}

export function trueChrome<K extends keyof ChromeVisibility>(
  state: Pick<ChromeStore, K | 'suppressedChrome'>,
  key: K
): boolean {
  return state.suppressedChrome ? state.suppressedChrome[key] : state[key];
}

export function chromeVisible<K extends keyof ChromeVisibility>(
  state: Pick<ChromeStore, K | 'suppressedChrome' | 'gestureManipulating' | 'gestureRegion'>,
  key: K
): boolean {
  if (!state[key]) return false;
  if (!state.gestureManipulating) return true;
  if (key === 'showJoystick' && state.gestureRegion === 'joystick') return true;
  return false;
}

export const useChromeStore = create<ChromeStore>((set) => ({
  ...CHROME_HIDDEN_ON_LOAD,

  toggleCube: () => set((state) => flipChrome(state, 'showCube')),

  toggleOperate: () => set((state) => flipChrome(state, 'showOperate')),

  showFloor: true,
  toggleFloor: () => set((state) => ({ showFloor: !state.showFloor })),
  toggleUnits: () => set((state) => flipChrome(state, 'showUnits')),
  setCorner: (shown) =>
    set((state) =>
      state.suppressedChrome
        ? { suppressedChrome: { ...state.suppressedChrome, showUnits: shown, showCube: shown } }
        : { showUnits: shown, showCube: shown }
    ),

  showMasonry: true,
  toggleMasonry: () => set((state) => ({ showMasonry: !state.showMasonry })),

  toggleJoystick: () => set((state) => flipChrome(state, 'showJoystick')),

  toolbarOpen: false,
  toggleToolbar: () => set((state) => ({ toolbarOpen: !state.toolbarOpen })),

  driveMultiplier: readDriveMultiplier(),
  setDriveMultiplier: (value) =>
    set(() => {
      if (!Number.isFinite(value)) return {};
      writeDriveMultiplier(value);
      return { driveMultiplier: value };
    }),

  joystickFieldsOpen: readJoystickFieldsOpen(),
  toggleJoystickFields: () =>
    set((state) => {
      const joystickFieldsOpen = !state.joystickFieldsOpen;
      writeJoystickFieldsOpen(joystickFieldsOpen);
      return { joystickFieldsOpen };
    }),

  chromeSuppressed: false,
  suppressedChrome: null,
  setChromeSuppressed: (suppressed) =>
    set((state) => {
      if (suppressed) {
        if (state.suppressedChrome) return {};
        return {
          chromeSuppressed: true,
          suppressedChrome: Object.fromEntries(
            CHROME_KEYS.map((key) => [key, state[key]])
          ) as ChromeVisibility,
          ...CHROME_HIDDEN_ON_LOAD,
        };
      }
      if (!state.suppressedChrome) return {};
      return { chromeSuppressed: false, suppressedChrome: null, ...state.suppressedChrome };
    }),

  gestureManipulating: false,
  gestureRegion: null,
  setGesture: (manipulating, region) =>
    set({ gestureManipulating: manipulating, gestureRegion: manipulating ? region : null }),

  scrubFadeCount: 0,
  bumpScrubFading: (delta) => set((state) => ({ scrubFadeCount: Math.max(0, state.scrubFadeCount + delta) })),
}));
