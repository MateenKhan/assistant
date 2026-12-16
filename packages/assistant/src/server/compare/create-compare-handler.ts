import type { ModelMessage, ToolSet } from 'ai';
import type { CompareEvent, CompareModel, ComparePart } from '../../compare/compare-events';
import { OPEN_GATE, type CallContext, type CallGate, type LimitDecision } from '../call-gate';
import { contextBlock, toModelMessages } from '../chat/body';
import type { ChatAccess, ChatIdentity, SystemPromptBuilder } from '../chat/create-chat-handler';
import { SSE_HEADERS } from '../chat/events';
import { streamAlongChain, type ChainOutcome } from '../chat/run-chain';
import { DEFAULT_LOGGER, safeLine, type ChatLogger } from '../chat/safe-log';
import { readProviderKey } from '../env';
import { withOffTopicRule } from '../fence';
import { readyLinks, type ChainLink, type KeyReader, type ReadyLink } from '../providers/chain';
import { PROVIDER_ROWS, type ProviderRow } from '../providers/registry';
import { COMBINE_INSTRUCTION, combineMessages, type FinishedAnswer } from './combine-prompt';
import { parseCompareBody, type CompareBody } from './compare-body';
import { mergeStreams } from './merge-streams';

export type CompareHandlerOptions = {
  models: readonly ChainLink[];
  systemPrompt?: string | SystemPromptBuilder;
  authorize?: (request: Request) => ChatIdentity | null | Promise<ChatIdentity | null>;
  chatAccess?: ChatAccess;
  gate?: CallGate;
  tools?: ToolSet;
  providers?: readonly ProviderRow[];
  costRank?: (modelId: string) => number;
  combine?: boolean;
  combineInstruction?: string;
  offTopicRule?: boolean;
  fenceUserText?: boolean;
  maxRetriesPerProvider?: number;
  maxSteps?: number;
  maxTurns?: number;
  anonymousPlanId?: string;
  readKey?: KeyReader;
  log?: ChatLogger;
};

export type CompareHandler = (request: Request) => Promise<Response>;

type Optional = 'authorize' | 'tools' | 'costRank';
type Settings = Required<Omit<CompareHandlerOptions, Optional>> & Pick<CompareHandlerOptions, Optional>;

const DEFAULTS = {
  systemPrompt: '',
  chatAccess: 'signed-in',
  gate: OPEN_GATE,
  providers: PROVIDER_ROWS,
  combine: true,
  combineInstruction: COMBINE_INSTRUCTION,
  offTopicRule: true,
  fenceUserText: true,
  maxRetriesPerProvider: 0,
  maxSteps: 5,
  maxTurns: 100,
  anonymousPlanId: 'anonymous',
  readKey: readProviderKey,
  log: DEFAULT_LOGGER,
} as const satisfies Omit<Settings, 'models' | Optional>;

type Run = {
  settings: Settings;
  identity: ChatIdentity | null;
  signal: AbortSignal;
  secrets: readonly string[];
  system: string;
  messages: ModelMessage[];
};

function jsonResponse(status: number, body: Record<string, string>): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

const ACCESS_REFUSALS: Readonly<Record<ChatAccess, (identity: ChatIdentity | null) => Response | null>> = {
  everyone: () => null,
  'signed-in': (identity) => (identity ? null : jsonResponse(401, { code: 'not_signed_in' })),
  nobody: () => jsonResponse(403, { code: 'chat_disabled' }),
};

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function rankOf(settings: Settings, link: ReadyLink): number {
  if (settings.costRank) return settings.costRank(link.modelId);
  return link.row.models.find((model) => model.id === link.modelId)?.costRank ?? 0;
}

function labelOf(link: ReadyLink): string {
  return link.row.models.find((model) => model.id === link.modelId)?.label ?? link.modelId;
}

export function pickLeader(links: readonly ReadyLink[], rank: (link: ReadyLink) => number, named?: string): ReadyLink | undefined {
  const chosen = named === undefined ? undefined : links.find((link) => link.modelId === named);
  if (chosen) return chosen;
  return links.reduce<ReadyLink | undefined>((best, link) => (!best || rank(link) > rank(best) ? link : best), undefined);
}

function chosenLinks(settings: Settings, body: CompareBody): ReadyLink[] {
  const all = readyLinks(settings.models, settings.providers, settings.readKey);
  if (!body.models) return all;
  const wanted = new Set(body.models);
  return all.filter((link) => wanted.has(link.modelId));
}

function callContext(run: Run, link: ReadyLink): CallContext {
  return {
    userId: run.identity?.userId ?? null,
    planId: run.identity?.planId ?? run.settings.anonymousPlanId,
    deviceId: run.identity?.deviceId,
    ipPrefix: run.identity?.ipPrefix,
    ownKey: false,
    provider: link.row.id,
    model: link.modelId,
  };
}

async function askGate(run: Run, link: ReadyLink): Promise<LimitDecision> {
  try {
    return await run.settings.gate.beforeCall(callContext(run, link));
  } catch (error) {
    run.settings.log(safeLine(`assistant compare: beforeCall failed ${String(error)}`, run.secrets));
    return { allowed: false, code: 'limits_unavailable' };
  }
}

