import type { SavedChat, SavedMessage, SavedSummary } from './chat-format';
import { countWords, firstWords } from './chat-words';

export type ModelPrice = { in: number; out: number; cacheRead?: number; cacheWrite?: number };

export type PriceTable = { currency: string; perTokens: number; models: Readonly<Record<string, ModelPrice>> };

export type InfoOptions = { prices?: PriceTable; contextLimit?: number };

export type ModelUse = { provider: string | null; model: string; answers: number };

export type ChatInfo = {
  id: string;
  name: string;
  nameByHand: boolean;
  title: string;
  summary: SavedSummary | null;
  topics: string[];
  language: string | null;
  startedAt: number;
  lastUsedAt: number;
  questions: number;
  answers: number;
  models: ModelUse[];
  tokens: { in: number; cacheRead: number; cacheWrite: number; out: number };
  cost: { amount: number; currency: string; complete: boolean } | null;
  context: { used: number; limit: number; share: number } | null;
};

function priceOf(prices: PriceTable, provider: string | null, model: string): ModelPrice | undefined {
  return (provider === null ? undefined : prices.models[`${provider}/${model}`]) ?? prices.models[model];
}

function answerCost(message: SavedMessage, prices: PriceTable): number | null {
  const answer = message.answer;
  if (!answer || answer.model === null || answer.tokens.in === null) return null;
  const price = priceOf(prices, answer.provider, answer.model);
  if (!price) return null;
  const read = answer.tokens.cacheRead ?? 0;
  const written = answer.tokens.cacheWrite ?? 0;
  const fresh = Math.max(0, answer.tokens.in - read - written);
  const total =
    fresh * price.in + read * (price.cacheRead ?? price.in) + written * (price.cacheWrite ?? price.in) + (answer.tokens.out ?? 0) * price.out;
  return total / prices.perTokens;
}

function contextOf(chat: SavedChat, fallbackLimit: number | undefined): ChatInfo['context'] {
  for (let at = chat.messages.length - 1; at >= 0; at -= 1) {
    const tokens = chat.messages[at]!.answer?.tokens;
    const used = tokens?.context ?? tokens?.in ?? null;
    if (tokens === undefined || used === null) continue;
    const limit = tokens.contextLimit ?? fallbackLimit;
    if (limit === undefined || limit <= 0) return null;
    return { used, limit, share: Math.min(1, used / limit) };
  }
  return null;
}

export function lastAnswerAt(chat: Pick<SavedChat, 'messages'>): number | null {
  for (let at = chat.messages.length - 1; at >= 0; at -= 1) {
    const message = chat.messages[at]!;
    if (message.who === 'assistant' && message.replaced === null) return message.at;
  }
  return null;
}

export function summaryIsOld(chat: Pick<SavedChat, 'messages' | 'summary'>): boolean {
  const answered = lastAnswerAt(chat);
  if (answered === null) return false;
  return chat.summary === null || chat.summary.at < answered;
}

function fitWords(parts: readonly string[], maxWords: number): string {
  if (parts.length === 0) return '';
  const head = firstWords(parts[0]!, maxWords);
  let left = maxWords - Math.min(maxWords, countWords(head));
  const tail: string[] = [];
  for (let at = parts.length - 1; at >= 1 && left > 0; at -= 1) {
    const words = countWords(parts[at]!);
    if (words > left && tail.length > 0) break;
    tail.unshift(firstWords(parts[at]!, left));
    left -= Math.min(left, words);
  }
  return [head, ...tail].join(' ');
}

function sentence(text: string): string {
  const trimmed = text.trim().replace(/\s+/g, ' ');
  return trimmed === '' || /[.!?。！？…]$/u.test(trimmed) ? trimmed : `${trimmed}.`;
}

export function plainSummary(chat: Pick<SavedChat, 'notes' | 'messages'>, maxWords: number): string {
  const fromNotes = chat.notes.map((note) => sentence(note.answer || note.question)).filter((part) => part !== '');
  if (fromNotes.length > 0) return fitWords(fromNotes, maxWords);
  const questions = chat.messages
    .filter((message) => message.who === 'person' && message.replaced === null)
    .map((message) => sentence(firstWords(message.text, 16)))
    .filter((part) => part !== '');
  return fitWords(questions, maxWords);
}

export function chatInfo(chat: SavedChat, options: InfoOptions = {}): ChatInfo {
  const models = new Map<string, ModelUse>();
  const tokens = { in: 0, cacheRead: 0, cacheWrite: 0, out: 0 };
  let questions = 0;
  let answers = 0;
  let amount = 0;
  let priced = 0;
  let unpriced = 0;
  for (const message of chat.messages) {
    if (message.who === 'person') {
      if (message.replaced === null) questions += 1;
      continue;
    }
    if (message.replaced === null) answers += 1;
    const answer = message.answer;
    if (!answer) continue;
    tokens.in += answer.tokens.in ?? 0;
    tokens.cacheRead += answer.tokens.cacheRead ?? 0;
    tokens.cacheWrite += answer.tokens.cacheWrite ?? 0;
    tokens.out += answer.tokens.out ?? 0;
    if (answer.model !== null && (answer.tokens.in !== null || message.text !== '')) {
      const key = `${answer.provider ?? ''}/${answer.model}`;
      const use = models.get(key) ?? { provider: answer.provider, model: answer.model, answers: 0 };
      models.set(key, { ...use, answers: use.answers + 1 });
    }
    if (!options.prices || answer.tokens.in === null) continue;
    const cost = answerCost(message, options.prices);
    if (cost === null) unpriced += 1;
    else {
      amount += cost;
      priced += 1;
    }
  }
  return {
    id: chat.id,
    name: chat.name,
    nameByHand: chat.nameByHand,
    title: chat.title,
    summary: chat.summary,
    topics: chat.topics,
    language: chat.language,
    startedAt: chat.createdAt,
    lastUsedAt: chat.lastUsedAt,
    questions,
    answers,
    models: [...models.values()],
    tokens,
    cost: options.prices && priced > 0 ? { amount, currency: options.prices.currency, complete: unpriced === 0 } : null,
    context: contextOf(chat, options.contextLimit),
  };
}
