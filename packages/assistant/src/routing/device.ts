import { retrieveDetails } from './model-list';
import { createScopedVault, type KeyVaultSettings, type MaskedKey } from '../browser/keys/key-vault';
import { createOwnKeyTransport, type OwnKeyTransportSettings } from '../browser/keys/own-key-transport';
import { PAID_PROVIDERS, PROVIDERS, type Provider, provider, validRoute, type ProviderId, type Route } from './catalogue';
import { checkModel, probeModel, routedModel, type ModelOptions } from './model';
import { createRouter, type RouterSettings } from './router';
import type { Health } from './failure';

export type DeviceOptions = Omit<RouterSettings, 'routes'> & Omit<ModelOptions, 'readKey'> & {
  tier?: 'free' | 'paid';
  namespace?: string;
  defaultFreeOnly?: boolean;
  vault?: KeyVaultSettings;
  storage?: Storage;
};

export type DeviceRow = Route & { excluded?: boolean; enabled: boolean; saved: boolean; keyInfo?: MaskedKey<ProviderId> };
export type DevicePool = Awaited<ReturnType<typeof createDevicePool>>;

function baseRows(entries: readonly Provider[]): DeviceRow[] {
  return entries.map(({ id, model }) => ({ id, model, enabled: false, saved: false }));
}

function rowsFrom(raw: string | null, entries: readonly Provider[]): DeviceRow[] {
  const defaults = baseRows(entries);
  if (!raw) return defaults;
  const items: unknown = JSON.parse(raw);
  if (!Array.isArray(items)) throw new Error('Invalid routing settings');
  const ordered: DeviceRow[] = [];
  for (const item of items) {
    const index = defaults.findIndex(row => row.id === item?.id);
    if (index < 0) continue;
    const [row] = defaults.splice(index, 1);
    if (!row) continue;
    if (typeof item.model === 'string') row.model = item.model;
    if (row.id === 'cloudflare' && typeof item.account === 'string') row.account = item.account;
    row.enabled = item.enabled === true && validRoute(row);
    ordered.push(row);
  }
  return [...ordered, ...defaults];
}

