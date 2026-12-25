import type { ChatSource } from '../../chat-events';
import type { PanelMessage, PanelNotice } from '../../chat/panel/conversation-store';
import {
  emptyAnswer,
  type SavedAbout,
  type SavedAnswer,
  type SavedHistory,
  type SavedMessage,
  type SavedNote,
  type SavedPage,
  type SavedReplaced,
  type SavedSource,
} from './chat-format';
import { isPreview } from './preview-rule';

type Fields = Readonly<Record<string, unknown>>;

export type TurnFacts = {
  readonly questionId: string;
  readonly askedAt: number;
  readonly firstWordAt: number | null;
  readonly answer: SavedAnswer;
  readonly name: string | null;
  readonly title: string | null;
  readonly notes: readonly SavedNote[] | null;
};

function text(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

function count(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
}

function amount(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

function seconds(value: unknown): number | null {
  const ms = amount(value);
  return ms === null ? null : ms / 1000;
}

function pageFrom(value: unknown): SavedPage | null {
  const page = value as Partial<SavedPage> | null;
  if (typeof page?.address !== 'string' || typeof page.title !== 'string') return null;
  return { address: page.address, title: page.title, summary: typeof page.summary === 'string' ? page.summary : '' };
}

export function noteFrom(value: unknown): SavedNote | null {
  const note = value as Partial<SavedNote> | null;
  if (typeof note?.topic !== 'string' || typeof note.question !== 'string' || typeof note.answer !== 'string') return null;
  const pages = Array.isArray(note.pages) ? note.pages.map(pageFrom).filter((page): page is SavedPage => page !== null) : [];
  const joined = count(note.joined);
  const saved: SavedNote = { topic: note.topic, question: note.question, answer: note.answer, pages, at: count(note.at) ?? 0 };
  return joined !== null && joined >= 1 ? { ...saved, joined } : saved;
}

const ABOUT: ReadonlySet<unknown> = new Set<SavedAbout>(['yes', 'no', 'unsure']);
const HISTORY_SENT: ReadonlySet<unknown> = new Set<SavedHistory['sent']>(['none', 'whole', 'notes']);

function historyFrom(value: unknown): SavedHistory | null {
  const history = value as Partial<SavedHistory> | null;
  if (!HISTORY_SENT.has(history?.sent)) return null;
  return { sent: history!.sent!, turns: count(history!.turns) ?? 0, notes: count(history!.notes) ?? 0 };
}

function limitsWith(limits: Record<string, number>, name: string, value: unknown): Record<string, number> {
  const given = amount(value);
  return given === null ? limits : { ...limits, [name]: given };
}

type Reader = (facts: TurnFacts, event: Fields, at: number) => TurnFacts;

function withAnswer(facts: TurnFacts, patch: Partial<SavedAnswer>): TurnFacts {
  return { ...facts, answer: { ...facts.answer, ...patch } };
}

const READERS: Readonly<Record<string, Reader>> = {
  text: (facts, _event, at) => (facts.firstWordAt === null ? { ...facts, firstWordAt: at } : facts),
  notice: (facts, _event, at) => (facts.firstWordAt === null ? { ...facts, firstWordAt: at } : facts),
  model: (facts, event) => withAnswer(facts, { provider: text(event.provider), model: text(event.model) }),
  failover: (facts, event) =>
    withAnswer(facts, {
      failovers: [...facts.answer.failovers, { from: String(event.from), to: String(event.to), reason: String(event.reason) }],
    }),
  error: (facts, event) => (event.code === 'aborted' ? facts : withAnswer(facts, { error: text(event.code) })),
  usage: (facts, event) => {
    const was = facts.answer;
    return withAnswer(facts, {
      provider: text(event.provider) ?? was.provider,
      model: text(event.model) ?? was.model,
      rulesVersion: text(event.rulesVersion) ?? was.rulesVersion,
      history: historyFrom(event.history) ?? was.history,
      credits: amount(event.credits) ?? was.credits,
      fromSavedAnswer: typeof event.cached === 'boolean' ? event.cached : was.fromSavedAnswer,
      settings: {
        effort: text(event.effort) ?? was.settings.effort,
        thinking: text(event.thinking) ?? was.settings.thinking,
        limits: limitsWith(was.settings.limits, 'maxOutputTokens', event.maxOutputTokens),
      },
      tokens: {
        in: count(event.inputTokens) ?? was.tokens.in,
        cacheRead: count(event.cacheReadTokens) ?? was.tokens.cacheRead,
        cacheWrite: count(event.cacheWriteTokens) ?? was.tokens.cacheWrite,
        out: count(event.outputTokens) ?? was.tokens.out,
        context: count(event.contextTokens) ?? was.tokens.context,
        contextLimit: count(event.contextLimit) ?? was.tokens.contextLimit,
      },
      seconds: {
        ...was.seconds,
        firstWordAtServer: seconds(event.firstWordMs) ?? was.seconds.firstWordAtServer,
        totalAtServer: seconds(event.totalMs) ?? was.seconds.totalAtServer,
      },
    });
  },
  turn: (facts, event) => {
    const notes = Array.isArray(event.notes) ? event.notes.map(noteFrom).filter((note): note is SavedNote => note !== null) : null;
    const next = withAnswer(facts, {
      topic: text(event.topic),
      question: text(event.question),
      language: text(event.language),
      about: ABOUT.has(event.about) ? (event.about as SavedAbout) : null,
      note: noteFrom(event.note),
    });
    return { ...next, name: text(event.name), title: text(event.title), notes };
  },
};

export function startTurn(questionId: string, at: number): TurnFacts {
  return { questionId, askedAt: at, firstWordAt: null, answer: emptyAnswer(), name: null, title: null, notes: null };
}

export function applyEvent(facts: TurnFacts, event: unknown, at: number): TurnFacts {
  const fields = event as Fields;
  const reader = typeof fields?.type === 'string' ? READERS[fields.type] : undefined;
  return reader ? reader(facts, fields, at) : facts;
}

function sourceFrom(source: ChatSource): SavedSource {
  const extra = source as ChatSource & { score?: unknown; sent?: unknown };
  return {
    id: source.id,
    kind: source.kind,
    address: source.link ?? null,
    title: source.title,
    score: typeof extra.score === 'number' && Number.isFinite(extra.score) ? extra.score : null,
    sent: extra.sent === 'whole' || extra.sent === 'summary' ? extra.sent : null,
  };
}

function sourceBack(source: SavedSource): ChatSource {
  const base: ChatSource = { id: source.id ?? source.address ?? source.title, title: source.title, kind: source.kind ?? 'page' };
  const extra: Pick<ChatSource, 'link' | 'score' | 'sent'> = {};
  if (source.address !== null) extra.link = source.address;
  if (source.score !== null) extra.score = source.score;
  if (source.sent !== null) extra.sent = source.sent;
  return { ...base, ...extra };
}

function answerFromPanel(message: PanelMessage, before: SavedAnswer | null): SavedAnswer {
  const { cards: _earlier, ...answer } = before ?? emptyAnswer();
  return {
    ...answer,
    sources: message.sources?.map(sourceFrom) ?? [],
    ...(message.cards?.length ? { cards: [...message.cards] } : {}),
    notice: message.notice ? { reason: message.notice.reason, suggestions: [...(message.notice.suggestions ?? [])] } : null,
    refusals: [...(message.refusals ?? [])],
    proposal: message.proposal ?? null,
    withoutModel: message.proposal?.understoodWithoutAI === true,
    helpful: message.helpful ?? null,
    helpfulNote: message.helpfulNote ?? null,
  };
}

export function savedFromPanel(message: PanelMessage, at: number, before?: SavedMessage): SavedMessage {
  const files = message.files?.map((file) =>
    isPreview(file.preview) ? { name: file.name, size: file.size, preview: file.preview } : { name: file.name, size: file.size },
  );
  return {
    id: message.id,
    who: message.role === 'user' ? 'person' : 'assistant',
    text: message.content,
    at: message.at ?? before?.at ?? at,
    attachments: files ?? message.attachments?.map((name) => ({ name, size: null })) ?? [],
    mentions: [...(message.mentions ?? [])],
    pages: message.role === 'user' ? [...(message.pages ?? [])] : [],
    editedFrom: message.editedFrom ?? null,
    stopped: message.stopped === true,
    replaced: null,
    answer: message.role === 'assistant' ? answerFromPanel(message, before?.answer ?? null) : null,
  };
}

export function isShown(message: SavedMessage): boolean {
  if (message.replaced !== null) return false;
  if (message.who === 'person') return true;
  return message.text !== '' || message.answer?.notice != null || message.answer?.proposal != null || Boolean(message.answer?.cards?.length);
}

export function panelFromSaved(message: SavedMessage): PanelMessage {
  const answer = message.answer;
  const sized = message.attachments.filter((file): file is { name: string; size: number; preview?: string } => file.size !== null);
  const notice: PanelNotice | undefined = answer?.notice
    ? {
        reason: answer.notice.reason as PanelNotice['reason'],
        text: message.text,
        ...(answer.notice.suggestions.length > 0 ? { suggestions: answer.notice.suggestions } : {}),
      }
    : undefined;
  return {
    id: message.id,
    role: message.who === 'person' ? 'user' : 'assistant',
    content: message.text,
    at: message.at,
    ...(message.attachments.length > 0 ? { attachments: message.attachments.map((file) => file.name) } : {}),
    ...(sized.length > 0 && sized.length === message.attachments.length ? { files: sized } : {}),
    ...(message.mentions.length > 0 ? { mentions: message.mentions } : {}),
    ...(message.editedFrom !== null ? { editedFrom: message.editedFrom } : {}),
    ...(message.stopped ? { stopped: true } : {}),
    ...(answer?.proposal != null ? { proposal: answer.proposal as NonNullable<PanelMessage['proposal']> } : {}),
    ...(answer && answer.refusals.length > 0 ? { refusals: answer.refusals } : {}),
    ...(answer && answer.sources.length > 0 ? { sources: answer.sources.map(sourceBack) } : {}),
    ...(answer?.cards?.length ? { cards: answer.cards } : {}),
    ...(notice ? { notice } : {}),
    ...(answer?.helpful != null ? { helpful: answer.helpful } : {}),
    ...(answer?.helpfulNote != null ? { helpfulNote: answer.helpfulNote } : {}),
    ...(message.pages.length > 0 ? { pages: message.pages } : {}),
    ...(answer?.note && answer.note.pages.length > 0 ? { notePages: answer.note.pages } : {}),
  };
}

export type Merged = { list: SavedMessage[]; changed: string[] };

export function mergeMessages(
  saved: readonly SavedMessage[],
  panel: readonly PanelMessage[],
  seen: ReadonlyMap<string, PanelMessage>,
  reason: SavedReplaced,
  at: number,
): Merged {
  const inPanel = new Map(panel.map((message) => [message.id, message]));
  const known = new Set<string>();
  const changed: string[] = [];
  const list: SavedMessage[] = [];
  for (const record of saved) {
    known.add(record.id);
    const now = inPanel.get(record.id);
    if (now === undefined) {
      const dropped = isShown(record);
      list.push(dropped ? { ...record, replaced: reason } : record);
      if (dropped) changed.push(record.id);
    } else if (seen.get(record.id) === now && record.replaced === null) {
      list.push(record);
    } else {
      list.push(savedFromPanel(now, at, record));
      changed.push(record.id);
    }
  }
  for (const message of panel) {
    if (known.has(message.id)) continue;
    list.push(savedFromPanel(message, at));
    changed.push(message.id);
  }
  return { list, changed };
}

function lastAnswerOf(list: readonly SavedMessage[], questionId: string, since: number): number {
  const question = list.findIndex((message) => message.id === questionId);
  if (question < 0) return -1;
  let last = -1;
  for (let at = question + 1; at < list.length; at += 1) {
    const message = list[at]!;
    if (message.who === 'person' && message.replaced === null) break;
    if (message.who === 'assistant' && message.replaced === null && message.at >= since) last = at;
  }
  return last;
}

export function closeTurn(list: readonly SavedMessage[], facts: TurnFacts, stopped: boolean, withoutModel: boolean, at: number): Merged {
  const took = (to: number): number => Math.max(0, to - facts.askedAt) / 1000;
  const measured: SavedAnswer = {
    ...facts.answer,
    withoutModel,
    seconds: {
      ...facts.answer.seconds,
      firstWord: facts.firstWordAt === null ? null : took(facts.firstWordAt),
      total: took(at),
    },
  };
  const index = lastAnswerOf(list, facts.questionId, facts.askedAt);
  if (index < 0) {
    const id = `${facts.questionId}-a${at.toString(36)}`;
    const empty: SavedMessage = {
      id,
      who: 'assistant',
      text: '',
      at,
      attachments: [],
      mentions: [],
      pages: [],
      editedFrom: null,
      stopped,
      replaced: null,
      answer: measured,
    };
    return { list: [...list, empty], changed: [id] };
  }
  const target = list[index]!;
  const shown = target.answer ?? emptyAnswer();
  const answer: SavedAnswer = {
    ...measured,
    sources: shown.sources,
    ...(shown.cards ? { cards: shown.cards } : {}),
    notice: shown.notice,
    refusals: shown.refusals,
    proposal: shown.proposal,
    helpful: shown.helpful,
    helpfulNote: shown.helpfulNote,
    withoutModel: withoutModel || shown.withoutModel,
  };
  const next = [...list];
  next[index] = { ...target, stopped: target.stopped || stopped, answer };
  return { list: next, changed: [target.id] };
}

export function messageBytes(message: SavedMessage): number {
  return JSON.stringify(message).length;
}
