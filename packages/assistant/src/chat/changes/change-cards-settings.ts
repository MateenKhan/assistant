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

const plural = (count: number, one: string, many: string): string => (count === 1 ? one : many);

export const CHANGE_CARDS_LABELS: Readonly<ChangeCardsLabels> = {
  list: 'Proposed changes',
  approve: (label) => `Approve: ${label}`,
  dismiss: (label) => `Dismiss: ${label}`,
  undo: (label) => `Undo: ${label}`,
  keep: (label) => `Keep: ${label}`,
  approveAll: 'Approve all',
  undoAll: 'Undo all',
  working: 'Working on it',
  finishPreview: 'Keep or undo the change on screen first',
  nothingWaiting: 'Nothing is waiting',
  nothingApplied: 'Nothing is applied',
  waiting: 'Waiting',
  previewing: 'Preview',
  applied: 'Applied',
  dismissed: 'Dismissed',
  undone: 'Undone',
  failed: 'Failed',
  failure: (label, reason) => `"${label}" failed: ${reason}`,
  rolledBack: (count) => `${plural(count, 'The earlier change was', `The ${count} earlier changes were`)} rolled back.`,
  rollbackFailed: (count) => `${count} ${plural(count, 'change', 'changes')} could not be rolled back.`,
  assumptions: 'Assumed',
  openQuestions: 'Open questions',
  understoodWithoutAI: 'Understood without AI, no credits used',
};

export const CHANGE_CARDS_DEFAULTS: Readonly<ChangeCardsSettings> = {
  previewOnPhone: true,
  layout: 'auto',
  phoneMaxWidthPx: 480,
  labels: CHANGE_CARDS_LABELS,
};

export function resolveChangeCardsSettings(input: ChangeCardsSettingsInput = {}): ChangeCardsSettings {
  return { ...CHANGE_CARDS_DEFAULTS, ...input, labels: { ...CHANGE_CARDS_LABELS, ...input.labels } };
}
