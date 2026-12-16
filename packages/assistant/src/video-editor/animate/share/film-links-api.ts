import { askServer, type ServerBody, ServerRefusal } from '../../cutting-room/storage/own-server';

export type FilmLinkRole = 'view' | 'edit' | 'preview';

export type LinkRefusal = { readonly ok: false; readonly kind: 'quota' | 'private-needs-plan' | 'username-needed' | 'failed'; readonly message: string };

export type LinkAnswer<T> = { readonly ok: true; readonly value: T } | LinkRefusal;

const FILM_LINK_ROLES: readonly FilmLinkRole[] = ['view', 'edit', 'preview'];

const UNREACHABLE = 'Your saved films could not be reached. Check the connection and try again.';

const filmLinkRoleOf = (value: unknown): FilmLinkRole => FILM_LINK_ROLES.find((role) => role === value) ?? 'view';

export type FilmLink = {
  readonly id: string;
  readonly role: FilmLinkRole;
  readonly username: string;
  readonly slug: string;
  readonly code: string;
};

export type FilmLinks = { readonly links: readonly FilmLink[]; readonly mayEdit: boolean };

const text = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

const REFUSAL_KINDS: Readonly<Record<string, LinkRefusal['kind']>> = {
  private_needs_plan: 'private-needs-plan',
  username_required: 'username-needed',
};

function refusalOf(error: unknown): LinkRefusal {
  if (!(error instanceof ServerRefusal)) return { ok: false, kind: 'failed', message: UNREACHABLE };
  const named = error.code === null ? undefined : REFUSAL_KINDS[error.code];
  const kind = named ?? (error.status === 402 ? 'quota' : 'failed');
  return { ok: false, kind, message: error.message };
}

async function answer<T>(path: string, method: string, sent: unknown, read: (body: ServerBody) => T | null): Promise<LinkAnswer<T>> {
  try {
    const value = read(await askServer(path, method, sent));
    return value === null ? { ok: false, kind: 'failed', message: UNREACHABLE } : { ok: true, value };
  } catch (error) {
    return refusalOf(error);
  }
}

function filmLinkOf(value: unknown): FilmLink | null {
  if (typeof value !== 'object' || value === null) return null;
  const row = value as Record<string, unknown>;
  const [id, username, slug, code] = [text(row.id), text(row.username), text(row.slug), text(row.code)];
  return id && username && slug && code ? { id, username, slug, code, role: filmLinkRoleOf(row.role) } : null;
}

export const linksPath = (filmId: string): string => `/links?id=${encodeURIComponent(filmId)}`;
export const linkPath = (filmId: string, linkId: string): string => `/links/item?${new URLSearchParams({ id: filmId, share: linkId }).toString()}`;

export function listFilmLinks(filmId: string): Promise<LinkAnswer<FilmLinks>> {
  return answer(linksPath(filmId), 'GET', undefined, (body) => ({
    links: Array.isArray(body.links) ? body.links.map(filmLinkOf).filter((link): link is FilmLink => link !== null) : [],
    mayEdit: body.mayEdit === true,
  }));
}

export function createFilmLink(filmId: string, role: FilmLinkRole): Promise<LinkAnswer<FilmLink>> {
  return answer(linksPath(filmId), 'POST', { role }, (body) => filmLinkOf(body.link));
}

export function changeFilmLink(filmId: string, linkId: string, role: FilmLinkRole): Promise<LinkAnswer<FilmLink>> {
  return answer(linkPath(filmId, linkId), 'PATCH', { role }, (body) => filmLinkOf(body.link));
}

export function removeFilmLink(filmId: string, linkId: string): Promise<LinkAnswer<true>> {
  return answer(linkPath(filmId, linkId), 'DELETE', undefined, (body) => (body.removed === linkId ? true : null));
}
