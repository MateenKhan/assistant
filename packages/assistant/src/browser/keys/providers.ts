export const PROVIDER_IDS = ['google', 'anthropic', 'openai', 'deepseek'] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

export const DEFAULT_MODELS: Readonly<Record<ProviderId, string>> = {
  google: 'gemini-2.5-flash',
  anthropic: 'claude-haiku-5-5',
  openai: 'gpt-5-mini',
  deepseek: 'deepseek-chat',
};

export function isProviderId(value: unknown): value is ProviderId {
  return typeof value === 'string' && (PROVIDER_IDS as readonly string[]).includes(value);
}

export function assertProviderId(value: unknown): ProviderId {
  if (!isProviderId(value)) throw new Error(`Unknown provider. Use one of: ${PROVIDER_IDS.join(', ')}.`);
  return value;
}

export const PROVIDERS_WITHOUT_PICTURES: ReadonlySet<ProviderId> = new Set<ProviderId>(['deepseek']);
