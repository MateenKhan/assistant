import type { LanguageModel } from 'ai';
import type { MediaKind, ModelReads } from '../../media/media-kinds';
import { createGooglePlaces, type PlaceFile } from './google-files';
import type { KeyVault } from './key-vault';
import { modelFor, readSavedModels } from './model-choice';
import { assertProviderId, DEFAULT_MODELS, KEY_MODELS, liveModel, PROVIDER_IDS, type KeyModels, type ProviderId } from './providers';

export type ProviderSettings = {
  apiKey: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
};

type ProviderLoader = (settings: ProviderSettings) => Promise<(modelId: string) => LanguageModel>;

export const BROWSER_HEADERS: Readonly<Record<ProviderId, Readonly<Record<string, string>>>> = {
  google: {},
  anthropic: { 'anthropic-dangerous-direct-browser-access': 'true' },
  openai: {},
  deepseek: {},
};

const PROVIDER_LOADERS: Readonly<Record<ProviderId, ProviderLoader>> = {
  google: async (settings) => (await import('@ai-sdk/google')).createGoogleGenerativeAI(settings),
  anthropic: async (settings) => (await import('@ai-sdk/anthropic')).createAnthropic(settings),
  openai: async (settings) => (await import('@ai-sdk/openai')).createOpenAI(settings),
  deepseek: async (settings) => (await import('@ai-sdk/deepseek')).createDeepSeek(settings),
};

export type BrowserModelSettings = {
  defaultModels?: Partial<Record<ProviderId, string>>;
  keyModels?: Partial<KeyModels>;
  modelReads?: ModelReads;
  fetch?: typeof globalThis.fetch;
  uploadPollMs?: number;
};

export type BrowserModel = {
  provider: ProviderId;
  modelId: string;
  model: LanguageModel;
  placeFile?: PlaceFile;
};

export type BrowserModelFactory = {
  modelIdFor(provider: ProviderId, modelId?: string): Promise<string>;
  withKey(provider: ProviderId, apiKey: string, modelId?: string): Promise<BrowserModel>;
  fromVault(provider?: ProviderId, modelId?: string, reading?: readonly MediaKind[]): Promise<BrowserModel | null>;
};

function defaultsOf(settings: BrowserModelSettings): Readonly<Record<ProviderId, string>> {
  const first = PROVIDER_IDS.map((provider) => [provider, settings.keyModels?.[provider]?.[0] ?? DEFAULT_MODELS[provider]] as const);
  return { ...(Object.fromEntries(first) as Record<ProviderId, string>), ...settings.defaultModels };
}

export function createBrowserModels(vault: KeyVault, settings: BrowserModelSettings = {}): BrowserModelFactory {
  const defaults = defaultsOf(settings);
  const keyModels: KeyModels = { ...KEY_MODELS, ...settings.keyModels };
  const placesFor = createGooglePlaces();

  async function modelIdFor(provider: ProviderId, modelId?: string): Promise<string> {
    const checked = assertProviderId(provider);
    const asked = modelId?.trim();
    if (asked) return asked;
    const saved = await vault.preferredModel(checked);
    return saved ? liveModel(saved) : defaults[checked];
  }

  async function withKey(provider: ProviderId, apiKey: string, modelId?: string): Promise<BrowserModel> {
    const checked = assertProviderId(provider);
    const id = await modelIdFor(checked, modelId);
    const build = await PROVIDER_LOADERS[checked]({
      apiKey,
      headers: { ...BROWSER_HEADERS[checked] },
      ...(settings.fetch ? { fetch: settings.fetch } : {}),
    });
    const chosen: BrowserModel = { provider: checked, modelId: id, model: build(id) };
    if (checked !== 'google') return chosen;
    const fetching = settings.fetch ? { fetch: settings.fetch } : {};
    const polling = settings.uploadPollMs === undefined ? {} : { pollMs: settings.uploadPollMs };
    return { ...chosen, placeFile: placesFor({ apiKey, ...fetching, ...polling }) };
  }

  async function fromVault(provider?: ProviderId, modelId?: string, reading: readonly MediaKind[] = []): Promise<BrowserModel | null> {
    if (provider === undefined && modelId === undefined && reading.length > 0) {
      const found = modelFor(await readSavedModels(vault, defaults), keyModels, reading, settings.modelReads);
      if (found) return fromVault(found.provider, found.model);
    }
    const chosen = provider ?? (await vault.defaultProvider());
    if (!chosen) return null;
    const apiKey = await vault.readKey(chosen);
    return apiKey ? withKey(chosen, apiKey, modelId) : null;
  }

  return { modelIdFor, withKey, fromVault };
}
