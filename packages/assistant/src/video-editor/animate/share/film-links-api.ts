import { type Answer, answer, JSON_HEADERS, text } from '../../designs/request';
import type { LinkRole } from '../../designs/share-link-api';

export type FilmLinkRole = LinkRole | 'preview';

const FILM_LINK_ROLES: readonly FilmLinkRole[] = ['view', 'edit', 'preview'];

const filmLinkRoleOf = (value: unknown): FilmLinkRole => FILM_LINK_ROLES.find((role) => role === value) ?? 'view';

export type FilmLink = {
  readonly id: string;
  readonly role: FilmLinkRole;
  readonly username: string;
  readonly slug: string;
  readonly code: string;
};

export type FilmLinks = { readonly links: readonly FilmLink[]; readonly mayEdit: boolean };

function filmLinkOf(value: unknown): FilmLink | null {
  if (typeof value !== 'object' || value === null) return null;
  const row = value as Record<string, unknown>;
  const [id, username, slug, code] = [text(row.id), text(row.username), text(row.slug), text(row.code)];
  return id && username && slug && code ? { id, username, slug, code, role: filmLinkRoleOf(row.role) } : null;
}

const linksOf = (filmId: string) => `/api/video/links?id=${encodeURIComponent(filmId)}`;
const linkOf = (filmId: string, linkId: string) => `/api/video/links/item?${new URLSearchParams({ id: filmId, share: linkId }).toString()}`;

export function listFilmLinks(filmId: string): Promise<Answer<FilmLinks>> {
  return answer(linksOf(filmId), { method: 'GET' }, (body) => ({
    links: Array.isArray(body.links) ? body.links.map(filmLinkOf).filter((link): link is FilmLink => link !== null) : [],
    mayEdit: body.mayEdit === true,
  }));
}

export function createFilmLink(filmId: string, role: FilmLinkRole): Promise<Answer<FilmLink>> {
  return answer(linksOf(filmId), { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ role }) }, (body) =>
    filmLinkOf(body.link),
  );
}

export function changeFilmLink(filmId: string, linkId: string, role: FilmLinkRole): Promise<Answer<FilmLink>> {
  return answer(linkOf(filmId, linkId), { method: 'PATCH', headers: JSON_HEADERS, body: JSON.stringify({ role }) }, (body) =>
    filmLinkOf(body.link),
  );
}

export function removeFilmLink(filmId: string, linkId: string): Promise<Answer<true>> {
  return answer(linkOf(filmId, linkId), { method: 'DELETE' }, (body) => (body.removed === linkId ? true : null));
}
