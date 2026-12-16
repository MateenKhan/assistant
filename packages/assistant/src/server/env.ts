export const PROVIDER_KEY_NAMES = [
  'GOOGLE_GENERATIVE_AI_API_KEY',
  'ANTHROPIC_API_KEY',
  'OPENAI_API_KEY',
  'DEEPSEEK_API_KEY',
] as const;

export type ProviderKeyName = (typeof PROVIDER_KEY_NAMES)[number];

function isPresent(value: string | undefined): boolean {
  return typeof value === 'string' && value.trim() !== '';
}

function presence(): Record<ProviderKeyName, boolean> {
  return {
    GOOGLE_GENERATIVE_AI_API_KEY: isPresent(process.env.GOOGLE_GENERATIVE_AI_API_KEY),
    ANTHROPIC_API_KEY: isPresent(process.env.ANTHROPIC_API_KEY),
    OPENAI_API_KEY: isPresent(process.env.OPENAI_API_KEY),
    DEEPSEEK_API_KEY: isPresent(process.env.DEEPSEEK_API_KEY),
  };
}

export function providerKeysSet(): ProviderKeyName[] {
  const set = presence();
  return PROVIDER_KEY_NAMES.filter((name) => set[name]);
}
