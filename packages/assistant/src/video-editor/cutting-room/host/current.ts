import type { EditorHost } from './contract';

const NO_HOST = 'The film editor has no host: wrap it in EditorHostProvider or call installEditorHost first.';

let installed: EditorHost | null = null;

export function installEditorHost(host: EditorHost): void {
  installed = host;
}

export function editorHost(): EditorHost {
  if (installed === null) throw new Error(NO_HOST);
  return installed;
}
