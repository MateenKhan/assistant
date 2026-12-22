export type HistoryRule = 'cheapest' | 'hot-turns';

export interface MemorySettings {
  historyRule: HistoryRule;
  hotMs: number;
  charsPerToken: number;
  wholeTurns: number;
  turnsTokenLimit: number;
  turnsBlock: number;
  maxNotes: number;
  notesPerTopic: number;
  notesTokenLimit: number;
  topicChars: number;
  noteQuestionChars: number;
  noteAnswerChars: number;
  noteAnswerLines: number;
  notePages: number;
  pageTitleChars: number;
  pageSummaryChars: number;
  cardsWhole: number;
  cardsAsSummary: number;
  cardChars: number;
  repeatAnswers: boolean;
  repeatAnswerEntries: number;
  repeatAnswerLifetimeMs: number;
  nameWords: number;
  titleWords: number;
  summaryWords: number;
}

export const MEMORY_DEFAULTS: Readonly<MemorySettings> = {
  historyRule: 'cheapest',
  hotMs: 300_000,
  charsPerToken: 3,
  wholeTurns: 8,
  turnsTokenLimit: 1500,
  turnsBlock: 4,
  maxNotes: 40,
  notesPerTopic: 3,
  notesTokenLimit: 600,
  topicChars: 60,
  noteQuestionChars: 160,
  noteAnswerChars: 240,
  noteAnswerLines: 2,
  notePages: 4,
  pageTitleChars: 80,
  pageSummaryChars: 160,
  cardsWhole: 2,
  cardsAsSummary: 3,
  cardChars: 900,
  repeatAnswers: true,
  repeatAnswerEntries: 500,
  repeatAnswerLifetimeMs: 86_400_000,
  nameWords: 3,
  titleWords: 8,
  summaryWords: 50,
};

export function tokensOf(text: string, settings: Pick<MemorySettings, 'charsPerToken'>): number {
  return Math.ceil(text.length / Math.max(1, settings.charsPerToken));
}

export function cutText(text: string, chars: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= chars) return flat;
  const cut = flat.slice(0, Math.max(0, chars));
  const space = cut.lastIndexOf(' ');
  return (space > chars / 2 ? cut.slice(0, space) : cut).trim();
}
