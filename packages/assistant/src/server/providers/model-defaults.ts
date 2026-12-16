export type ProviderId = 'google' | 'anthropic' | 'openai' | 'deepseek';

export type ModelChoice = {
  id: string;
  label: string;
  costRank: number;
};

export type ModelDefaults = Readonly<Record<ProviderId, readonly ModelChoice[]>>;

export const DEFAULT_MODELS: ModelDefaults = {
  google: [
    { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash', costRank: 2 },
    { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite', costRank: 1 },
    { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', costRank: 3 },
  ],
  anthropic: [
    { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', costRank: 2 },
    { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', costRank: 1 },
    { id: 'claude-opus-5-5', label: 'Claude Opus 5.5', costRank: 3 },
  ],
  openai: [
    { id: 'gpt-5.4-mini', label: 'GPT-5.4 mini', costRank: 2 },
    { id: 'gpt-5.4-nano', label: 'GPT-5.4 nano', costRank: 1 },
    { id: 'gpt-5.5', label: 'GPT-5.5', costRank: 3 },
  ],
  deepseek: [
    { id: 'deepseek-v4-flash', label: 'DeepSeek V4 Flash', costRank: 1 },
    { id: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro', costRank: 2 },
  ],
};

export function withModelOverrides(overrides: Partial<Record<ProviderId, readonly ModelChoice[]>> = {}): ModelDefaults {
  return { ...DEFAULT_MODELS, ...overrides };
}
