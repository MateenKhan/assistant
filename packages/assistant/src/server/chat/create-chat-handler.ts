import type { ToolSet } from 'ai';
import { OPEN_GATE, type CallContext, type CallGate, type CallUsage, type LimitDecision } from '../call-gate';
import { withOffTopicRule } from '../fence';
import { readyLinks, type ChainLink, type ReadyLink } from '../providers/chain';
import { PROVIDER_ROWS, type ProviderRow } from '../providers/registry';
import { contextBlock, parseChatBody, toModelMessages, type ChatBody } from './body';
import { actionEvent, resolveChatActions, type ChatActions, type ResolvedChatActions } from './chat-actions';
import { encodeEvent, SSE_HEADERS, type ChatEvent } from './events';
import { streamAlongChain, type ChainOutcome } from './run-chain';
import { DEFAULT_LOGGER, safeLine, type ChatLogger } from './safe-log';

export type ChatIdentity = {
  userId: string;
  planId: string;
  deviceId?: string;
  ipPrefix?: string;
};

export type ChatAccess = 'everyone' | 'signed-in' | 'nobody';

export type SystemPromptInput = {
  identity: ChatIdentity | null;
  context?: string;
};

export type SystemPromptBuilder = (input: SystemPromptInput) => string | Promise<string>;

export type ChatHandlerOptions = {
  chain: readonly ChainLink[];
  systemPrompt?: string | SystemPromptBuilder;
  authorize?: (request: Request) => ChatIdentity | null | Promise<ChatIdentity | null>;
  chatAccess?: ChatAccess;
  gate?: CallGate;
  tools?: ToolSet;
  actions?: ChatActions;
  providers?: readonly ProviderRow[];
  offTopicRule?: boolean;
  fenceUserText?: boolean;
  maxRetriesPerProvider?: number;
  maxSteps?: number;
  maxTurns?: number;
  anonymousPlanId?: string;
  log?: ChatLogger;
};

export type ChatHandler = (request: Request) => Promise<Response>;

type Settings = Required<Omit<ChatHandlerOptions, 'authorize' | 'tools' | 'actions'>> &
  Pick<ChatHandlerOptions, 'authorize' | 'tools' | 'actions'>;

const DEFAULTS = {
  systemPrompt: '',
  chatAccess: 'signed-in',
  gate: OPEN_GATE,
  providers: PROVIDER_ROWS,
  offTopicRule: true,
  fenceUserText: true,
  maxRetriesPerProvider: 0,
  maxSteps: 5,
  maxTurns: 100,
  anonymousPlanId: 'anonymous',
  log: DEFAULT_LOGGER,
} as const satisfies Omit<Settings, 'chain' | 'authorize' | 'tools' | 'actions'>;

function jsonResponse(status: number, body: Record<string, string>): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

type AccessRule = { asksIdentity: boolean; refuse: (identity: ChatIdentity | null) => Response | null };

const ACCESS_RULES: Readonly<Record<ChatAccess, AccessRule>> = {
  everyone: { asksIdentity: true, refuse: () => null },
  'signed-in': {
    asksIdentity: true,
    refuse: (identity) => (identity ? null : jsonResponse(401, { code: 'not_signed_in' })),
  },
  nobody: { asksIdentity: false, refuse: () => jsonResponse(403, { code: 'chat_disabled' }) },
};

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

async function buildSystem(
  settings: Settings,
  actions: ResolvedChatActions | null,
  identity: ChatIdentity | null,
  body: ChatBody,
): Promise<string> {
  const source = settings.systemPrompt;
  const base = typeof source === 'function' ? await source({ identity, context: body.context }) : source;
  const ruled = settings.offTopicRule ? withOffTopicRule(base) : base;
  const withActions = actions ? `${ruled}\n\n${actions.prompt}` : ruled;
  return withActions + contextBlock(body.context);
}

function callContext(settings: Settings, identity: ChatIdentity | null, link: ReadyLink): CallContext {
  return {
    userId: identity?.userId ?? null,
    planId: identity?.planId ?? settings.anonymousPlanId,
    deviceId: identity?.deviceId,
    ipPrefix: identity?.ipPrefix,
    ownKey: false,
    provider: link.row.id,
    model: link.modelId,
  };
}

function linkAbort(request: Request): AbortController {
  const controller = new AbortController();
  if (request.signal.aborted) controller.abort();
  else request.signal.addEventListener('abort', () => controller.abort(), { once: true });
  return controller;
}

async function chargeCall(
  settings: Settings,
  identity: ChatIdentity | null,
  link: ReadyLink,
  usage: CallUsage,
  secrets: readonly string[],
): Promise<number> {
  try {
    const charge = await settings.gate.afterCall(callContext(settings, identity, link), usage);
    return charge.credits;
  } catch (error) {
    settings.log(safeLine(`assistant chat: afterCall failed ${String(error)}`, secrets));
    return 0;
  }
}

