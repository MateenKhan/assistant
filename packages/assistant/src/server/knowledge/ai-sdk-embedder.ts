import { createGoogle } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { embedMany, type EmbeddingModel } from 'ai';

import { readProviderKey, type ProviderKeyName } from '../env';
import type { Embedder } from './embedder';
import { EMBED_REQUEST_DEFAULTS, type EmbedRequestSettings } from './settings';
import { inBatches, withRetry } from './with-retry';

export type EmbedTask = 'document' | 'query';
type ProviderOptions = Parameters<typeof embedMany>[0]['providerOptions'];

export interface EmbeddingProvider {
  keyName: ProviderKeyName;
  defaultModel: string;
  model(apiKey: string, modelId: string): EmbeddingModel;
  options(task: EmbedTask): ProviderOptions;
}

export type EmbeddingProviderName = 'google' | 'openai';

const GOOGLE_TASK_TYPES: Readonly<Record<EmbedTask, string>> = {
  document: 'RETRIEVAL_DOCUMENT',
  query: 'RETRIEVAL_QUERY',
};

export const EMBEDDING_PROVIDERS: Readonly<Record<EmbeddingProviderName, EmbeddingProvider>> = {
  google: {
    keyName: 'GOOGLE_GENERATIVE_AI_API_KEY',
    defaultModel: 'gemini-embedding-001',
    model: (apiKey, modelId) => createGoogle({ apiKey }).embeddingModel(modelId),
    options: (task) => ({ google: { taskType: GOOGLE_TASK_TYPES[task] } }),
  },
  openai: {
    keyName: 'OPENAI_API_KEY',
    defaultModel: 'text-embedding-3-small',
    model: (apiKey, modelId) => createOpenAI({ apiKey }).embeddingModel(modelId),
    options: () => undefined,
  },
};

export interface AiSdkEmbedderSettings extends EmbedRequestSettings {
  provider: EmbeddingProviderName;
  model?: string;
}

export const AI_SDK_EMBEDDER_DEFAULTS: Readonly<AiSdkEmbedderSettings> = {
  ...EMBED_REQUEST_DEFAULTS,
  provider: 'google',
};

export function isEmbeddingProviderName(name: string): name is EmbeddingProviderName {
  return Object.hasOwn(EMBEDDING_PROVIDERS, name);
}

export function createAiSdkEmbedder(overrides: Partial<AiSdkEmbedderSettings> = {}): Embedder | undefined {
  const settings = { ...AI_SDK_EMBEDDER_DEFAULTS, ...overrides };
  const provider: EmbeddingProvider = EMBEDDING_PROVIDERS[settings.provider];
  const apiKey = readProviderKey(provider.keyName);
  if (apiKey === undefined) return undefined;
  const modelId = settings.model ?? provider.defaultModel;
  const model = provider.model(apiKey, modelId);
  const embedBatch = (values: string[], task: EmbedTask) =>
    withRetry(
      async (abortSignal) => {
        const result = await embedMany({ model, values, maxRetries: 0, abortSignal, providerOptions: provider.options(task) });
        if (result.embeddings.length !== values.length) {
          throw new Error(`model returned ${result.embeddings.length} embeddings for ${values.length} texts`);
        }
        return result.embeddings;
      },
      settings,
    );
  return {
    model: `${settings.provider}:${modelId}`,
    async embedDocuments(texts) {
      const out: number[][] = [];
      for (const batch of inBatches(texts, settings.batchSize)) out.push(...(await embedBatch(batch, 'document')));
      return out;
    },
    async embedQuery(text) {
      const [vector] = await embedBatch([text], 'query');
      if (!vector) throw new Error('model returned no embedding for the query');
      return vector;
    },
  };
}
