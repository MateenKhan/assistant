import { createContext, useCallback, useContext, useRef } from 'react';
import { useCutting } from '../model/edit-store';
import type { History } from '../model/history';
import type { Edit } from '../model/timeline';

export const SheetDiscard = createContext<(() => void) | null>(null);

export function useSheetDiscard(): (() => void) | null {
  return useContext(SheetDiscard);
}

export function useDiscardSinceOpen(openKey: string | null, close: () => void): () => void {
  const opened = useRef<{ key: string | null; history: History<Edit> | null }>({ key: null, history: null });
  if (opened.current.key !== openKey) opened.current = { key: openKey, history: openKey === null ? null : useCutting.getState().history };
  return useCallback(() => {
    const before = opened.current.history;
    if (before && useCutting.getState().history !== before) useCutting.setState({ history: before });
    close();
  }, [close]);
}
