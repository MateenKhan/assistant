export const PROVIDER_KEY_NAMES = [
  'GOOGLE_GENERATIVE_AI_API_KEY',
  'ANTHROPIC_API_KEY',
  'OPENAI_API_KEY',
  'DEEPSEEK_API_KEY',
] as const;

export type ProviderKeyName = (typeof PROVIDER_KEY_NAMES)[number];

const KEY_READERS: Readonly<Record<ProviderKeyName, () => string | undefined>> = {
  GOOGLE_GENERATIVE_AI_API_KEY: () => process.env.GOOGLE_GENERATIVE_AI_API_KEY,
  ANTHROPIC_API_KEY: () => process.env.ANTHROPIC_API_KEY,
  OPENAI_API_KEY: () => process.env.OPENAI_API_KEY,
  DEEPSEEK_API_KEY: () => process.env.DEEPSEEK_API_KEY,
};

function isPresent(value: string | undefined): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

export function readProviderKey(name: ProviderKeyName): string | undefined {
  const value = KEY_READERS[name]();
  return isPresent(value) ? value : undefined;
}

export function providerKeysSet(): ProviderKeyName[] {
  return PROVIDER_KEY_NAMES.filter((name) => readProviderKey(name) !== undefined);
}