export async function createDevicePool(options: DeviceOptions = {}) {
  const tier = options.tier ?? 'free';
  const entries: readonly Provider[] = tier === 'paid' ? PAID_PROVIDERS : PROVIDERS;
  const name = (options.namespace ?? 'assistant.providers.v1') + (tier === 'paid' ? '.paid' : '');
  const storage = options.storage ?? globalThis.localStorage;
  const vault = createScopedVault({ databaseName: name, ...options.vault }, entries.map(p => p.id), id => provider(id).id);
  async function savedKeys() {
    const masked = await vault.maskedKeys({ includeSavedAt: true });
    return new Map(masked.map(item => [item.provider, item]));
  }
  let saved = await savedKeys();
  function freeOnly() {
    if (tier !== 'free') return false;
    const value = storage.getItem(name + '.freeOnly');
    return value === null ? options.defaultFreeOnly === true : value !== 'off';
  }
  function setFreeOnly(value: boolean) {
    if (tier !== 'free') return;
    storage.setItem(name + '.freeOnly', value ? 'on' : 'off');
    router.refresh();
  }
  function rows(): DeviceRow[] {
    const restrict = freeOnly();
    return rowsFrom(storage.getItem(name), entries).map(row => ({
      ...row, saved: saved.has(row.id), keyInfo: saved.get(row.id),
      ...(restrict && provider(row.id).access !== 'free' && { excluded: true }),
    }));
  }
  const routes = () => rows().filter(row => row.enabled && row.saved && !row.excluded);
  const state = options.state ?? {
    read(id: ProviderId): Health | undefined {
      const raw = storage.getItem(name + '.health.' + id);
      return raw ? JSON.parse(raw) as Health : undefined;
    },
    write(id: ProviderId, value?: Health) {
      const key = name + '.health.' + id;
      if (value) storage.setItem(key, JSON.stringify(value));
      else storage.removeItem(key);
    },
  };
  const router = createRouter({ ...options, state, routes });
  const model = routedModel(router, { ...options, device: true, readKey: vault.readKey });
  const transport = (settings?: OwnKeyTransportSettings) => createOwnKeyTransport({
    async fromVault() {
      if (!routes().length) return null;
      return { provider: model.provider, modelId: model.modelId, model };
    },
  }, settings);

  function persist(list: DeviceRow[]) {
    const records = list.map(({ id, model, account, enabled }) => ({ id, model, account, enabled }));
    storage.setItem(name, JSON.stringify(records));
    router.refresh();
  }

  function move(id: ProviderId, target: ProviderId) {
    const list = rows();
    const from = list.findIndex(row => row.id === id);
    const to = list.findIndex(row => row.id === target);
    if (from < 0 || to < 0 || from === to) return;
    const [row] = list.splice(from, 1);
    if (row) list.splice(to, 0, row);
    persist(list);
  }

  async function configure(route: Route & { enabled: boolean }, key?: string) {
    const { id, model, account, enabled } = route;
    if (!entries.some(entry => entry.id === id)) throw new Error('Invalid tier');
    if (enabled && !validRoute(route)) throw new Error('Invalid model or account');
    if (key) {
      const write = () => vault.setKey(id, key);
      if (globalThis.navigator?.locks) await navigator.locks.request(name + '.vault', write);
      else await write();
      saved = await savedKeys();
    }
    const health = router.status(id);
    if (health.reason === 'credentials' || (health.reason === 'quota' && !health.until && enabled)) router.reset(id);
    if (enabled && !saved.has(id)) throw new Error('Missing key');
    persist(rows().map(row => row.id === id ? { ...row, model, account, enabled } : row));
  }

  async function remove(id: ProviderId) {
    if (!entries.some(entry => entry.id === id)) throw new Error('Invalid tier');
    await vault.removeKey(id);
    saved.delete(id);
    router.reset(id);
    persist(rows().map(row => row.id === id ? { ...row, enabled: false } : row));
  }

  async function exportEnv(includeSecrets = false, separatePaid = false) {
    const selected = routes();
    const config = selected.map(({ id, model, account }) => ({ id, model, ...(id === 'cloudflare' && { account }) }));
    const name = separatePaid && tier === 'paid' ? 'ASSISTANT_PAID_ROUTES' : 'ASSISTANT_ROUTES';
    const lines = [name + "='" + JSON.stringify(config) + "'"];
    const savedIds = new Set(await vault.savedProviders());
    for (const { id } of rows()) {
      if (!savedIds.has(id)) continue;
      const value = includeSecrets ? await vault.readKey(id) : '';
      if (includeSecrets && (!value || /[\r\n\0']/.test(value))) throw new Error('Cannot safely export key');
      const literal = value && !/^[A-Za-z0-9._+/=:-]+$/.test(value) ? "'" + value + "'" : value;
      lines.push(provider(id).env + '=' + literal);
    }
    return lines.join('\n') + '\n';
  }

  function subscribe(listener: () => void) {
    const stop = router.startWorker(listener);
    const sync = async (event: StorageEvent) => {
      if (event.key && event.key !== name && !event.key.startsWith(name + '.')) return;
      if (!event.key || event.key === name) saved = await savedKeys();
      router.refresh();
    };
    globalThis.window?.addEventListener('storage', sync);
    return () => {
      stop();
      globalThis.window?.removeEventListener('storage', sync);
    };
  }

  async function discover(id: ProviderId, key: string, account: string | undefined, signal: AbortSignal) {
    if (!entries.some(entry => entry.id === id)) throw new Error('Invalid tier');
    return retrieveDetails(id, key.trim() || await vault.readKey(id) || '', account, signal, options.fetch);
  }

  async function testKey(route: Route, key: string, signal: AbortSignal) {
    if (!entries.some(entry => entry.id === route.id) || !validRoute(route)) throw new Error('Invalid provider or model');
    return checkModel(route, { fetch: options.fetch, device: true, readKey: id => key.trim() || vault.readKey(id) }, signal);
  }

  function probe(row: Route, instructions: string, prompt: string, signal: AbortSignal) {
    return probeModel(router, { ...options, device: true, readKey: vault.readKey }, row, instructions, prompt, signal);
  }

  function prioritize(ids: ProviderId[]) {
    const list = rows();
    const sorted = [...new Set(ids)].map(id => list.find(item => item.id === id && item.saved && item.enabled && !item.excluded))
      .filter((item): item is DeviceRow => !!item);
    persist([...sorted, ...list.filter(item => !sorted.includes(item))]);
  }

  return { tier, storage, name, freeOnly, setFreeOnly, routes, discover, testKey, probe, prioritize, router, model, transport, rows, move, configure, remove, exportEnv, subscribe };
}