async function charge(run: Run, link: ReadyLink, outcome: Extract<ChainOutcome, { kind: 'ok' }>): Promise<number> {
  try {
    return (await run.settings.gate.afterCall(callContext(run, link), outcome.usage)).credits;
  } catch (error) {
    run.settings.log(safeLine(`assistant compare: afterCall failed ${String(error)}`, run.secrets));
    return 0;
  }
}

async function* runModel(
  run: Run,
  link: ReadyLink,
  part: ComparePart,
  messages: ModelMessage[],
  answers: Map<string, FinishedAnswer>,
): AsyncGenerator<CompareEvent, void> {
  const model = link.modelId;
  yield { type: 'start', model, part };
  const decision = await askGate(run, link);
  if (!decision.allowed) {
    yield decision.resetsAt
      ? { type: 'error', model, part, code: decision.code, resetsAt: decision.resetsAt }
      : { type: 'error', model, part, code: decision.code };
    return;
  }
  const chain = streamAlongChain({
    links: [link],
    system: run.system,
    messages,
    tools: run.settings.tools,
    signal: run.signal,
    maxRetriesPerProvider: run.settings.maxRetriesPerProvider,
    maxSteps: run.settings.maxSteps,
    log: run.settings.log,
  });
  let text = '';
  let step = await chain.next();
  while (!step.done) {
    if (step.value.type === 'text') {
      text += step.value.delta;
      yield { type: 'text', model, part, delta: step.value.delta };
    }
    step = await chain.next();
  }
  const outcome = step.value;
  if (outcome.kind === 'aborted' || run.signal.aborted) return;
  if (outcome.kind === 'failed') {
    yield { type: 'error', model, part, code: outcome.error.code };
    return;
  }
  const credits = await charge(run, link, outcome);
  answers.set(model, { label: labelOf(link), text });
  yield { type: 'usage', model, part, ...outcome.usage, credits };
  yield { type: 'finish', model, part };
}

async function* compareEvents(run: Run, links: readonly ReadyLink[], leader: ReadyLink, combine: boolean): AsyncGenerator<CompareEvent, void> {
  const models: CompareModel[] = links.map((link) => ({
    id: link.modelId,
    provider: link.row.id,
    label: labelOf(link),
    costRank: rankOf(run.settings, link),
  }));
  yield { type: 'models', models, leader: leader.modelId };
  const answers = new Map<string, FinishedAnswer>();
  yield* mergeStreams(links.map((link) => runModel(run, link, 'answer', run.messages, answers)));
  if (run.signal.aborted) return;
  const finished = links.flatMap((link) => answers.get(link.modelId) ?? []);
  if (combine && finished.length > 0) {
    const combined = combineMessages(run.messages, finished, run.settings.combineInstruction);
    yield* runModel(run, leader, 'combined', combined, new Map());
    if (run.signal.aborted) return;
  }
  yield { type: 'done' };
}

function eventStream(events: AsyncGenerator<CompareEvent, void>, controller: AbortController): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async pull(stream) {
      const step = await events.next();
      if (step.done) stream.close();
      else stream.enqueue(encoder.encode(`data: ${JSON.stringify(step.value)}\n\n`));
    },
    async cancel() {
      controller.abort();
      await events.return();
    },
  });
}

function followAbort(request: Request): AbortController {
  const controller = new AbortController();
  if (request.signal.aborted) controller.abort();
  else request.signal.addEventListener('abort', () => controller.abort(), { once: true });
  return controller;
}

async function buildSystem(settings: Settings, identity: ChatIdentity | null, body: CompareBody): Promise<string> {
  const source = settings.systemPrompt;
  const base = typeof source === 'function' ? await source({ identity, context: body.context }) : source;
  return (settings.offTopicRule ? withOffTopicRule(base) : base) + contextBlock(body.context);
}

async function handle(settings: Settings, request: Request): Promise<Response> {
  if (request.method !== 'POST') return jsonResponse(405, { code: 'method_not_allowed' });
  const refuse = ACCESS_REFUSALS[settings.chatAccess];
  const identity = settings.chatAccess !== 'nobody' && settings.authorize ? await settings.authorize(request) : null;
  const refusal = refuse(identity);
  if (refusal) return refusal;
  const body = parseCompareBody(await readJson(request), settings.maxTurns);
  if (!body) return jsonResponse(400, { code: 'bad_request' });
  const links = chosenLinks(settings, body);
  const leader = pickLeader(links, (link) => rankOf(settings, link), body.leader);
  if (!leader) return jsonResponse(503, { code: 'not_configured' });
  const controller = followAbort(request);
  const run: Run = {
    settings,
    identity,
    signal: controller.signal,
    secrets: links.map((link) => link.key),
    system: await buildSystem(settings, identity, body),
    messages: toModelMessages(body, settings.fenceUserText),
  };
  const events = compareEvents(run, links, leader, body.combine ?? settings.combine);
  return new Response(eventStream(events, controller), { status: 200, headers: SSE_HEADERS });
}

export function createCompareHandler(options: CompareHandlerOptions): CompareHandler {
  const settings: Settings = { ...DEFAULTS, ...options };
  return async (request) => {
    try {
      return await handle(settings, request);
    } catch (error) {
      const secrets = readyLinks(settings.models, settings.providers, settings.readKey).map((link) => link.key);
      settings.log(safeLine(`assistant compare: request failed ${String(error)}`, secrets));
      return jsonResponse(500, { code: 'internal' });
    }
  };
}
