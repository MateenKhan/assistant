import { groqDenial } from './groq-denial';
import { retryAt } from '../provider-usage';
import type { ModelPrice } from '../token-cost';
import { provider, validRoute, type ProviderId } from './catalogue';

export class ModelListError extends Error {}

export type ModelChoice = {
  id: string;
  label: string;
  context?: number;
  input?: number;
  output?: number;
  price?: ModelPrice;
};
export type Details = { choices: ModelChoice[]; account?: string };

function count(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

function perMillion(value: unknown) {
  if (typeof value !== 'string' && typeof value !== 'number') return;
  const n = Number(value);
  return String(value).trim() && Number.isFinite(n) && n >= 0 ? Number((n * 1e6).toPrecision(10)) : undefined;
}

function problem(response: Response) {
  const status = response.status;
  const retry = retryAt(response.headers.get('retry-after')?.trim());
  const guidance: Record<number, string> = {
    400: 'Check the key, selected provider and account settings.',
    401: 'The provider rejected the API key. Copy it again or replace it.',
    402: 'Review your balance and billing settings with the provider.',
    403: 'Access denied. Check key restrictions, project access and model listing permissions.',
    404: 'The model list is unavailable. Check the provider or enter the model ID manually.',
    429: 'Too many requests.' + (retry ? ' Try again after ' + new Date(retry).toLocaleString() + '.' : ' Check your quota and retry later.'),
  };
  return new ModelListError('HTTP ' + status + ' · ' + (guidance[status] ?? (status >= 500 ? 'The provider is unavailable. Retry later.' : 'Check the provider settings and retry.')));
}
type Send = (url: string, init: RequestInit) => Promise<Response>;

export async function listModels(id: ProviderId, key: string, account: string | undefined, signal: AbortSignal, send: Send = globalThis.fetch) {
  const entry = provider(id);
  const google = id === 'google' || id === 'google-paid';
  if (!key) throw new ModelListError('Enter an API key first.');
  const headers = new Headers();
  let endpoint = entry.url + '/models';
  if (google) {
    endpoint = 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000';
    headers.set('x-goog-api-key', key);
  } else if (id === 'anthropic') {
    headers.set('x-api-key', key);
    headers.set('anthropic-version', '2023-06-01');
    headers.set('anthropic-dangerous-direct-browser-access', 'true');
  } else {
    headers.set('Authorization', 'Bearer ' + key);
    if (id === 'cloudflare') {
      if (!validRoute({ id, account, model: 'check' })) throw new ModelListError('Enter a valid Cloudflare account ID.');
      endpoint = 'https://api.cloudflare.com/client/v4/accounts/' + account + '/ai/models/search?task=Text%20Generation&per_page=100';
    }
    if (id === 'cohere') endpoint = 'https://api.cohere.com/v1/models?endpoint=chat';
  }
  const url = new URL(endpoint);
  const choices = new Map<string, ModelChoice>();
  for (let page = 1; page <= 10; page++) {
    const response = await send(url.href, { headers, signal, redirect: 'error', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' });
    if (id === 'groq' && response.status === 403) throw new ModelListError(await groqDenial(response));
    if (!response.ok) throw problem(response);
    const data = await response.json();
    const items = data?.models ?? data?.data ?? data?.result;
    if (!Array.isArray(items)) break;
    for (const item of items) {
      if (!item || item.active === false) continue;
      if (google && !item.supportedGenerationMethods?.includes('generateContent')) continue;
      if (Array.isArray(item.architecture?.output_modalities) && !item.architecture.output_modalities.includes('text')) continue;
      const raw = google || id === 'cloudflare' || id === 'cohere' ? item.name : item.id;
      if (typeof raw !== 'string') continue;
      const model = google ? raw.replace(/^models\//, '') : raw;
      if (!validRoute({ id, account, model }) || /(?:^|[-/_.])(embedding[s]?|embed|whisper|tts|transcribe|imagen|image|audio|rerank|moderation|realtime)(?:$|[-/_.])/i.test(model)) continue;
      const name = item.displayName ?? item.display_name ?? item.name;
      const label = typeof name === 'string' && name.trim() && name !== raw ? name.slice(0, 150) : model;
      const choice: ModelChoice = { id: model, label };
      choice.input = count(item.inputTokenLimit ?? item.max_input_tokens);
      choice.output = count(item.outputTokenLimit ?? item.max_output_tokens ?? item.top_provider?.max_completion_tokens);
      choice.context = count(item.context_length ?? item.context_window);
      if (id === 'openrouter' || id === 'openrouter-paid') {
        const input = perMillion(item.pricing?.prompt);
        const output = perMillion(item.pricing?.completion);
        if (input !== undefined && output !== undefined) choice.price = { in: input, out: output };
      }
      choices.set(model, choice);
    }
    if (google && data.nextPageToken) url.searchParams.set('pageToken', data.nextPageToken);
    else if (id === 'anthropic' && data.has_more && data.last_id) url.searchParams.set('after_id', data.last_id);
    else if (id === 'cohere' && data.next_page_token) url.searchParams.set('page_token', data.next_page_token);
    else if (id === 'cloudflare' && page < data.result_info?.total_pages) url.searchParams.set('page', String(page + 1));
    else break;
  }
  return [...choices.values()].sort((a, b) => a.label.localeCompare(b.label));
}

export async function retrieveDetails(id: ProviderId, key: string, account: string | undefined, signal: AbortSignal, send: Send = globalThis.fetch): Promise<Details> {
  const choices = await listModels(id, key, account, signal, send);
  if (id !== 'openrouter' && id !== 'openrouter-paid') return { choices };
  try {
    const res = await send(provider(id).url + '/key', {
      headers: { Authorization: 'Bearer ' + key }, signal, redirect: 'error', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
    });
    if (!res.ok) throw problem(res);
    const data = (await res.json())?.data;
    const info = [];
    if (typeof data?.created_at === 'string' && Number.isFinite(Date.parse(data.created_at))) {
      info.push('Key created ' + new Date(data.created_at).toLocaleString());
    }
    if (Number.isFinite(data?.limit_remaining)) info.push('Key budget remaining $' + data.limit_remaining);
    if (Number.isFinite(data?.usage_daily)) info.push('Key spend today $' + data.usage_daily);
    return { choices, account: info.join(' · ') || undefined };
  } catch (error) {
    return { choices, account: error instanceof ModelListError ? error.message : 'Could not retrieve the key budget. Check the provider dashboard.' };
  }
}
