import { chatWords, CHAT_ENGLISH } from '../../chat-language/chat-language';
import type { Words } from '../../language/create-words';
import { changedOnly, labelsOf } from '../../language/labels-of';

export type ChangeLayout = 'auto' | 'phone' | 'desktop';

export type ChangeCardsLabels = {
  readonly list: string;
  readonly approve: (label: string) => string;
  readonly dismiss: (label: string) => string;
  readonly undo: (label: string) => string;
  readonly keep: (label: string) => string;
  readonly approveAll: string;
  readonly undoAll: string;
  readonly working: string;
  readonly finishPreview: string;
  readonly nothingWaiting: string;
  readonly nothingApplied: string;
  readonly waiting: string;
  readonly previewing: string;
  readonly applied: string;
  readonly dismissed: string;
  readonly undone: string;
  readonly failed: string;
  readonly failure: (label: string, reason: string) => string;
  readonly rolledBack: (count: number) => string;
  readonly rollbackFailed: (count: number) => string;
  readonly assumptions: string;
  readonly openQuestions: string;
  readonly understoodWithoutAI: string;
};

export type ChangeCardsSettings = {
  readonly previewOnPhone: boolean;
  readonly layout: ChangeLayout;
  readonly phoneMaxWidthPx: number;
  readonly labels: ChangeCardsLabels;
};

export type ChangeCardsSettingsInput = Partial<Omit<ChangeCardsSettings, 'labels'>> & {
  readonly labels?: Partial<ChangeCardsLabels>;
};

const about = (words: Words, key: string) => (label: string) => words.say(key, { label });
const counted = (words: Words, key: string) => (count: number) => words.count(key, count);

export const changeCardsLabels = labelsOf<ChangeCardsLabels>('change', CHAT_ENGLISH, {
  approve: about,
  dismiss: about,
  undo: about,
  keep: about,
  failure: (words, key) => (label, reason) => words.say(key, { label, reason }),
  rolledBack: counted,
  rollbackFailed: counted,
});

export const CHANGE_CARDS_LABELS: Readonly<ChangeCardsLabels> = changeCardsLabels(chatWords());

export const CHANGE_CARDS_DEFAULTS: Readonly<ChangeCardsSettings> = {
  previewOnPhone: true,
  layout: 'auto',
  phoneMaxWidthPx: 480,
  labels: CHANGE_CARDS_LABELS,
};

export function resolveChangeCardsSettings(input: ChangeCardsSettingsInput = {}, words: Words = chatWords()): ChangeCardsSettings {
  return { ...CHANGE_CARDS_DEFAULTS, ...input, labels: { ...changeCardsLabels(words), ...changedOnly(input.labels ?? {}, CHANGE_CARDS_LABELS) } };
}
