import { createContext, useContext } from 'react';
import { WINDOW_DEFAULTS, type WindowSettings, type WindowWidth } from './window-settings';

export type WindowContextValue = {
  readonly settings: WindowSettings;
  readonly width: WindowWidth;
  readonly openInfo: () => void;
};

const OUTSIDE: WindowContextValue = { settings: WINDOW_DEFAULTS, width: 'wide', openInfo: () => undefined };

export const WindowContext = createContext<WindowContextValue>(OUTSIDE);

export function useWindow(): WindowContextValue {
  return useContext(WindowContext);
}
