import type { EditorHost, VideoEditorHost } from './contract';
import { resolveHost } from './resolve';

const NO_HOST = 'The film editor has no host: wrap it in EditorHostProvider or call installEditorHost first.';

type HostListener = (host: EditorHost) => void;

let installed: EditorHost | null = null;
const listeners = new Set<HostListener>();

export function installEditorHost(host: VideoEditorHost): EditorHost {
  const resolved = resolveHost(host);
  installed = resolved;
  listeners.forEach((listener) => listener(resolved));
  return resolved;
}

export function editorHost(): EditorHost {
  if (installed === null) throw new Error(NO_HOST);
  return installed;
}

export function installedHost(): EditorHost | null {
  return installed;
}

export function onEditorHost(listener: HostListener): () => void {
  listeners.add(listener);
  if (installed !== null) listener(installed);
  return () => listeners.delete(listener);
}
