import type { LanguageModel } from 'ai';
import type { KeyVault } from './key-vault';
import { assertProviderId, DEFAULT_MODELS, type ProviderId } from './providers';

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
  fetch?: typeof globalThis.fetch;
};

export type BrowserModel = {
  provider: ProviderId;
  modelId: string;
  model: LanguageModel;
};

export type BrowserModelFactory = {
  modelIdFor(provider: ProviderId, modelId?: string): Promise<string>;
  withKey(provider: ProviderId, apiKey: string, modelId?: string): Promise<BrowserModel>;
  fromVault(provider?: ProviderId, modelId?: string): Promise<BrowserModel | null>;
};

export function createBrowserModels(vault: KeyVault, settings: BrowserModelSettings = {}): BrowserModelFactory {
  const defaults = { ...DEFAULT_MODELS, ...settings.defaultModels };

  async function modelIdFor(provider: ProviderId, modelId?: string): Promise<string> {
    const checked = assertProviderId(provider);
    const asked = modelId?.trim();
    if (asked) return asked;
    return (await vault.preferredModel(checked)) ?? defaults[checked];
  }

  async function withKey(provider: ProviderId, apiKey: string, modelId?: string): Promise<BrowserModel> {
    const checked = assertProviderId(provider);
    const id = await modelIdFor(checked, modelId);
    const build = await PROVIDER_LOADERS[checked]({
      apiKey,
      headers: { ...BROWSER_HEADERS[checked] },
      ...(settings.fetch ? { fetch: settings.fetch } : {}),
    });
    return { provider: checked, modelId: id, model: build(id) };
  }

  async function fromVault(provider?: ProviderId, modelId?: string): Promise<BrowserModel | null> {
    const chosen = provider ?? (await vault.defaultProvider());
    if (!chosen) return null;
    const apiKey = await vault.readKey(chosen);
    return apiKey ? withKey(chosen, apiKey, modelId) : null;
  }

  return { modelIdFor, withKey, fromVault };
}
