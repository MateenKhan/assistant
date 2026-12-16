export type ConflictPlan = 'reload' | 'keep-copy-then-reload' | 'hold';

export type ConflictFacts = { readonly changed: boolean; readonly mayKeep: boolean };

export const CONFLICT_COPY_SUFFIX = 'my changes';

export const HOLD_WORDS =
  'Someone else saved this shared project meanwhile. Sign in to keep your changes as a project of your own; until then they stay here and are not saved.';

export const COPY_FAILED_WORDS =
  'Someone else saved this shared project meanwhile, and your changes could not be kept as a project of your own; they stay here and are not saved.';

export function conflictPlan({ changed, mayKeep }: ConflictFacts): ConflictPlan {
  if (!changed) return 'reload';
  return mayKeep ? 'keep-copy-then-reload' : 'hold';
}

export function conflictCopyName(title: string): string {
  return `${title.trim()} (${CONFLICT_COPY_SUFFIX})`;
}

export function keptCopyWords(copyName: string): string {
  return `Someone else saved this shared project meanwhile; their newer version is shown. Your changes are kept in your projects as "${copyName}".`;
}
