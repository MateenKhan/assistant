export type ShareStep = 'sign-in' | 'upgrade' | 'unreachable' | 'open' | 'save' | 'empty';

export type ShareFacts = {
  readonly signedIn: boolean;
  readonly mode: string;
  readonly documentId: string | null;
  readonly savedOnce: boolean;
};

export function shareStep({ signedIn, mode, documentId, savedOnce }: ShareFacts): ShareStep {
  if (!signedIn || mode === 'signed-out') return 'sign-in';
  if (mode === 'device') return 'upgrade';
  if (mode !== 'online') return 'unreachable';
  if (documentId !== null) return 'open';
  return savedOnce ? 'empty' : 'save';
}
