import { createAnthropic } from '@ai-sdk/anthropic';
import { createDeepSeek } from '@ai-sdk/deepseek';
import { createGoogle } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import type { LanguageModel } from 'ai';
import type { ProviderKeyName } from '../env';
import { DEFAULT_MODELS, type ModelChoice, type ModelDefaults, type ProviderId } from './model-defaults';

export type ProviderRow = {
  id: string;
  keyName: ProviderKeyName;
  models: readonly ModelChoice[];
  create(modelId: string, key: string): LanguageModel;
};

type RowRecipe = {
  id: ProviderId;
  keyName: ProviderKeyName;
  create(modelId: string, key: string): LanguageModel;
};

const RECIPES: readonly RowRecipe[] = [
  {
    id: 'google',
    keyName: 'GOOGLE_GENERATIVE_AI_API_KEY',
    create: (modelId, apiKey) => createGoogle({ apiKey })(modelId),
  },
  {
    id: 'anthropic',
    keyName: 'ANTHROPIC_API_KEY',
    create: (modelId, apiKey) => createAnthropic({ apiKey })(modelId),
  },
  {
    id: 'openai',
    keyName: 'OPENAI_API_KEY',
    create: (modelId, apiKey) => createOpenAI({ apiKey })(modelId),
  },
  {
    id: 'deepseek',
    keyName: 'DEEPSEEK_API_KEY',
    create: (modelId, apiKey) => createDeepSeek({ apiKey })(modelId),
  },
];

export function createProviderRows(models: ModelDefaults = DEFAULT_MODELS): ProviderRow[] {
  return RECIPES.map((recipe) => ({ ...recipe, models: models[recipe.id] }));
}

export const PROVIDER_ROWS: readonly ProviderRow[] = createProviderRows();

export function findProviderRow(rows: readonly ProviderRow[], id: string): ProviderRow | undefined {
  return rows.find((row) => row.id === id);
}
