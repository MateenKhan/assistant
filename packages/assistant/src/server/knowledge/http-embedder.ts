import { readApiKey, readServiceUrl, type ApiKeyName, type ServiceUrlName } from '../env';
import { EmbedError, hideKey, statusError } from './embed-error';
import { MissingKeyError, type Embedder } from './embedder';
import { inBatches } from './with-retry';

export const HARRIER_QUERY_PROMPT = 'Instruct: Given a web search query, retrieve relevant passages that answer the query\nQuery: ';

export interface HttpEmbedderSettings {
  baseUrlName: ServiceUrlName;
  apiKeyName?: ApiKeyName;
  model: string;
  requestModel?: string;
  queryPrefix?: string;
  documentPrefix?: string;
  queryTimeoutMs?: number;
  documentTimeoutMs?: number;
  batchSize?: number;
  fetch?: typeof fetch;
}

export const HTTP_EMBEDDER_DEFAULTS = {
  queryPrefix: '',
  documentPrefix: '',
  queryTimeoutMs: 3_000,
  documentTimeoutMs: 30_000,
  batchSize: 32,
} as const;

export interface EmbedServiceInfo {
  modelId: string;
  revision?: string;
}

export interface HttpEmbedder extends Embedder {
  info(): Promise<EmbedServiceInfo>;
}

interface Target {
  url: string;
  key?: string;
}

interface Call {
  method: 'GET' | 'POST';
  body?: unknown;
  timeoutMs: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function badResponse(message: string): EmbedError {
  return new EmbedError('bad_response', message);
}

function headersFor(call: Call, key: string | undefined): Record<string, string> {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (call.body !== undefined) headers['content-type'] = 'application/json';
  if (key) headers.authorization = `Bearer ${key}`;
  return headers;
}

async function send(fetchImpl: typeof fetch, target: Target, call: Call): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), call.timeoutMs);
  let response: Response;
  let text: string;
  try {
    response = await fetchImpl(target.url, {
      method: call.method,
      headers: headersFor(call, target.key),
      body: call.body === undefined ? undefined : JSON.stringify(call.body),
      signal: controller.signal,
    });
    text = await response.text();
  } catch (error) {
    if (controller.signal.aborted) throw new EmbedError('timeout', `embedding service did not answer within ${call.timeoutMs} ms`);
    const reason = error instanceof Error ? error.message : String(error);
    throw new EmbedError('unreachable', `embedding service could not be reached: ${hideKey(reason, target.key)}`);
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) throw statusError(response.status, text, response.headers.get('retry-after'), target.key);
  try {
    return JSON.parse(text);
  } catch {
    throw badResponse('embedding service answered with something that is not JSON');
  }
}

function vectorsFrom(body: unknown, count: number): number[][] {
  const data = isRecord(body) && Array.isArray(body.data) ? body.data : undefined;
  if (!data || data.length !== count) throw badResponse(`embedding service gave ${data?.length ?? 0} embeddings for ${count} texts`);
  const out = new Array<number[] | undefined>(count);
  data.forEach((item: unknown, position) => {
    const index = isRecord(item) && typeof item.index === 'number' ? item.index : position;
    const embedding = isRecord(item) ? item.embedding : undefined;
    const valid = Array.isArray(embedding) && embedding.every((value) => typeof value === 'number');
    if (!valid || !Number.isInteger(index) || index < 0 || index >= count || out[index]) {
      throw badResponse(`embedding service gave a malformed embedding at position ${position}`);
    }
    out[index] = embedding;
  });
  return out as number[][];
}

function infoFrom(body: unknown): EmbedServiceInfo {
  const modelId = isRecord(body) ? (body.modelId ?? body.model_id) : undefined;
  if (typeof modelId !== 'string' || modelId === '') throw badResponse('embedding service info names no model');
  const revision = isRecord(body) ? (body.revision ?? body.model_sha) : undefined;
  return typeof revision === 'string' ? { modelId, revision } : { modelId };
}

export function createHttpEmbedder(overrides: HttpEmbedderSettings): HttpEmbedder {
  const settings = { ...HTTP_EMBEDDER_DEFAULTS, ...overrides };
  const fetchImpl = settings.fetch ?? fetch;
  const target = (path: string): Target => {
    const base = readServiceUrl(settings.baseUrlName);
    if (!base) throw new MissingKeyError(settings.baseUrlName);
    const key = settings.apiKeyName ? readApiKey(settings.apiKeyName) : undefined;
    return { url: `${base.replace(/\/+$/, '')}${path}`, key };
  };
  const embed = async (texts: readonly string[], timeoutMs: number) => {
    const body = settings.requestModel ? { model: settings.requestModel, input: texts } : { input: texts };
    return vectorsFrom(await send(fetchImpl, target('/v1/embeddings'), { method: 'POST', body, timeoutMs }), texts.length);
  };
  return {
    model: settings.model,
    async embedDocuments(texts) {
      const out: number[][] = [];
      const prefixed = texts.map((text) => `${settings.documentPrefix}${text}`);
      for (const batch of inBatches(prefixed, settings.batchSize)) out.push(...(await embed(batch, settings.documentTimeoutMs)));
      return out;
    },
    async embedQuery(text) {
      const [vector] = await embed([`${settings.queryPrefix}${text}`], settings.queryTimeoutMs);
      if (!vector) throw badResponse('embedding service gave no embedding for the query');
      return vector;
    },
    async info() {
      return infoFrom(await send(fetchImpl, target('/info'), { method: 'GET', timeoutMs: settings.queryTimeoutMs }));
    },
  };
}
