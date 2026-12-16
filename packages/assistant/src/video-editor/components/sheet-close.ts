import { createContext, useContext } from 'react';

const SheetCloseContext = createContext<(() => void) | null>(null);

export const SheetCloseProvider = SheetCloseContext.Provider;

export function useSheetClose(): (() => void) | null {
  return useContext(SheetCloseContext);
}
