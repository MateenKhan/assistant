import { ACCOUNT_GATE } from './account-gate';
import type { EditorHost } from './contract';

export const STANDALONE_HOST: EditorHost = {
  name: 'standalone',
  account: ACCOUNT_GATE,
  closable: false,
  soundKindsFirst: ['effects', 'music-beat', 'stings'],
};
