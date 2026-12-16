import type { LinkReading, SharedLink, ShareRefusal, ShareRole } from './host-port';

export type PendingCall = 'read' | 'role' | 'off';

export type ShareState = {
  readonly loaded: boolean;
  readonly link: SharedLink | null;
  readonly editRefusal: ShareRefusal | null;
  readonly pending: PendingCall | null;
  readonly refusal: ShareRefusal | null;
  readonly copied: boolean;
};

export type ShareEvent =
  | { readonly type: 'read' }
  | { readonly type: 'loaded'; readonly reading: LinkReading }
  | { readonly type: 'choose-role'; readonly role: ShareRole }
  | { readonly type: 'role-set'; readonly link: SharedLink }
  | { readonly type: 'switch-off' }
  | { readonly type: 'switched-off' }
  | { readonly type: 'refused'; readonly refusal: ShareRefusal }
  | { readonly type: 'copied' };

export const INITIAL_SHARE_STATE: ShareState = {
  loaded: false,
  link: null,
  editRefusal: null,
  pending: 'read',
  refusal: null,
  copied: false,
};

export function roleCall(state: ShareState, role: ShareRole): 'call' | 'refuse' | 'none' {
  if (state.pending !== null || state.link?.role === role) return 'none';
  return role === 'edit' && state.editRefusal ? 'refuse' : 'call';
}

export type ShareAccess = 'only-you' | 'anyone';

export function accessOf(state: ShareState): ShareAccess {
  return state.link ? 'anyone' : 'only-you';
}

export function accessCall(state: ShareState, access: ShareAccess): 'make-link' | 'switch-off' | 'none' {
  if (state.pending !== null || !state.loaded || access === accessOf(state)) return 'none';
  return access === 'anyone' ? 'make-link' : 'switch-off';
}

function chooseRole(state: ShareState, role: ShareRole): ShareState {
  const next = roleCall(state, role);
  if (next === 'none') return state;
  if (next === 'refuse') return { ...state, refusal: state.editRefusal };
  return { ...state, pending: 'role', refusal: null };
}

type Step = (state: ShareState, event: ShareEvent) => ShareState;

const STEPS: { readonly [K in ShareEvent['type']]: (state: ShareState, event: Extract<ShareEvent, { type: K }>) => ShareState } = {
  read: (state) => ({ ...state, pending: 'read', refusal: null }),
  loaded: (state, event) => ({
    ...state,
    loaded: true,
    link: event.reading.link,
    editRefusal: event.reading.editRefusal,
    pending: null,
  }),
  'choose-role': (state, event) => chooseRole(state, event.role),
  'role-set': (state, event) => ({ ...state, loaded: true, link: event.link, pending: null, refusal: null, copied: false }),
  'switch-off': (state) => (state.pending !== null || state.link === null ? state : { ...state, pending: 'off', refusal: null }),
  'switched-off': (state) => ({ ...state, link: null, pending: null, copied: false }),
  refused: (state, event) => ({ ...state, loaded: true, pending: null, refusal: event.refusal }),
  copied: (state) => (state.link === null ? state : { ...state, copied: true }),
};

export const shareStep: Step = (state, event) => (STEPS[event.type] as Step)(state, event);
