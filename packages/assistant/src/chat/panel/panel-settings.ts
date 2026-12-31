import { chatWords, CHAT_ENGLISH } from '../../chat-language/chat-language';
import type { Words } from '../../language/create-words';
import { changedOnly, labelsOf } from '../../language/labels-of';

export type PanelLabels = {
  readonly openSettings: string;
  readonly closeSettings: string;
  readonly settingsTitle: string;
  readonly readOnlyNote: string;
  readonly changeList: string;
  readonly waiting: string;
  readonly storageFull: string;
  readonly storageUnavailable: string;
  readonly picturesLeftOut: string;
};

export type PanelSettings = {
  readonly branding?: boolean;
  readonly showSettings: boolean;
  readonly labels: PanelLabels;
};

export type PanelSettingsInput = Partial<Omit<PanelSettings, 'labels'>> & {
  readonly labels?: Partial<PanelLabels>;
};

export const panelLabels = labelsOf<PanelLabels>('panel', CHAT_ENGLISH, {});

export const PANEL_LABELS: Readonly<PanelLabels> = panelLabels(chatWords());

export const PANEL_DEFAULTS: Readonly<PanelSettings> = {
  showSettings: true,
  labels: PANEL_LABELS,
};

export function resolvePanelSettings(input: PanelSettingsInput = {}, words: Words = chatWords()): PanelSettings {
  return { ...PANEL_DEFAULTS, ...input, labels: { ...panelLabels(words), ...changedOnly(input.labels ?? {}, PANEL_LABELS) } };
}
