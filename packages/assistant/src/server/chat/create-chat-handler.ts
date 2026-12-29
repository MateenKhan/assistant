import type { ToolSet } from 'ai';
import type { AnswerCard } from '../../card-data/answer-card';
import { joinCards, type KnownPage, type MakeCardsOptions } from '../../card-data/made-cards';
import type { ChatNote, ChatUsageDetails } from '../../chat-events';
import type { QuestionReading, ReadQuestionOptions } from '../../question/read-question';
import { noticeInLanguage, readQuestionWith } from '../../question/run-steps';
import { OPEN_GATE, type CallContext, type CallGate, type CallUsage, type LimitDecision } from '../call-gate';
import { withOffTopicRule } from '../fence';
import { readyLinks, type ChainLink, type ChatProvider, type ReadyLink } from '../providers/chain';
import { PROVIDER_ROWS } from '../providers/registry';
import { admitChatRequest, type Authorize, type ChatAccess, type ChatIdentity } from './access';
import { contextBlock, toModelMessages, type ChatBody } from './body';
import { selectedRows, selectionPrompt } from '../../actions/selection';
import { actionEvent, resolveChatActions, type ChatActions, type ResolvedChatActions } from './chat-actions';
import { CHAT_FILE_DEFAULTS, readFiles, withFiles, type ChatFile, type ChatFileLimits } from './chat-files';
import { SSE_HEADERS, type ChatEvent } from './events';
import { ANSWER_RULES, createGrounding, lastUserText, type FindInput, type Grounding, type GroundingFinding } from './grounding/create-grounding';
import { noticeEvents } from './grounding/notices';
import type { GroundingOptions } from './grounding/grounding-settings';
import { resolveCardMaker, type ChatCardMaker } from './make-cards';
import { assumedLine, markedSystem } from './memory/answer-plan';
import { createMemory, type ChatMemory, type MemoryOptions } from './memory/create-memory';
import {
  askedBackEvent,
  askedBefore,
  keepAnswer,
  memoryRules,
  prepareTurn,
  readingKey,
  recallReading,
  savedEvents,
  turnDetails,
  turnEvent,
  type PreparedTurn,
} from './memory/memory-turn';
import type { SavedAnswer } from './memory/repeat-answers';
import { SUMMARY_TIMEOUT_MS, cutSummary, summaryLanguage, summaryPrompt } from './memory/summary-call';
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
  providers?: readonly ChatProvider[];
  /* keep: Only enable for a private provider account. Shared platform limits stay server-side by default. */
  exposeProviderLimits?: boolean;
  offTopicRule?: boolean;
  fenceUserText?: boolean;
  maxRetriesPerProvider?: number;
  maxSteps?: number;
  maxTurns?: number;
  anonymousPlanId?: string;
  log?: ChatLogger;
  grounding?: GroundingOptions;
  memory?: MemoryOptions;
  files?: Partial<ChatFileLimits> | true;
  makeCards?: MakeCardsOptions | true;
};

export type ChatHandler = (request: Request) => Promise<Response>;

type Settings = Required<Omit<ChatHandlerOptions, 'authorize' | 'tools' | 'actions' | 'grounding' | 'memory' | 'files' | 'makeCards'>> &
  Pick<ChatHandlerOptions, 'authorize' | 'tools' | 'actions'>;

type Parts = { actions: ResolvedChatActions | null; grounding: Grounding | null; memory: ChatMemory | null; files: ChatFileLimits | null; maker: ChatCardMaker | null };

const DEFAULTS = {
  systemPrompt: '',
  chatAccess: 'signed-in',
  gate: OPEN_GATE,
  providers: PROVIDER_ROWS,
  exposeProviderLimits: false,
  offTopicRule: true,
  fenceUserText: true,
  maxRetriesPerProvider: 0,
  maxSteps: 5,
  maxTurns: 100,
  anonymousPlanId: 'anonymous',
  log: DEFAULT_LOGGER,
} as const satisfies Omit<Settings, 'chain' | 'authorize' | 'tools' | 'actions'>;

