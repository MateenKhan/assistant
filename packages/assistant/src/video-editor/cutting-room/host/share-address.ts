import type { SharedRef } from './contract';
import { installedHost, onEditorHost } from './current';

export type { SharedRef } from './contract';

export const SHARED_FILM_PARAM = 'share';

const USER_PARAM = 'user';
const SLUG_PARAM = 'slug';
const CODE_PARAM = 'code';

function currentPath(): string {
  return typeof location === 'undefined' ? '/' : location.pathname;
}

export let VIDEO_EDITOR_PATH = currentPath();

onEditorHost((host) => {
  VIDEO_EDITOR_PATH = host.share?.editorPath ?? currentPath();
});

export function plainSharedRefOf(search: string): SharedRef | null {
  const params = new URLSearchParams(search);
  const token = params.get(SHARED_FILM_PARAM);
  if (token) return { token };
  const username = params.get(USER_PARAM) ?? '';
  const slug = params.get(SLUG_PARAM) ?? '';
  const code = params.get(CODE_PARAM) ?? '';
  return username && slug && code ? { username, slug, code } : null;
}

export function hasShare(): boolean {
  return installedHost()?.share !== undefined;
}

export function sharedFilmRefOf(search: string): SharedRef | null {
  const share = installedHost()?.share;
  if (!share) return null;
  return (share.refOf ?? plainSharedRefOf)(search);
}

export function sharedFilmPage(ref: SharedRef): string | null {
  return installedHost()?.share?.pageFor(ref) ?? null;
}
