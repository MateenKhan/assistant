import { create } from 'zustand';
import type { SafeShares } from './film-shapes';

type SafePreview = { readonly safe: SafeShares | null };

export const useSafePreview = create<SafePreview>(() => ({ safe: null }));

export function showSafeArea(safe: SafeShares | null): void {
  if (useSafePreview.getState().safe !== safe) useSafePreview.setState({ safe });
}
