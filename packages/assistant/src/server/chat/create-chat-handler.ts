import type { ToolSet } from 'ai';
import { noticeInLanguage, readQuestionWith } from '../../question/run-steps';
import { OPEN_GATE, type CallContext, type CallGate, type CallUsage, type LimitDecision } from '../call-gate';
import { withOffTopicRule } from '../fence';
import { readyLinks, type ChainLink, type ReadyLink } from '../providers/chain';
import { PROVIDER_ROWS, type ProviderRow } from '../providers/registry';
import { admitChatRequest, type Authorize, type ChatAccess, type ChatIdentity } from './access';
import { contextBlock, toModelMessages, type ChatBody } from './body';
import { actionEvent, resolveChatActions, type ChatActions, type ResolvedChatActions } from './chat-actions';
import { SSE_HEADERS, type ChatEvent } from './events';
import { createGrounding, lastUserText, type Grounding, type GroundingFinding } from './grounding/create-grounding';
import type { GroundingOptions } from './grounding/grounding-settings';
import { createLinkStep } from './model-step';
import { eventsResponse, eventStream, jsonResponse } from './responses';
import { streamAlongChain, type ChainOutcome } from './run-chain';
import { DEFAULT_LOGGER, safeLine, type ChatLogger } from './safe-log';

export type { ChatAccess, ChatIdentity } from './access';

export type SystemPromptInput = {
  identity: ChatIdentity | null;
  context?: string;
};

export type SystemPromptBuilder = (input: SystemPromptInput) => string | Promise<string>;

export type ChatHandlerOptions = {
  chain: readonly ChainLink[];
  systemPrompt?: string | SystemPromptBuilder;
  authorize?: Authorize;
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
  grounding?: GroundingOptions;
};

export type ChatHandler = (request: Request) => Promise<Response>;

type Settings = Required<Omit<ChatHandlerOptions, 'authorize' | 'tools' | 'actions' | 'grounding'>> &
  Pick<ChatHandlerOptions, 'authorize' | 'tools' | 'actions'>;

type Parts = { actions: ResolvedChatActions | null; grounding: Grounding | null };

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

type Meter = { link: ReadyLink; spent: CallUsage; settled: boolean };

async function settle(settings: Settings, identity: ChatIdentity | null, meter: Meter | null, secrets: readonly string[]): Promise<void> {
  if (!meter || meter.settled) return;
  meter.settled = true;
  await chargeCall(settings, identity, meter.link, { ...meter.spent }, secrets);
}

function totalOf(usage: CallUsage, meter: Meter | null): CallUsage {
  if (!meter) return usage;
  return { inputTokens: usage.inputTokens + meter.spent.inputTokens, outputTokens: usage.outputTokens + meter.spent.outputTokens };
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
  meter: Meter | null,
): AsyncGenerator<ChatEvent, void> {
  try {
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
    const usage = totalOf(outcome.usage, meter);
    if (meter) meter.settled = true;
    const credits = await chargeCall(settings, identity, outcome.link, usage, secrets);
    yield { type: 'usage', ...usage, credits };
    yield { type: 'done' };
  } finally {
    await settle(settings, identity, meter, secrets);
  }
}

async function askGate(settings: Settings, context: CallContext, secrets: readonly string[]): Promise<LimitDecision> {
  try {
    return await settings.gate.beforeCall(context);
  } catch (error) {
    settings.log(safeLine(`assistant chat: beforeCall failed ${String(error)}`, secrets));
    return { allowed: false, code: 'limits_unavailable' };
  }
}

function groundingRefusal(grounding: Grounding | null, identity: ChatIdentity | null, question: string): Response | null {
  const admission = grounding?.admit(identity, question, Date.now());
  if (admission?.kind === 'notice') return eventsResponse(admission.events);
  return admission?.kind === 'burst' ? jsonResponse(429, { code: 'burst' }) : null;
}

function withGrounding(system: string, finding: GroundingFinding | null): string {
  return finding?.kind === 'answer' ? `${system}\n\n${finding.system}` : system;
}

async function gateRefusal(settings: Settings, context: CallContext, secrets: readonly string[]): Promise<Response | null> {
  const decision = await askGate(settings, context, secrets);
  if (decision.allowed) return null;
  const limited: Record<string, string> = { code: decision.code };
  if (decision.resetsAt) limited.resetsAt = decision.resetsAt;
  return jsonResponse(429, limited);
}

