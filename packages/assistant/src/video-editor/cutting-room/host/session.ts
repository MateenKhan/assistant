import type { EditorUser } from './contract';
import { editorHost } from './current';

export type SessionState = 'no-server' | 'signed-out' | 'signed-in';

export type SessionAccount = { readonly links: { readonly profileUrl: string | null } };

export type SessionView = {
  readonly state: SessionState;
  readonly account: SessionAccount | null;
  readonly start: () => void;
  readonly refresh: () => Promise<void>;
};

const noUser = (): boolean => false;

const startNothing = (): void => undefined;

const refreshNothing = (): Promise<void> => Promise.resolve();

function stateOf(user: EditorUser | undefined, signedIn: boolean): SessionState {
  if (!user) return 'no-server';
  return signedIn ? 'signed-in' : 'signed-out';
}

function viewOf(state: SessionState): SessionView {
  return { state, account: null, start: startNothing, refresh: refreshNothing };
}

function sessionNow(): SessionView {
  const user = editorHost().user;
  return viewOf(stateOf(user, user?.signedIn() ?? false));
}

function useSessionView<T>(select: (view: SessionView) => T): T {
  const user = editorHost().user;
  const useSignedIn = user?.useSignedIn ?? noUser;
  return select(viewOf(stateOf(user, useSignedIn())));
}

export const useSessionStore = Object.assign(useSessionView, { getState: sessionNow });