async function buildSystem(settings: Settings, parts: Parts, identity: ChatIdentity | null, body: ChatBody): Promise<string> {
  const { actions, grounding, memory, maker } = parts;
  const source = settings.systemPrompt;
  const base = typeof source === 'function' ? await source({ identity, context: body.context }) : source;
  const ruled = settings.offTopicRule ? withOffTopicRule(base) : base;
  const withActions = [ruled, actions?.prompt, selectionPrompt(body.selection, actions?.rows ?? []), maker?.prompt].filter((section) => section !== undefined).join('\n\n');
  if (!memory) return withActions + contextBlock(body.context);
  return `${withActions}\n\n${memoryRules(grounding?.appName ?? null, ANSWER_RULES, grounding?.scopeRule ?? null)}`.trim();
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
  const total: CallUsage = { inputTokens: usage.inputTokens + meter.spent.inputTokens, outputTokens: usage.outputTokens + meter.spent.outputTokens };
  const read = (usage.cacheReadTokens ?? 0) + (meter.spent.cacheReadTokens ?? 0);
  const written = (usage.cacheWriteTokens ?? 0) + (meter.spent.cacheWriteTokens ?? 0);
  if (read > 0) total.cacheReadTokens = read;
  if (written > 0) total.cacheWriteTokens = written;
  return total;
}

type Closing = {
  memory: ChatMemory;
  turn: PreparedTurn;
  notes: ChatNote[];
  reading: QuestionReading | null;
  question: string;
  readingKey: string | null;
};

type Timing = { startedAt: number; maxOutputTokens?: number };

type CardTable = { maker: ChatCardMaker; pages: readonly KnownPage[]; picked: readonly AnswerCard[] };

function linkName(link: ReadyLink): { provider: string; model: string } {
  return { provider: link.row.id, model: link.modelId };
}

function usageDetails(link: ReadyLink, timing: Timing, firstWordAt: number | undefined, closing: Closing | null, now: number): ChatUsageDetails {
  const details: ChatUsageDetails = { ...linkName(link), totalMs: now - timing.startedAt };
  if (firstWordAt !== undefined) details.firstWordMs = firstWordAt - timing.startedAt;
  if (timing.maxOutputTokens !== undefined) details.maxOutputTokens = timing.maxOutputTokens;
  return closing ? { ...details, ...turnDetails(closing.memory, closing.turn) } : details;
}

type Started = {
  buffered: ChatEvent[];
  rest: AsyncGenerator<ChatEvent, ChainOutcome>;
  outcome?: ChainOutcome;
  firstWordAt?: number;
};

async function startChain(rest: AsyncGenerator<ChatEvent, ChainOutcome>): Promise<Started> {
  const buffered: ChatEvent[] = [];
  for (;;) {
    const step = await rest.next();
    if (step.done) return { buffered, rest, outcome: step.value };
    buffered.push(step.value);
    if (step.value.type === 'text') return { buffered, rest, firstWordAt: Date.now() };
  }
}

