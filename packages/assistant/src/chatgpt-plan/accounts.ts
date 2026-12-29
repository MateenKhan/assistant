import { randomUUID } from 'node:crypto';
import { loginCallback, type LoginOptions } from './loopback';
import { exchange, Reconnect, type Registration, renew, revoke, type Session } from './oauth';
import type { RecordedUsage } from '../provider-usage';
import type { PlanStore } from './storage';

type Saved = Registration & { tokens?: Session; recorded?: RecordedUsage };
type State = { hostId: string; accounts: Saved[] };

export type PlanAccount = Registration & { signedIn: boolean; recorded?: RecordedUsage };

function publicAccount({ clientId, subject, email, tokens, recorded }: Saved): PlanAccount {
  return { clientId, subject, email, signedIn: !!tokens, ...(tokens && recorded ? { recorded } : {}) };
}

export function createSessions(appName: string, store: PlanStore) {
  let tail = Promise.resolve();
  const save = (state: State) => store.write(JSON.stringify(state));
  function withStore<T>(run: (state: State) => Promise<T>): Promise<T> {
    const work = async () => {
      const stored = await store.read();
      if (stored === undefined) {
        const fresh = { hostId: 'urn:uuid:' + randomUUID(), accounts: [] };
        await save(fresh);
        return run(fresh);
      }
      const state: State = JSON.parse(stored);
      if (!state.hostId || !Array.isArray(state.accounts)) throw new Error('Invalid ChatGPT account store');
      // keep: Version 0.8.0 persisted bare UUIDs. Keep the same host identity on upgrade.
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(state.hostId)) {
        state.hostId = 'urn:uuid:' + state.hostId;
        await save(state);
      }
      return run(state);
    };
    const job = tail.then(() => store.exclusive ? store.exclusive(work) : work());
    tail = job.then(() => undefined, () => undefined);
    return job;
  }

  const accounts = () => withStore(async (state) => state.accounts.map(publicAccount));

  async function signIn(options: LoginOptions): Promise<PlanAccount> {
    const { hostId, accounts } = await withStore(async (state) => state);
    const original = accounts.find((item) => item.clientId === options.clientId);
    if (options.clientId !== undefined && !original) throw new Error('Unknown ChatGPT registration');
    const { attempt, params } = await loginCallback(appName, hostId, options, original && publicAccount(original));
    const account = await exchange(attempt, params);
    options.signal?.throwIfAborted();
    return withStore(async (state) => {
      const existing = state.accounts.find((item) => item.clientId === account.clientId);
      if (state.hostId !== hostId || (existing && existing.subject !== account.subject) ||
        existing?.tokens?.refresh !== original?.tokens?.refresh) {
        throw new Error('ChatGPT session changed during sign-in');
      }
      state.accounts = [...state.accounts.filter((item) => item.clientId !== account.clientId), account];
      await save(state);
      return publicAccount(account);
    });
  }

  function record(clientId: string, input: number, output: number) {
    return withStore(async (state) => {
      const account = state.accounts.find((item) => item.clientId === clientId);
      if (!account?.tokens) return;
      const previous = account.recorded;
      account.recorded = {
        since: previous?.since ?? Date.now(),
        requests: (previous?.requests ?? 0) + 1,
        inputTokens: (previous?.inputTokens ?? 0) + input,
        outputTokens: (previous?.outputTokens ?? 0) + output,
      };
      await save(state);
    });
  }

  function access(clientId: string) {
    return withStore(async (state) => {
      const account = state.accounts.find((item) => item.clientId === clientId);
      if (!account?.tokens) throw new Reconnect('Sign in to ChatGPT');
      if (account.tokens.expiresAt <= Date.now() + 60000) {
        try {
          account.tokens = await renew(account, account.tokens);
        } catch (error) {
          if (error instanceof Reconnect) {
            delete account.tokens;
            await save(state);
          }
          throw error;
        }
        await save(state);
      }
      return account.tokens.access;
    });
  }

  function signOut(clientId: string) {
    return withStore(async (state) => {
      const account = state.accounts.find((item) => item.clientId === clientId);
      if (!account?.tokens) return { revoked: true };
      const revoked = await revoke(clientId, account.tokens.refresh);
      delete account.tokens;
      delete account.recorded;
      await save(state);
      return { revoked };
    });
  }

  return { accounts, signIn, signOut, access, record };
}
