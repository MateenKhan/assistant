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
  readonly showSettings: boolean;
  readonly labels: PanelLabels;
};

export type PanelSettingsInput = Partial<Omit<PanelSettings, 'labels'>> & {
  readonly labels?: Partial<PanelLabels>;
};

export const PANEL_LABELS: Readonly<PanelLabels> = {
  openSettings: 'AI settings',
  closeSettings: 'Close AI settings',
  settingsTitle: 'AI settings',
  readOnlyNote: 'These changes can be read here but not applied.',
  changeList: 'Proposed changes',
  waiting: 'Working on your answer',
  storageFull: 'This device is full. New messages are not kept until you delete or export older chats.',
  storageUnavailable: 'This browser does not allow keeping chats. They are gone when you close the page.',
  picturesLeftOut: 'This device is nearly full. The words are kept, the pictures are not.',
};

export const PANEL_DEFAULTS: Readonly<PanelSettings> = {
  showSettings: true,
  labels: PANEL_LABELS,
};

export function resolvePanelSettings(input: PanelSettingsInput = {}): PanelSettings {
  return { ...PANEL_DEFAULTS, ...input, labels: { ...PANEL_LABELS, ...input.labels } };
}
