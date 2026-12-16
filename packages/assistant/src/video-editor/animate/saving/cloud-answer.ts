import type { CloudMode, PlanPrompt } from '../legacy/cutting-room/cloud/cloud-state';

export type CloudReading = { readonly mode: CloudMode; readonly quota: PlanPrompt | null };

export type CloudOutcome = 'saved' | 'needs-sign-in' | 'needs-plan' | 'unreachable';

export function onlineAllowed(mode: CloudMode): boolean {
  return mode === 'online';
}

export function outcomeOf(before: CloudReading, after: CloudReading): CloudOutcome {
  if (after.mode === 'signed-out') return 'needs-sign-in';
  if (after.mode === 'device') return 'needs-plan';
  if (after.quota !== null && after.quota !== before.quota) return 'needs-plan';
  if (after.mode !== 'online') return 'unreachable';
  return 'saved';
}