function eventStream(events: AsyncGenerator<ChatEvent, void>, controller: AbortController): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async pull(stream) {
      const step = await events.next();
      if (step.done) stream.close();
      else stream.enqueue(encoder.encode(encodeEvent(step.value)));
    },
    async cancel() {
      controller.abort();
      await events.return();
    },
  });
}

type Started = {
  buffered: ChatEvent[];
  rest: AsyncGenerator<ChatEvent, ChainOutcome>;
  outcome?: ChainOutcome;
};

async function startChain(rest: AsyncGenerator<ChatEvent, ChainOutcome>): Promise<Started> {
  const buffered: ChatEvent[] = [];
  for (;;) {
    const step = await rest.next();
    if (step.done) return { buffered, rest, outcome: step.value };
    buffered.push(step.value);
    if (step.value.type === 'text') return { buffered, rest };
  }
}

async function* finishEvents(
  settings: Settings,
  actions: ResolvedChatActions | null,
  identity: ChatIdentity | null,
  started: Started,
  secrets: readonly string[],
): AsyncGenerator<ChatEvent, void> {
  yield* started.buffered;
  const outcome = started.outcome ?? (yield* started.rest);
  if (outcome.kind === 'aborted') return;
  if (outcome.kind === 'failed') {
    yield { type: 'error', code: 'provider_error' };
    yield { type: 'done' };
    return;
  }
  const proposed = actions ? actionEvent(actions, outcome.toolCalls, settings.tools) : null;
  if (proposed) yield proposed;
  const credits = await chargeCall(settings, identity, outcome.link, outcome.usage, secrets);
  yield { type: 'usage', ...outcome.usage, credits };
  yield { type: 'done' };
}

async function askGate(settings: Settings, context: CallContext, secrets: readonly string[]): Promise<LimitDecision> {
  try {
    return await settings.gate.beforeCall(context);
  } catch (error) {
    settings.log(safeLine(`assistant chat: beforeCall failed ${String(error)}`, secrets));
    return { allowed: false, code: 'limits_unavailable' };
  }
}

async function handle(settings: Settings, actions: ResolvedChatActions | null, request: Request): Promise<Response> {
  if (request.method !== 'POST') return jsonResponse(405, { code: 'method_not_allowed' });
  const access = ACCESS_RULES[settings.chatAccess];
  const identity = access.asksIdentity && settings.authorize ? await settings.authorize(request) : null;
  const refusal = access.refuse(identity);
  if (refusal) return refusal;
  const body = parseChatBody(await readJson(request), settings.maxTurns);
  if (!body) return jsonResponse(400, { code: 'bad_request' });
  const links = readyLinks(settings.chain, settings.providers);
  const first = links[0];
  if (!first) return jsonResponse(503, { code: 'not_configured' });
  const secrets = links.map((link) => link.key);
  const decision = await askGate(settings, callContext(settings, identity, first), secrets);
  if (!decision.allowed) {
    const limited: Record<string, string> = { code: decision.code };
    if (decision.resetsAt) limited.resetsAt = decision.resetsAt;
    return jsonResponse(429, limited);
  }
  const controller = linkAbort(request);
  const chain = streamAlongChain({
    links,
    system: await buildSystem(settings, actions, identity, body),
    messages: toModelMessages(body, settings.fenceUserText),
    tools: actions ? { ...settings.tools, ...actions.tools } : settings.tools,
    signal: controller.signal,
    maxRetriesPerProvider: settings.maxRetriesPerProvider,
    maxSteps: settings.maxSteps,
    log: settings.log,
  });
  const started = await startChain(chain);
  if (started.outcome?.kind === 'failed') return jsonResponse(502, { code: 'provider_error' });
  if (started.outcome?.kind === 'aborted') return jsonResponse(499, { code: 'client_closed' });
  return new Response(eventStream(finishEvents(settings, actions, identity, started, secrets), controller), {
    status: 200,
    headers: SSE_HEADERS,
  });
}

export function createChatHandler(options: ChatHandlerOptions): ChatHandler {
  const settings: Settings = { ...DEFAULTS, ...options };
  const actions = resolveChatActions(options.actions);
  return async (request) => {
    try {
      return await handle(settings, actions, request);
    } catch (error) {
      const secrets = readyLinks(settings.chain, settings.providers).map((link) => link.key);
      settings.log(safeLine(`assistant chat: request failed ${String(error)}`, secrets));
      return jsonResponse(500, { code: 'internal' });
    }
  };
}
