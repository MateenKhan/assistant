import { createChatHandler, type ChatHandler, type ChatHandlerOptions } from '../server/chat/create-chat-handler';
import { createSessions } from './accounts';
import { planApi } from './responses';
import { localStore, type PlanStore } from './storage';

export type { PlanAccount } from './accounts';
export type { LoginOptions } from './loopback';
export type { PlanModel } from './responses';
export type { PlanStore } from './storage';

export type ChatGPTPlanOptions = {
  enabled?: boolean;
  appName: string;
  origin: string;
  store?: PlanStore;
};

export type PlanChatOptions = Omit<ChatHandlerOptions, 'chain' | 'providers' | 'maxRetriesPerProvider'> & {
  clientId: string;
  model: string;
};

export function createChatGPTPlan({ enabled, appName, origin, store }: ChatGPTPlanOptions) {
  if (enabled !== true) throw new Error('ChatGPT plan is disabled');
  if (!appName.trim()) throw new Error('An application name is required');
  const local = new URL(origin);
  if (local.origin !== origin || local.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(local.hostname)) {
    throw new Error('Use an HTTP loopback origin');
  }
  const sessions = createSessions(appName, store ?? localStore(appName, origin));
  const api = planApi(sessions.access, sessions.record);

  function chat({ clientId, model, ...settings }: PlanChatOptions): ChatHandler {
    const id = 'chatgpt-plan';
    const handle = createChatHandler({
      exposeProviderLimits: true,
      ...settings,
      chain: [{ provider: id, model }],
      providers: [{ id, managed: true, models: [], create: () => api.model(clientId, model) }],
      maxRetriesPerProvider: 0,
    });
    return async (request) => {
      if (new URL(request.url).origin !== origin || request.headers.get('origin') !== origin || request.method !== 'POST') {
        return Response.json({ code: 'forbidden' }, { status: 403 });
      }
      if (api.paused.has(clientId)) return Response.json({ code: 'rate_limited' }, { status: 429 });
      const accounts = await sessions.accounts();
      if (!accounts.some((account) => account.clientId === clientId && account.signedIn)) {
        return Response.json({ code: 'not_signed_in' }, { status: 401 });
      }
      return handle(request);
    };
  }

  return {
    accounts: sessions.accounts,
    signIn: sessions.signIn,
    signOut: sessions.signOut,
    models: api.models,
    usagePaused: (clientId: string) => api.paused.has(clientId),
    resume: (clientId: string) => api.paused.delete(clientId),
    chat,
  };
}
