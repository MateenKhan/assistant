import { chatWords, CHAT_ENGLISH } from '../../chat-language/chat-language';
import type { Words } from '../../language/create-words';
import { changedOnly, labelsOf } from '../../language/labels-of';
import type { DayPart } from './day-part';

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
  readonly greeting: (part: DayPart, personName: string) => string;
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
  readonly emptyChatInMiddle: boolean;
  readonly greeting: boolean;
  readonly assistantName: string;
  readonly personName: string;
  readonly examples: readonly string[];
  readonly exampleIcon?: (question: string, index: number) => import('react').ReactNode;
  readonly maxExamples: number;
  readonly phoneBelowPx: number;
  readonly tabsFromPx: number;
  readonly undoMs: number;
  readonly shortcuts: boolean;
  readonly locale: string | undefined;
  readonly labels: WindowLabels;
};

export const windowLabels = labelsOf<WindowLabels>('window', CHAT_ENGLISH, {
  exportAs: (words, key) => (format) => words.say(key, { format }),
  closeTab: (words, key) => (name) => words.say(key, { name }),
  chatMore: (words, key) => (name) => words.say(key, { name }),
  deleted: (words, key) => (name) => words.say(key, { name }),
  cleared: (words, key) => (name) => words.say(key, { name }),
  context: (words, key) => (percent) => words.say(key, { percent }),
  greeting: (words, key) => (part, name) => (name ? words.say(`${key}.${part}.named`, { name }) : words.say(`${key}.${part}`)),
  askExample: (words, key) => (question) => words.say(key, { question }),
});

export const WINDOW_LABELS: WindowLabels = windowLabels(chatWords());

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
  emptyChatInMiddle: true,
  greeting: true,
  assistantName: '',
  personName: '',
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

export function resolveWindowSettings(input: WindowSettingsInput = {}, words: Words = chatWords(), locale?: string): WindowSettings {
  return { ...WINDOW_DEFAULTS, ...input, locale: input.locale ?? locale, labels: { ...windowLabels(words), ...changedOnly(input.labels ?? {}, WINDOW_LABELS) } };
}

export function widthKind(widthPx: number, screenPx: number, settings: Pick<WindowSettings, 'phoneBelowPx' | 'tabsFromPx'>): WindowWidth {
  if (screenPx < settings.phoneBelowPx) return 'phone';
  return widthPx < settings.tabsFromPx ? 'narrow' : 'wide';
}

export function ringShown(value: number | undefined, mode: ContextRingMode, from: number): boolean {
  if (value === undefined || !Number.isFinite(value) || mode === 'never') return false;
  return mode === 'always' || value >= from;
}
