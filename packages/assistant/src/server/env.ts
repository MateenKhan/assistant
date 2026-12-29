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

export const SERVICE_KEY_NAMES = ['EMBEDDINGS_API_KEY', 'EMBEDDINGS_REBUILD_API_KEY'] as const;
export const SERVICE_URL_NAMES = ['EMBEDDINGS_BASE_URL', 'OPENAI_BASE_URL'] as const;

export type ServiceKeyName = (typeof SERVICE_KEY_NAMES)[number];
export type ServiceUrlName = (typeof SERVICE_URL_NAMES)[number];
export type ApiKeyName = ProviderKeyName | ServiceKeyName;

const SERVICE_KEY_READERS: Readonly<Record<ServiceKeyName, () => string | undefined>> = {
  EMBEDDINGS_API_KEY: () => process.env.EMBEDDINGS_API_KEY,
  EMBEDDINGS_REBUILD_API_KEY: () => process.env.EMBEDDINGS_REBUILD_API_KEY,
};

const SERVICE_URL_READERS: Readonly<Record<ServiceUrlName, () => string | undefined>> = {
  EMBEDDINGS_BASE_URL: () => process.env.EMBEDDINGS_BASE_URL,
  OPENAI_BASE_URL: () => process.env.OPENAI_BASE_URL,
};

function readNamed(readers: Readonly<Record<string, () => string | undefined>>, name: string): string | undefined {
  const reader = Object.hasOwn(readers, name) ? readers[name] : undefined;
  const value = reader?.();
  return isPresent(value) ? value : undefined;
}

export function readApiKey(name: ApiKeyName): string | undefined {
  return readNamed(KEY_READERS, name) ?? readNamed(SERVICE_KEY_READERS, name);
}

export function readServiceUrl(name: ServiceUrlName): string | undefined {
  return readNamed(SERVICE_URL_READERS, name)?.trim();
}

export function readRoutingEnv() {
  return {
    routes: process.env.ASSISTANT_ROUTES,
    paidRoutes: process.env.ASSISTANT_PAID_ROUTES,
    keys: {
      google: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
      groq: process.env.GROQ_API_KEY,
      openrouter: process.env.OPENROUTER_API_KEY,
      zai: process.env.ZAI_API_KEY,
      cloudflare: process.env.CLOUDFLARE_API_TOKEN,
      siliconflow: process.env.SILICONFLOW_API_KEY,
      nvidia: process.env.NVIDIA_API_KEY,
      cohere: process.env.COHERE_API_KEY,
      cerebras: process.env.CEREBRAS_API_KEY,
      alibaba: process.env.DASHSCOPE_API_KEY,
      openai: process.env.OPENAI_API_KEY,
      deepseek: process.env.DEEPSEEK_API_KEY,
      anthropic: process.env.ANTHROPIC_API_KEY,
      'google-paid': process.env.GEMINI_PAID_API_KEY,
      'openrouter-paid': process.env.OPENROUTER_PAID_API_KEY,
    },
  };
}
