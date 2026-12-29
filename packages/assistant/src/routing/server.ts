export { sqliteHealth } from './sqlite-health';
import { readRoutingEnv } from '../server/env';
import type { ChatProvider } from '../server/providers/chain';
import { type Route, provider, validRoute } from './catalogue';
import { routedModel, type ModelOptions } from './model';
import { createRouter, type RouterSettings } from './router';

export type ServerPoolOptions = Omit<RouterSettings, 'routes'> & Partial<ModelOptions> & {
  routes?: readonly Route[];
  allowEvaluation?: boolean;
  allowPaid?: boolean;
};

export function createServerPool(options: ServerPoolOptions = {}) {
  const settings = readRoutingEnv();
  const configured = options.allowPaid ? settings.paidRoutes ?? settings.routes : settings.routes;
  const routes = options.routes ?? JSON.parse(configured ?? '[]') as Route[];
  if (!Array.isArray(routes)) throw new Error('Invalid routes');
  const selected = routes.map(row => {
    const { id, access } = provider(row.id);
    if (!validRoute(row)) throw new Error('Invalid model or account for ' + id);
    if (access === 'paid' && !options.allowPaid) throw new Error('Paid route requires explicit opt-in: ' + id);
    if (access !== 'paid' && access !== 'free' && !options.allowEvaluation) throw new Error('Evaluation route requires explicit opt-in: ' + id);
    return { id, model: row.model, account: row.account };
  });
  if (new Set(selected.map(row => provider(row.id).access === 'paid')).size > 1) throw new Error('Keep paid routes in a separate pool');
  const router = createRouter({ ...options, routes: () => selected });
  const readKey = options.readKey ?? (id => settings.keys[id]);
  const model = routedModel(router, { ...options, readKey });
  const row: ChatProvider = {
    id: 'assistant-router',
    managed: true,
    models: [{ id: 'auto', label: 'Auto', costRank: 1 }],
    create: () => model,
  };
  return {
    router,
    model,
    chat: { chain: [{ provider: row.id }], providers: [row], maxRetriesPerProvider: 0 },
  };
}
