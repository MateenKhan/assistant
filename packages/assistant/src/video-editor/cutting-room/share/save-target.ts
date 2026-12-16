export type SaveTarget = 'own-project' | 'shared-owner' | 'nowhere';

export type SaveFacts = { readonly sharedOpen: boolean; readonly access: 'view' | 'edit'; readonly signedIn: boolean };

export function saveTarget({ sharedOpen, access, signedIn }: SaveFacts): SaveTarget {
  if (!sharedOpen) return 'own-project';
  return access === 'edit' && signedIn ? 'shared-owner' : 'nowhere';
}