async function* finishEvents(
  settings: Settings,
  actions: ResolvedChatActions | null,
  identity: ChatIdentity | null,
  started: Started,
  secrets: readonly string[],
  meter: Meter | null,
  timing: Timing,
  closing: Closing | null,
  table: CardTable | null,
): AsyncGenerator<ChatEvent, void> {
  try {
    let answer = '';
    for (const event of started.buffered) {
      if (event.type === 'text') answer += event.delta;
      yield event;
    }
    let outcome = started.outcome;
    while (!outcome) {
      const step = await started.rest.next();
      if (step.done) outcome = step.value;
      else {
        if (step.value.type === 'text') answer += step.value.delta;
        yield step.value;
      }
    }
    if (outcome.kind === 'aborted') return;
    if (outcome.kind === 'failed') {
      yield { type: 'error', code: 'provider_error' };
      yield { type: 'done' };
      return;
    }
    const made = table?.maker.make(outcome.toolCalls, table.pages) ?? [];
    if (table && made.length > 0) yield { type: 'cards', cards: joinCards(made, table.picked) };
    const proposed = actions ? actionEvent(actions, outcome.toolCalls.filter((call) => !table?.maker.isMine(call)), settings.tools) : null;
    if (proposed) yield proposed;
    const now = Date.now();
    if (closing && answer.trim() !== '') {
      yield turnEvent({ ...closing, answer, now });
      await keepAnswer(closing.memory, closing.turn, { reading: closing.readingKey }, closing.reading, proposed || made.length > 0 ? '' : answer, linkName(outcome.link), now);
    }
    const usage = totalOf(outcome.usage, meter);
    if (meter) meter.settled = true;
    const credits = await chargeCall(settings, identity, outcome.link, usage, secrets);
    yield { type: 'usage', ...usage, ...(outcome.limits && { limits: outcome.limits }), credits, ...usageDetails(outcome.link, timing, started.firstWordAt, closing, now) };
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
  startedAt: number;
  files: ChatFile[];
};

function readOptionsOf(grounding: Grounding | null, memory: ChatMemory | null, files: boolean): ReadQuestionOptions | undefined {
  const reads = grounding?.readQuestion;
  if (!reads) return undefined;
  return { ...reads, ...(memory ? { memory: memory.readMemory } : {}), ...(files ? { files: true } : {}) };
}

function findInput(reading: QuestionReading | null, body: ChatBody, memory: ChatMemory | null, notes: readonly ChatNote[]): FindInput {
  const input: FindInput = { topK: memory?.cardCount, pinned: body.pinned, askedBefore: askedBefore(notes) };
  if (!reading) return input;
  const unclear = reading.clear === false && reading.about !== 'no' ? { ask: reading.ask, meant: reading.meant ?? [] } : undefined;
  return { ...input, about: reading.about, sorry: reading.sorry, didYouMean: reading.didYouMean, unclear };
}

function withTurnEvent(events: ChatEvent[], turn: ChatEvent): ChatEvent[] {
  const done = events.findIndex((event) => event.type === 'done');
  return done < 0 ? [...events, turn] : [...events.slice(0, done), turn, ...events.slice(done)];
}

async function savedResponse(settings: Settings, asked: Asked, closing: Closing, saved: SavedAnswer, cards: readonly ChatEvent[]): Promise<Response> {
  const { identity, first, secrets, meter } = asked;
  const now = Date.now();
  const spent: CallUsage = { ...(meter?.spent ?? { inputTokens: 0, outputTokens: 0 }), cached: true };
  if (meter) meter.settled = true;
  const credits = await chargeCall(settings, identity, first, spent, secrets);
  const details: ChatUsageDetails = {
    provider: saved.provider,
    model: saved.model,
    totalMs: now - asked.startedAt,
    ...turnDetails(closing.memory, closing.turn),
    history: { sent: 'none', turns: 0, notes: 0 },
  };
  return eventsResponse([
    ...cards,
    ...savedEvents({ ...closing, answer: saved.text, now }, saved),
    { type: 'usage', ...spent, credits, ...details },
    { type: 'done' },
  ]);
}

async function summarise(settings: Settings, memory: ChatMemory, asked: Omit<Asked, 'links' | 'question' | 'meter' | 'files'>): Promise<Response> {
  const { identity, body, first, secrets } = asked;
  const refused = await gateRefusal(settings, callContext(settings, identity, first), secrets);
  if (refused) return refused;
  const notes = memory.notesOf(body.notes);
  const spent: CallUsage = { inputTokens: 0, outputTokens: 0 };
  const step = createLinkStep(first, linkAbort(asked.request).signal, spent);
  const prompt = summaryPrompt(notes, summaryLanguage(body.language), memory.settings);
  const text = notes.length > 0 ? await step(prompt, SUMMARY_TIMEOUT_MS) : null;
  const credits = await chargeCall(settings, identity, first, spent, secrets);
  return eventsResponse([
    { type: 'summary', text: cutSummary(text ?? '', memory.settings) },
    { type: 'usage', ...spent, credits, ...linkName(first), totalMs: Date.now() - asked.startedAt },
    { type: 'done' },
  ]);
}

async function answer(settings: Settings, parts: Parts, asked: Asked): Promise<Response> {
  const { grounding, memory } = parts;
  const { identity, body, links, first, secrets, question, meter, startedAt, files } = asked;
  const plain = files.length === 0 && !body.selection;
  const reads = meter ? readOptionsOf(grounding, memory, parts.files !== null) : undefined;
  const controller = linkAbort(asked.request);
  const name = linkName(first);
  const notes = memory ? memory.notesOf(body.notes) : [];
  const mark = memory
    ? (system: string) => markedSystem(system, memory.cacheRow(name.provider), memory.fixedMark(name.provider, name.model, system, startedAt))
    : undefined;
  const step = meter ? createLinkStep(first, controller.signal, meter.spent, mark) : null;
  const key = plain && memory && reads ? await readingKey(memory, reads, body, notes) : null;
  const recalled = memory ? await recallReading(memory, key, startedAt) : null;
  const reading = recalled ?? (reads && step ? await readQuestionWith(step, reads, body.messages, memory?.readNotes(notes), files) : null);
  const finding = grounding ? await grounding.find(question, reading?.query, findInput(reading, body, memory, notes)) : null;
  if (finding?.kind === 'notice') {
    const asks = finding.asked !== undefined;
    const told = !asks && reads && step ? await noticeInLanguage(step, reads, finding.events, reading) : finding.events;
    const events = asks && memory ? withTurnEvent(told, askedBackEvent({ memory, notes, reading, question, asked: finding.asked ?? '', now: startedAt })) : told;
    await settle(settings, identity, meter, secrets);
    return eventsResponse(events);
  }
  if (!meter) {
    const refused = await gateRefusal(settings, callContext(settings, identity, first), secrets);
    if (refused) return refused;
  }
  const planning = finding?.kind === 'answer' ? finding.actionNames : undefined;
  let { actions, maker } = parts;
  if (grounding?.readQuestion?.recognizeActions && actions) {
    const rows = actions.rows.filter(row => planning?.includes(row.name));
    const scoped = rows.length ? resolveChatActions({ rows, settings: actions.settings }) : null;
    actions = scoped ? { ...scoped, selection: body.selection } : null;
  }
  if (planning) maker = null;
  const system = planning
    ? [actions?.prompt, selectionPrompt(body.selection, actions?.rows ?? [])].filter(Boolean).join('\n')
    : await buildSystem(settings, { ...parts, actions }, identity, body);
  const found = finding?.kind === 'answer' ? finding.found : [];
  const turn = memory && !planning ? await prepareTurn({ memory, body, notes, reading, found, fixed: system, question, link: name, now: startedAt, repeatable: plain }) : null;
  const closing: Closing | null = memory && turn ? { memory, turn, notes, reading, question, readingKey: recalled ? null : key } : null;
  const cards: ChatEvent[] = finding?.kind === 'answer' && finding.answerCards.length > 0 ? [{ type: 'cards', cards: finding.answerCards }] : [];
  if (closing && turn?.saved) return savedResponse(settings, asked, closing, turn.saved, cards);
  const maxOutputTokens = finding ? grounding?.maxOutputTokens : undefined;
  const chain = streamAlongChain({
    links,
    system: turn ? turn.system : [withGrounding(system, finding), assumedLine(reading?.assumed)].filter(Boolean).join('\n\n'),
    messages: withFiles(turn ? turn.messages : toModelMessages(planning ? { ...body, messages: body.messages.slice(-1) } : body, settings.fenceUserText), files),
    tools: actions || maker ? { ...settings.tools, ...actions?.tools, ...maker?.tools } : settings.tools,
    signal: controller.signal,
    exposeProviderLimits: settings.exposeProviderLimits,
    maxRetriesPerProvider: settings.maxRetriesPerProvider,
    maxSteps: settings.maxSteps,
    maxOutputTokens,
    log: settings.log,
  });
  const started = await startChain(chain);
  if (finding?.kind === 'answer') started.buffered.unshift({ type: 'sources', sources: turn ? turn.sources : finding.sources }, ...cards);
  if (started.outcome?.kind === 'failed' || started.outcome?.kind === 'aborted') await settle(settings, identity, meter, secrets);
  if (started.outcome?.kind === 'failed') {
    const { resetsAt } = started.outcome;
    return resetsAt ? jsonResponse(429, { code: 'rate_limited', resetsAt }) : jsonResponse(502, { code: 'provider_error' });
  }
  if (started.outcome?.kind === 'aborted') return jsonResponse(499, { code: 'client_closed' });
  const timing: Timing = maxOutputTokens === undefined ? { startedAt } : { startedAt, maxOutputTokens };
  const known = finding?.kind === 'answer' ? { pages: finding.pages, picked: finding.answerCards } : { pages: [], picked: [] };
  const table: CardTable | null = maker ? { maker, ...known } : null;
  return new Response(eventStream(finishEvents(settings, actions, identity, started, secrets, meter, timing, closing, table), controller), {
    status: 200,
    headers: SSE_HEADERS,
  });
}

async function handle(settings: Settings, parts: Parts, request: Request): Promise<Response> {
  const startedAt = Date.now();
  const admission = await admitChatRequest(settings, request);
  if (admission.kind === 'refused') return admission.response;
  const { identity, body } = admission;
  if (parts.actions) {
    const rows = selectedRows(parts.actions.rows, body.selection);
    if (body.selection || rows.length !== parts.actions.rows.length) {
      const scoped = rows.length ? resolveChatActions({ rows, settings: parts.actions.settings }) : null;
      parts = { ...parts, actions: scoped ? { ...scoped, selection: body.selection } : null };
    }
  }
  const links = readyLinks(settings.chain, settings.providers);
  const first = links[0];
  if (!first) return jsonResponse(503, { code: 'not_configured' });
  const secrets = links.map((link) => link.key);
  if (body.summary) {
    if (!parts.memory) return jsonResponse(400, { code: 'bad_request' });
    return summarise(settings, parts.memory, { request, identity, body, first, secrets, startedAt });
  }
  const read = body.files ? (parts.files ? readFiles(body.files, parts.files) : null) : { kind: 'ok' as const, files: [] };
  if (!read || read.kind === 'problem') {
    return eventsResponse(noticeEvents('bad_file', { appName: parts.grounding?.appName ?? '', maxChars: 0 }));
  }
  const files = read.files;
  const question = lastUserText(body.messages);
  const shaped = groundingRefusal(parts.grounding, identity, question);
  if (shaped) return shaped;
  if (!parts.grounding?.readQuestion) {
    return answer(settings, parts, { request, identity, body, links, first, secrets, question, meter: null, startedAt, files });
  }
  const refused = await gateRefusal(settings, callContext(settings, identity, first), secrets);
  if (refused) return refused;
  const meter: Meter = { link: first, spent: { inputTokens: 0, outputTokens: 0 }, settled: false };
  try {
    return await answer(settings, parts, { request, identity, body, links, first, secrets, question, meter, startedAt, files });
  } catch (error) {
    await settle(settings, identity, meter, secrets);
    throw error;
  }
}

export function createChatHandler(options: ChatHandlerOptions): ChatHandler {
  const settings: Settings = { ...DEFAULTS, ...options };
  const actions = resolveChatActions(options.actions);
  const parts: Parts = {
    actions,
    maker: resolveCardMaker(options.makeCards, { ...options.tools, ...actions?.tools }),
    grounding: options.grounding ? createGrounding(options.grounding, (line) => settings.log(line)) : null,
    memory: options.memory ? createMemory(options.memory) : null,
    files: options.files ? { ...CHAT_FILE_DEFAULTS, ...(options.files === true ? {} : options.files) } : null,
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
