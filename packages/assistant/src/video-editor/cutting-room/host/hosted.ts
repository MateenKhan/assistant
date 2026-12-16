import { installedHost, onEditorHost } from './current';

export let SOUND_LIBRARY_BASE_URL = '';

onEditorHost((host) => {
  SOUND_LIBRARY_BASE_URL = host.soundLibraryUrl ?? '';
});

export function soundLibraryUrl(): string | null {
  return installedHost()?.soundLibraryUrl ?? null;
}

export function hasSoundLibrary(): boolean {
  return soundLibraryUrl() !== null;
}
