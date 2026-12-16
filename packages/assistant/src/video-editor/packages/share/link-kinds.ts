import type { LinkKind, ShareLinkRole, SharePickerOption } from './host-port';

export type { LinkKind, LinkKindIcon } from './host-port';

export const LINK_KINDS: readonly LinkKind[] = [
  { role: 'edit', caption: 'Editor', icon: 'copy', lets: 'opens the film in the editor to change it', page: 'editor' },
  { role: 'view', caption: 'Viewer', icon: 'copy', lets: 'opens the film in the editor to watch, not change', page: 'editor' },
  { role: 'preview', caption: 'Preview', icon: 'preview', lets: 'plays only the film, full screen', page: 'player' },
];

const [FIRST_KIND] = LINK_KINDS as readonly [LinkKind, ...LinkKind[]];

export const isLinkRole = (value: string): value is ShareLinkRole => LINK_KINDS.some((kind) => kind.role === value);

export const linkKindOf = (role: ShareLinkRole): LinkKind => LINK_KINDS.find((kind) => kind.role === role) ?? FIRST_KIND;

export const LINK_KIND_OPTIONS = LINK_KINDS.map((kind) => ({ value: kind.role, label: kind.caption }));

export type LinkKindTable = {
  readonly kinds: readonly LinkKind[];
  readonly options: readonly SharePickerOption[];
  readonly firstRole: ShareLinkRole;
  readonly has: (value: string) => value is ShareLinkRole;
  readonly of: (role: ShareLinkRole) => LinkKind;
};

export function linkKindTable(wanted?: readonly LinkKind[]): LinkKindTable {
  const kinds = wanted && wanted.length > 0 ? wanted : LINK_KINDS;
  const [first] = kinds as readonly [LinkKind, ...LinkKind[]];
  const byRole = new Map(kinds.map((kind) => [kind.role as string, kind]));
  return {
    kinds,
    options: kinds.map((kind) => ({ value: kind.role, label: kind.caption })),
    firstRole: first.role,
    has: (value): value is ShareLinkRole => byRole.has(value),
    of: (role) => byRole.get(role) ?? first,
  };
}
