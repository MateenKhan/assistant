export type WindowMenuItem = 'rename' | 'info' | 'export' | 'clear' | 'delete' | 'settings';

export type ExportFormat = { readonly id: string; readonly label: string };

export type ContextRingMode = 'never' | 'filling' | 'always';

export type WindowWidth = 'phone' | 'narrow' | 'wide';

export type WindowLabels = {
  readonly window: string;
  readonly back: string;
  readonly close: string;
  readonly openList: string;
  readonly closeList: string;
  readonly newChat: string;
  readonly more: string;
  readonly rename: string;
  readonly renameField: string;
  readonly saveName: string;
  readonly cancelRename: string;
  readonly info: string;
  readonly closeInfo: string;
  readonly exportAs: (format: string) => string;
  readonly closeTab: (name: string) => string;
  readonly infoTokens: string;
  readonly infoCost: string;
  readonly clear: string;
  readonly delete: string;
  readonly settings: string;
  readonly wider: string;
  readonly narrower: string;
  readonly taller: string;
  readonly shorter: string;
  readonly tabs: string;
  readonly allChats: string;
  readonly chatList: string;
  readonly searchChats: string;
  readonly noChats: string;
  readonly noMatches: string;
  readonly pinned: string;
  readonly today: string;
  readonly yesterday: string;
  readonly earlier: string;
  readonly pin: string;
  readonly unpin: string;
  readonly chatMore: (name: string) => string;
  readonly unnamed: string;
  readonly deleted: (name: string) => string;
  readonly cleared: (name: string) => string;
  readonly undo: string;
  readonly dismiss: string;
  readonly context: (percent: number) => string;
  readonly emptyLine: string;
  readonly examples: string;
  readonly askExample: (question: string) => string;
  readonly infoName: string;
  readonly infoTitle: string;
  readonly infoSummary: string;
  readonly infoModel: string;
  readonly infoMessages: string;
  readonly infoStarted: string;
  readonly infoChanged: string;
  readonly infoContext: string;
  readonly infoNothing: string;
};

export type WindowSettings = {
  readonly header: boolean;
  readonly tabs: boolean;
  readonly list: boolean;
  readonly newChat: boolean;
  readonly menu: readonly WindowMenuItem[];
  readonly exportFormats: readonly ExportFormat[];
  readonly tabsAtStart: number;
  readonly listBesideFromPx: number;
  readonly listStartsOpen: boolean;
  readonly close: boolean;
  readonly wider: boolean;
  readonly taller: boolean;
  readonly fullScreenOnPhone: boolean;
  readonly backClosesOnPhone: boolean;
  readonly contextRing: ContextRingMode;
  readonly contextRingFrom: number;
  readonly emptyChat: boolean;
  readonly examples: readonly string[];
  readonly maxExamples: number;
  readonly phoneBelowPx: number;
  readonly tabsFromPx: number;
  readonly undoMs: number;
  readonly shortcuts: boolean;
  readonly locale: string | undefined;
  readonly labels: WindowLabels;
};

export const WINDOW_LABELS: WindowLabels = {
  window: 'Chat',
  back: 'Back to all chats',
  close: 'Close chat',
  openList: 'All chats',
  closeList: 'Close the list of chats',
  newChat: 'New chat',
  more: 'More',
  rename: 'Rename',
  renameField: 'Name of this chat',
  saveName: 'Save name',
  cancelRename: 'Keep the old name',
  info: 'Info',
  closeInfo: 'Close info',
  exportAs: (format) => `Export as ${format}`,
  closeTab: (name) => `Close the tab ${name}`,
  infoTokens: 'Tokens in and out',
  infoCost: 'Cost',
  clear: 'Clear messages',
  delete: 'Delete chat',
  settings: 'Settings',
  wider: 'Make wider',
  narrower: 'Make narrower',
  taller: 'Use the full height',
  shorter: 'Use less height',
  tabs: 'Open chats',
  allChats: 'All chats',
  chatList: 'Chats',
  searchChats: 'Search chats',
  noChats: 'No chats yet',
  noMatches: 'No chat matches',
  pinned: 'Pinned',
  today: 'Today',
  yesterday: 'Yesterday',
  earlier: 'Earlier',
  pin: 'Pin',
  unpin: 'Unpin',
  chatMore: (name) => `More for ${name}`,
  unnamed: 'New chat',
  deleted: (name) => `Deleted ${name}`,
  cleared: (name) => `Cleared ${name}`,
  undo: 'Undo',
  dismiss: 'Dismiss',
  context: (percent) => `Conversation is ${percent} percent full`,
  emptyLine: 'What would you like to know?',
  examples: 'Example questions',
  askExample: (question) => `Ask: ${question}`,
  infoName: 'Name',
  infoTitle: 'Title',
  infoSummary: 'Summary',
  infoModel: 'Model',
  infoMessages: 'Messages',
  infoStarted: 'Started',
  infoChanged: 'Last message',
  infoContext: 'Conversation used',
  infoNothing: 'Nothing yet',
};

export const WINDOW_DEFAULTS: WindowSettings = {
  header: true,
  tabs: true,
  list: true,
  newChat: true,
  menu: ['rename', 'info', 'export', 'clear', 'delete', 'settings'],
  exportFormats: [
    { id: 'md', label: 'Markdown' },
    { id: 'json', label: 'JSON' },
  ],
  tabsAtStart: 4,
  listBesideFromPx: 960,
  listStartsOpen: false,
  close: true,
  wider: true,
  taller: true,
  fullScreenOnPhone: true,
  backClosesOnPhone: true,
  contextRing: 'filling',
  contextRingFrom: 0.6,
  emptyChat: true,
  examples: [],
  maxExamples: 4,
  phoneBelowPx: 480,
  tabsFromPx: 640,
  undoMs: 7000,
  shortcuts: true,
  locale: undefined,
  labels: WINDOW_LABELS,
};

export type WindowSettingsInput = Partial<Omit<WindowSettings, 'labels'>> & {
  readonly labels?: Partial<WindowLabels>;
};

export function resolveWindowSettings(input: WindowSettingsInput | undefined): WindowSettings {
  if (!input) return WINDOW_DEFAULTS;
  return { ...WINDOW_DEFAULTS, ...input, labels: { ...WINDOW_LABELS, ...input.labels } };
}

export function widthKind(widthPx: number, screenPx: number, settings: Pick<WindowSettings, 'phoneBelowPx' | 'tabsFromPx'>): WindowWidth {
  if (screenPx < settings.phoneBelowPx) return 'phone';
  return widthPx < settings.tabsFromPx ? 'narrow' : 'wide';
}

export function ringShown(value: number | undefined, mode: ContextRingMode, from: number): boolean {
  if (value === undefined || !Number.isFinite(value) || mode === 'never') return false;
  return mode === 'always' || value >= from;
}
