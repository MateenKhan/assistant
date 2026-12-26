export const PROVIDER_IDS = ['google', 'anthropic', 'openai', 'deepseek'] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

export const DEFAULT_MODELS: Readonly<Record<ProviderId, string>> = {
  google: 'gemini-3.5-flash-lite',
  anthropic: 'claude-haiku-5-5',
  openai: 'gpt-6-luna',
  deepseek: 'deepseek-flash',
};

export type KeyModels = Readonly<Record<ProviderId, readonly string[]>>;

export const KEY_MODELS: KeyModels = {
  google: [DEFAULT_MODELS.google, 'gemini-3.8-flash'],
  anthropic: [DEFAULT_MODELS.anthropic, 'claude-sonnet-5-6', 'claude-opus-5-6'],
  openai: [DEFAULT_MODELS.openai, 'gpt-6.3-astra'],
  deepseek: [DEFAULT_MODELS.deepseek, 'deepseek-v4-pro'],
};

const REPLACED_MODELS: Readonly<Record<string, string>> = {
  'claude-sonnet-4-5': 'claude-sonnet-5-6',
  'gpt-5-mini': 'gpt-6-luna',
  'gpt-5': 'gpt-6.3-astra',
  'deepseek-chat': 'deepseek-flash',
  'deepseek-reasoner': 'deepseek-flash',
};

export function liveModel(saved: string): string {
  return Object.hasOwn(REPLACED_MODELS, saved) ? REPLACED_MODELS[saved]! : saved;
}

export function isProviderId(value: unknown): value is ProviderId {
  return typeof value === 'string' && (PROVIDER_IDS as readonly string[]).includes(value);
}

export function assertProviderId(value: unknown): ProviderId {
  if (!isProviderId(value)) throw new Error(`Unknown provider. Use one of: ${PROVIDER_IDS.join(', ')}.`);
  return value;
}
