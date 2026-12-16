import { useSessionStore } from '../../cutting-room/host/account';
import { type SaveTarget, saveTarget } from '../../cutting-room/share/save-target';
import {
  markSharedFilmUnchanged,
  openSharedFilm,
  setSharedEditPort,
  sharedFilmOpen,
  sharedOpenedEdit,
  sharedRefOfPage,
  useSharedFilm,
} from '../../cutting-room/share/shared-film';
import type { FilmCodec } from '../../packages/video-editor';

export function changeTarget(): SaveTarget {
  const { ref, access } = useSharedFilm.getState();
  return saveTarget({ sharedOpen: ref !== null, access, signedIn: useSessionStore.getState().state === 'signed-in' });
}

export function linkSharedFilm(film: FilmCodec, apply: (saved: unknown) => void): void {
  setSharedEditPort({ present: () => ({ ...sharedOpenedEdit(), film: film.current() }), restore: (edit) => apply(edit.film) });
  if (sharedFilmOpen()) markSharedFilmUnchanged();
}

export async function openPageSharedFilm(): Promise<unknown> {
  const ref = sharedFilmOpen() ? null : sharedRefOfPage();
  if (!ref) return undefined;
  return (await openSharedFilm(ref)).film;
}
