import type { CallContext } from '../call-gate';

export type ScopeName = 'account' | 'device' | 'ip';

export const ANONYMOUS = 'anonymous';

const SCOPE_IDS: Record<ScopeName, (context: CallContext) => string | undefined> = {
  account: (context) => context.userId ?? ANONYMOUS,
  device: (context) => context.deviceId,
  ip: (context) => context.ipPrefix,
};

export type ScopeKey = { scope: ScopeName; id: string };

export function scopeKeys(context: CallContext, scopes: readonly ScopeName[]): ScopeKey[] {
  return scopes.flatMap((scope) => {
    const id = SCOPE_IDS[scope](context);
    return id ? [{ scope, id }] : [];
  });
}

export function accountId(context: CallContext): string {
  return SCOPE_IDS.account(context) ?? ANONYMOUS;
}
