import type { LinkListReading, ShareLinkEntry, ShareLinkRole, ShareRefusal } from './host-port';

export const ALL_LINKS = '*';

export type LinkListPending =
  | { readonly kind: 'read' }
  | { readonly kind: 'create'; readonly role: ShareLinkRole }
  | { readonly kind: 'change'; readonly id: string }
  | { readonly kind: 'remove'; readonly id: string };

export type LinkListState = {
  readonly loaded: boolean;
  readonly links: readonly ShareLinkEntry[];
  readonly editRefusal: ShareRefusal | null;
  readonly pending: LinkListPending | null;
  readonly armed: string | null;
  readonly refusal: ShareRefusal | null;
  readonly copied: string | null;
};

export type LinkListEvent =
  | { readonly type: 'read' }
  | { readonly type: 'loaded'; readonly reading: LinkListReading }
  | { readonly type: 'create'; readonly role: ShareLinkRole }
  | { readonly type: 'created'; readonly link: ShareLinkEntry }
  | { readonly type: 'change'; readonly id: string; readonly role: ShareLinkRole }
  | { readonly type: 'changed'; readonly link: ShareLinkEntry }
  | { readonly type: 'arm-remove'; readonly id: string }
  | { readonly type: 'disarm' }
  | { readonly type: 'remove'; readonly id: string }
  | { readonly type: 'removed'; readonly id: string }
  | { readonly type: 'refused'; readonly refusal: ShareRefusal }
  | { readonly type: 'copied'; readonly id: string };

export type LinkAction = 'copy' | 'role' | 'remove';

export type LinkRow = {
  readonly id: string;
  readonly role: ShareLinkRole;
  readonly actions: readonly LinkAction[];
  readonly armed: boolean;
  readonly busy: boolean;
};

export const INITIAL_LINK_LIST_STATE: LinkListState = {
  loaded: false,
  links: [],
  editRefusal: null,
  pending: { kind: 'read' },
  armed: null,
  refusal: null,
  copied: null,
};

const LINK_ACTIONS: readonly LinkAction[] = ['copy', 'role', 'remove'];

export const addLink = (links: readonly ShareLinkEntry[], link: ShareLinkEntry): readonly ShareLinkEntry[] => [
  ...links.filter((each) => each.id !== link.id),
  link,
];

export const changeLink = (links: readonly ShareLinkEntry[], link: ShareLinkEntry): readonly ShareLinkEntry[] =>
  links.map((each) => (each.id === link.id ? link : each));

export const removeLink = (links: readonly ShareLinkEntry[], id: string): readonly ShareLinkEntry[] =>
  id === ALL_LINKS ? [] : links.filter((each) => each.id !== id);

function busyFor(pending: LinkListPending | null, id: string): boolean {
  if (pending === null) return false;
  if (pending.kind === 'change' || pending.kind === 'remove') return pending.id === id || pending.id === ALL_LINKS;
  return true;
}

export function rowsOf(state: LinkListState): readonly LinkRow[] {
  return state.links.map((link) => ({
    id: link.id,
    role: link.role,
    actions: LINK_ACTIONS,
    armed: state.armed === link.id || state.armed === ALL_LINKS,
    busy: busyFor(state.pending, link.id),
  }));
}

export function roleRequest(state: LinkListState, role: ShareLinkRole, current?: ShareLinkRole): 'call' | 'refuse' | 'none' {
  if (state.pending !== null || current === role) return 'none';
  return role === 'edit' && state.editRefusal ? 'refuse' : 'call';
}

export function removeRequest(state: LinkListState, id: string): 'arm' | 'call' | 'none' {
  if (state.pending !== null) return 'none';
  if (id !== ALL_LINKS && !state.links.some((link) => link.id === id)) return 'none';
  if (id === ALL_LINKS && state.links.length === 0) return 'none';
  return state.armed === id ? 'call' : 'arm';
}

const roleOf = (state: LinkListState, id: string): ShareLinkRole | undefined => state.links.find((link) => link.id === id)?.role;

function requestRole(
  state: LinkListState,
  role: ShareLinkRole,
  current: ShareLinkRole | undefined,
  pending: LinkListPending,
): LinkListState {
  const next = roleRequest(state, role, current);
  if (next === 'none') return state;
  if (next === 'refuse') return { ...state, refusal: state.editRefusal, armed: null };
  return { ...state, pending, refusal: null, armed: null };
}

type Step = (state: LinkListState, event: LinkListEvent) => LinkListState;

const STEPS: {
  readonly [K in LinkListEvent['type']]: (state: LinkListState, event: Extract<LinkListEvent, { type: K }>) => LinkListState;
} = {
  read: (state) => ({ ...state, pending: { kind: 'read' }, refusal: null }),
  loaded: (state, event) => ({
    ...state,
    loaded: true,
    links: event.reading.links,
    editRefusal: event.reading.editRefusal,
    pending: null,
  }),
  create: (state, event) => requestRole(state, event.role, undefined, { kind: 'create', role: event.role }),
  created: (state, event) => ({ ...state, links: addLink(state.links, event.link), pending: null, refusal: null }),
  change: (state, event) =>
    roleOf(state, event.id) === undefined
      ? state
      : requestRole(state, event.role, roleOf(state, event.id), { kind: 'change', id: event.id }),
  changed: (state, event) => ({ ...state, links: changeLink(state.links, event.link), pending: null, refusal: null }),
  'arm-remove': (state, event) => (removeRequest(state, event.id) === 'arm' ? { ...state, armed: event.id, refusal: null } : state),
  disarm: (state) => ({ ...state, armed: null }),
  remove: (state, event) =>
    removeRequest(state, event.id) === 'call' ? { ...state, pending: { kind: 'remove', id: event.id }, armed: null, refusal: null } : state,
  removed: (state, event) => {
    const links = removeLink(state.links, event.id);
    const copied = links.some((link) => link.id === state.copied) ? state.copied : null;
    const stillRemovingAll = state.pending?.kind === 'remove' && state.pending.id === ALL_LINKS && links.length > 0;
    return { ...state, links, copied, pending: stillRemovingAll ? state.pending : null };
  },
  refused: (state, event) => ({ ...state, loaded: true, pending: null, refusal: event.refusal }),
  copied: (state, event) => (state.links.some((link) => link.id === event.id) ? { ...state, copied: event.id } : state),
};

export const linkListStep: Step = (state, event) => (STEPS[event.type] as Step)(state, event);
