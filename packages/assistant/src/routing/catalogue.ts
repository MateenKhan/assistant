export const PROVIDERS = [
  {
    id: 'google', label: 'Google Gemini', env: 'GOOGLE_GENERATIVE_AI_API_KEY', model: 'gemini-3.5-flash-lite', access: 'free',
    keys: 'https://aistudio.google.com/apikey',
    limits: 'https://ai.google.dev/gemini-api/docs/pricing',
    terms: 'Check project limits and data use. Google requires paid service for apps offered in the EEA, Switzerland or UK.',
    url: '',
  },
  {
    id: 'groq', label: 'Groq', env: 'GROQ_API_KEY', model: 'openai/gpt-oss-20b', access: 'free',
    keys: 'https://console.groq.com/keys',
    limits: 'https://console.groq.com/docs/rate-limits',
    terms: 'Free plan limits vary by model and organisation.',
    url: 'https://api.groq.com/openai/v1',
  },
  {
    id: 'openrouter', label: 'OpenRouter', env: 'OPENROUTER_API_KEY', model: 'openrouter/free', access: 'free',
    keys: 'https://openrouter.ai/settings/keys',
    limits: 'https://openrouter.ai/docs/api-reference/limits',
    terms: 'Use the free router or a :free model. Requests can go to other inference providers.',
    url: 'https://openrouter.ai/api/v1',
  },
  {
    id: 'zai', label: 'Z.ai', env: 'ZAI_API_KEY', model: 'glm-4.7-flash', access: 'free',
    keys: 'https://z.ai/manage-apikey/apikey-list',
    limits: 'https://docs.z.ai/guides/overview/pricing',
    terms: 'Select a Flash model listed at zero cost. FlashX is separate.',
    url: 'https://api.z.ai/api/paas/v4',
  },
  {
    id: 'cloudflare', label: 'Cloudflare Workers AI', env: 'CLOUDFLARE_API_TOKEN', model: '', access: 'free',
    keys: 'https://dash.cloudflare.com/profile/api-tokens',
    limits: 'https://developers.cloudflare.com/workers-ai/platform/pricing/',
    terms: '10,000 neurons per day shared across the account. Use Workers Free to stop at the allowance.',
    url: 'https://api.cloudflare.com/client/v4/accounts/{account}/ai/v1',
  },
  {
    id: 'siliconflow', label: 'SiliconFlow', env: 'SILICONFLOW_API_KEY', model: '', access: 'free',
    keys: 'https://cloud.siliconflow.com/account/ak',
    limits: 'https://docs.siliconflow.com/en/userguide/rate-limits/rate-limit-and-upgradation',
    terms: 'Select a zero-price chat model in the international console. Account limits apply.',
    url: 'https://api.siliconflow.com/v1',
  },
  {
    id: 'nvidia', label: 'NVIDIA NIM', env: 'NVIDIA_API_KEY', model: '', access: 'development',
    keys: 'https://build.nvidia.com/explore/discover?modal=api-key',
    limits: 'https://build.nvidia.com/explore/discover',
    terms: 'Free endpoints for development. Check model licence.',
    url: 'https://integrate.api.nvidia.com/v1',
  },
  {
    id: 'cohere', label: 'Cohere', env: 'COHERE_API_KEY', model: '', access: 'development',
    keys: 'https://dashboard.cohere.com/api-keys',
    limits: 'https://docs.cohere.com/v2/docs/rate-limits',
    terms: 'Trial key for evaluation, up to 1,000 calls per month with model limits.',
    url: 'https://api.cohere.ai/compatibility/v1',
  },
  {
    id: 'cerebras', label: 'Cerebras', env: 'CEREBRAS_API_KEY', model: '', access: 'trial',
    keys: 'https://cloud.cerebras.ai/',
    limits: 'https://inference-docs.cerebras.ai/support/rate-limits',
    terms: 'Trial credits require a verified payment method and expire after 30 days.',
    url: 'https://api.cerebras.ai/v1',
  },
  {
    id: 'alibaba', label: 'Alibaba Model Studio', env: 'DASHSCOPE_API_KEY', model: '', access: 'trial',
    keys: 'https://modelstudio.console.alibabacloud.com/?tab=globalset#/apikey',
    limits: 'https://www.alibabacloud.com/help/en/model-studio/new-free-quota',
    terms: 'Eligible new users only. Singapore endpoint. Enable free quota only and verify model expiry.',
    url: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
  },
] as const;

export const PAID_PROVIDERS = [
  {
    id: 'openai', label: 'OpenAI GPT', env: 'OPENAI_API_KEY', model: 'gpt-5.4-mini', access: 'paid',
    keys: 'https://platform.openai.com/api-keys', limits: 'https://openai.com/api/pricing/',
    terms: 'OpenAI API billing is separate from a ChatGPT login.', url: 'https://api.openai.com/v1',
  },
  {
    id: 'deepseek', label: 'DeepSeek', env: 'DEEPSEEK_API_KEY', model: 'deepseek-flash', access: 'paid',
    keys: 'https://platform.deepseek.com/api_keys', limits: 'https://api-docs.deepseek.com/quick_start/pricing/',
    terms: 'Check your balance and the selected model price.', url: 'https://api.deepseek.com',
  },
  {
    id: 'anthropic', label: 'Anthropic Claude', env: 'ANTHROPIC_API_KEY', model: 'claude-haiku-5-5', access: 'paid',
    keys: 'https://platform.claude.com/settings/keys', limits: 'https://claude.com/pricing',
    terms: 'Use a restricted device key or run from a trusted server.', url: 'https://api.anthropic.com/v1',
  },
  { ...PROVIDERS[0], id: 'google-paid', env: 'GEMINI_PAID_API_KEY', access: 'paid', terms: 'Use a separate billing-enabled project.' },
  { ...PROVIDERS[2], id: 'openrouter-paid', env: 'OPENROUTER_PAID_API_KEY', access: 'paid', model: '', terms: 'Choose a specific model and verify its billing rate.' },
] as const;

const ALL = [...PROVIDERS, ...PAID_PROVIDERS];
export type Provider = typeof ALL[number];
export type ProviderId = Provider['id'];
export type Route = { id: ProviderId; model: string; account?: string };

export function provider(id: string): Provider {
  const row = ALL.find(item => item.id === id);
  if (!row) throw new Error('Unknown provider');
  return row;
}

export function validRoute({ id, model, account }: Route): boolean {
  if (typeof model !== 'string' || model.includes('..') || !/^[a-zA-Z0-9@_.:/-]{1,180}$/.test(model)) return false;
  if (id === 'cloudflare') return /^[a-f0-9]{32}$/i.test(account ?? '');
  if (id === 'openrouter') return model === 'openrouter/free' || model.endsWith(':free');
  if (id === 'zai') return ['glm-4.7-flash', 'glm-4.5-flash'].includes(model);
  return true;
}
