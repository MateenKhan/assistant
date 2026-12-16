import type { EditorHost, EditorStorage } from './contract';
import { DEFAULT_LOCKED_LINK, LOCKED_PLAN } from './plan';

export const DEFAULT_STORAGE: EditorStorage = { databaseName: 'airtajal-video-editor', keyPrefix: 'airtajal-ve:' };

export const STANDALONE_HOST: EditorHost = {
  name: 'standalone',
  plan: LOCKED_PLAN,
  account: LOCKED_PLAN,
  lockedLink: DEFAULT_LOCKED_LINK,
  closable: false,
  storage: DEFAULT_STORAGE,
  fileExtension: '.avef',
  fileKind: 'film',
  soundKindsFirst: ['effects', 'music-beat', 'stings'],
};
