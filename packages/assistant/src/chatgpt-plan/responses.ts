import { createOpenAI } from '@ai-sdk/openai';
import { planHeaders } from '../provider-usage';
import { RESOURCE } from './oauth';

type Item = { type?: string; role?: string; content?: string | Array<{ text?: string }> };
type Input = { [field: string]: unknown; model?: string; instructions?: string; input: Item[]; tools?: Item[] };

export function planBody(body: Input) {
  const instructions = [body.instructions];
  const input = body.input.filter((item) => {
    if (item.role !== 'system' && item.role !== 'developer') return true;
    instructions.push(typeof item.content === 'string' ? item.content : item.content?.map((part) => part.text).join('\n'));
    return false;
  });
  const rules = instructions.filter(Boolean).join('\n\n');
  const tools = body.tools ?? [];
  if (tools.some((tool) => tool.type !== 'function')) throw new Error('Only local function tools are supported');
  return {
    model: body.model,
    input,
    store: false,
    stream: true,
    ...(rules ? { instructions: rules } : {}),
    ...(tools.length ? { tools: [{ type: 'namespace', name: 'assistant', description: 'Tools provided by the local app', tools }] } : {}),
  };
}

type RecordUsage = (input: number, output: number) => Promise<void>;

function checkedStream(response: Response, onUsage: RecordUsage): Response {
  if (!response.body) throw new Error('Empty ChatGPT response');
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let pending = '';
  let complete = false;
  let held = '';
  const stream = response.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    async transform(chunk, controller) {
      pending += decoder.decode(chunk, { stream: true });
      const frames = pending.split(/\r?\n\r?\n/);
      pending = frames.pop()!;
      for (const frame of frames) {
        const data = frame.split(/\r?\n/).filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trimStart()).join('\n');
        if (!data || data === '[DONE]') continue;
        const event = JSON.parse(data);
        if (event.type === 'response.failed' || event.type === 'response.incomplete' || event.type === 'error') {
          throw new Error('ChatGPT could not complete this response');
        }
        const record = frame + '\n\n';
        if (event.type === 'response.completed') {
          const input = event.response?.usage?.input_tokens;
          const output = event.response?.usage?.output_tokens;
          if (!complete && Number.isSafeInteger(input) && input >= 0 && Number.isSafeInteger(output) && output >= 0) {
            // keep: A local counter write must never discard a completed answer or trigger a paid retry.
            await onUsage(input, output).catch(() => undefined);
          }
          complete = true;
          controller.enqueue(encoder.encode(held + record));
          held = '';
        } else if (held || event.item?.type === 'function_call' || event.type?.startsWith('response.function_call_arguments.')) {
          held += record;
        } else {
          controller.enqueue(encoder.encode(record));
        }
      }
    },
    flush() {
      if (!complete) throw new Error('ChatGPT stream closed before completion');
    },
  }));
  const headers = planHeaders(response.headers);
  headers.set('content-type', 'text/event-stream');
  return new Response(stream, { headers });
}

export type PlanModel = { slug: string; displayName: string };

export function planApi(
  access: (clientId: string) => Promise<string>,
  record: (clientId: string, input: number, output: number) => Promise<void>,
) {
  const paused = new Set<string>();

  async function request(clientId: string, path: 'responses' | 'models', init: RequestInit) {
    if (paused.has(clientId)) return new Response(null, { status: 429 });
    const token = await access(clientId);
    const response = await fetch(RESOURCE + '/' + path, {
      ...init, redirect: 'error', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    });
    if (response.status === 429) {
      const error = await response.clone().json().catch(() => null);
      if (error?.error?.code === 'subscription_sharing_usage_limit_exceeded') paused.add(clientId);
    }
    return response;
  }

  async function models(clientId: string): Promise<PlanModel[]> {
    const response = await request(clientId, 'models', { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('ChatGPT model list unavailable (' + response.status + ')');
    const { models }: { models: Array<{ visibility: string; slug: string; display_name: string }> } = await response.json();
    return models.filter((item) => item.visibility === 'list').map((item) => ({ slug: item.slug, displayName: item.display_name }));
  }

  function model(clientId: string, modelId: string) {
    return createOpenAI({
      baseURL: RESOURCE,
      apiKey: 'local-session',
      fetch: async (_url, init) => {
        if (init?.method !== 'POST' || typeof init.body !== 'string') throw new Error('Invalid Responses request');
        const body = planBody(JSON.parse(init.body));
        const response = await request(clientId, 'responses', { method: 'POST', body: JSON.stringify(body), signal: init.signal });
        if (response.ok) return checkedStream(response, (input, output) => record(clientId, input, output));
        await response.body?.cancel();
        return Response.json({ error: { message: 'ChatGPT plan request failed', type: 'plan_error' } }, { status: response.status, headers: planHeaders(response.headers) });
      },
    }).responses(modelId);
  }

  return { model, models, paused };
}