type Asked = {
  request: Request;
  identity: ChatIdentity | null;
  body: ChatBody;
  links: readonly ReadyLink[];
  first: ReadyLink;
  secrets: readonly string[];
  question: string;
  meter: Meter | null;
};

async function answer(settings: Settings, parts: Parts, asked: Asked): Promise<Response> {
  const { actions, grounding } = parts;
  const { identity, body, links, first, secrets, question, meter } = asked;
  const reads = meter ? grounding?.readQuestion : undefined;
  const controller = linkAbort(asked.request);
  const step = meter ? createLinkStep(first, controller.signal, meter.spent) : null;
  const reading = reads && step ? await readQuestionWith(step, reads, body.messages) : null;
  const finding = grounding ? await grounding.find(question, reading?.query) : null;
  if (finding?.kind === 'notice') {
    const events = reads && step ? await noticeInLanguage(step, reads, finding.events, reading) : finding.events;
    await settle(settings, identity, meter, secrets);
    return eventsResponse(events);
  }
  if (!meter) {
    const refused = await gateRefusal(settings, callContext(settings, identity, first), secrets);
    if (refused) return refused;
  }
  const chain = streamAlongChain({
    links,
    system: withGrounding(await buildSystem(settings, actions, identity, body), finding),
    messages: toModelMessages(body, settings.fenceUserText),
    tools: actions ? { ...settings.tools, ...actions.tools } : settings.tools,
    signal: controller.signal,
    maxRetriesPerProvider: settings.maxRetriesPerProvider,
    maxSteps: settings.maxSteps,
    maxOutputTokens: finding ? grounding?.maxOutputTokens : undefined,
    log: settings.log,
  });
  const started = await startChain(chain);
  if (finding?.kind === 'answer') started.buffered.unshift({ type: 'sources', sources: finding.sources });
  if (started.outcome?.kind === 'failed' || started.outcome?.kind === 'aborted') await settle(settings, identity, meter, secrets);
  if (started.outcome?.kind === 'failed') return jsonResponse(502, { code: 'provider_error' });
  if (started.outcome?.kind === 'aborted') return jsonResponse(499, { code: 'client_closed' });
  return new Response(eventStream(finishEvents(settings, actions, identity, started, secrets, meter), controller), {
    status: 200,
    headers: SSE_HEADERS,
  });
}

async function handle(settings: Settings, parts: Parts, request: Request): Promise<Response> {
  const admission = await admitChatRequest(settings, request);
  if (admission.kind === 'refused') return admission.response;
  const { identity, body } = admission;
  const links = readyLinks(settings.chain, settings.providers);
  const first = links[0];
  if (!first) return jsonResponse(503, { code: 'not_configured' });
  const secrets = links.map((link) => link.key);
  const question = lastUserText(body.messages);
  const shaped = groundingRefusal(parts.grounding, identity, question);
  if (shaped) return shaped;
  if (!parts.grounding?.readQuestion) return answer(settings, parts, { request, identity, body, links, first, secrets, question, meter: null });
  const refused = await gateRefusal(settings, callContext(settings, identity, first), secrets);
  if (refused) return refused;
  const meter: Meter = { link: first, spent: { inputTokens: 0, outputTokens: 0 }, settled: false };
  try {
    return await answer(settings, parts, { request, identity, body, links, first, secrets, question, meter });
  } catch (error) {
    await settle(settings, identity, meter, secrets);
    throw error;
  }
}

export function createChatHandler(options: ChatHandlerOptions): ChatHandler {
  const settings: Settings = { ...DEFAULTS, ...options };
  const parts: Parts = {
    actions: resolveChatActions(options.actions),
    grounding: options.grounding ? createGrounding(options.grounding, (line) => settings.log(line)) : null,
  };
  return async (request) => {
    try {
      return await handle(settings, parts, request);
    } catch (error) {
      const secrets = readyLinks(settings.chain, settings.providers).map((link) => link.key);
      settings.log(safeLine(`assistant chat: request failed ${String(error)}`, secrets));
      return jsonResponse(500, { code: 'internal' });
    }
  };
}
