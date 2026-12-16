import { create } from 'zustand';
import type { TakeFact } from './reconcile';

export type AwaitedTake = TakeFact & { readonly name: string };

type AwaitedState = { readonly awaited: readonly AwaitedTake[] };

export const useAwaited = create<AwaitedState>(() => ({ awaited: [] }));

const NONE: readonly AwaitedTake[] = [];

export function setAwaited(awaited: readonly AwaitedTake[]): void {
  useAwaited.setState({ awaited: awaited.length === 0 ? NONE : awaited });
}

export function forgetAwaited(id: string): void {
  useAwaited.setState((state) => (state.awaited.some((take) => take.id === id) ? { awaited: state.awaited.filter((take) => take.id !== id) } : state));
}

export function withAwaited(takes: readonly TakeFact[], awaited: readonly AwaitedTake[] = useAwaited.getState().awaited): readonly TakeFact[] {
  if (awaited.length === 0) return takes;
  const present = new Set(takes.map((take) => take.id));
  const missing = awaited.filter((take) => !present.has(take.id));
  return missing.length === 0 ? takes : [...takes, ...missing];
}

export function missingOf(takes: readonly { readonly id: string }[], awaited: readonly AwaitedTake[]): readonly AwaitedTake[] {
  if (awaited.length === 0) return NONE;
  const present = new Set(takes.map((take) => take.id));
  return awaited.filter((take) => !present.has(take.id));
}

export function awaitedName(id: string): string {
  return useAwaited.getState().awaited.find((take) => take.id === id)?.name ?? '';
}
