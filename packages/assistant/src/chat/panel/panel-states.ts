import type { ChatErrorCode } from '../../chat-events';
import type { Words } from '../../language/create-words';
import type { IconName } from '../../ui/icon-paths';

export type PanelStateName =
  | 'signedOut'
  | 'limit'
  | 'notConfigured'
  | 'noKey'
  | 'cardsOnly'
  | 'keyRefused'
  | 'cannotRead'
  | 'providersDown'
  | 'offline';

export type PanelNextStep = 'signIn' | 'openSettings' | 'retry' | 'dismiss';

export type PanelState = { readonly icon: IconName; readonly steps: readonly PanelNextStep[] };

export const PANEL_STATES: Readonly<Record<PanelStateName, PanelState>> = {
  signedOut: { icon: 'account', steps: ['signIn', 'retry'] },
  limit: { icon: 'coins', steps: ['dismiss'] },
  notConfigured: { icon: 'settings', steps: ['dismiss'] },
  noKey: { icon: 'settings', steps: ['openSettings', 'retry', 'dismiss'] },
  cardsOnly: { icon: 'settings', steps: ['openSettings', 'dismiss'] },
  keyRefused: { icon: 'settings', steps: ['openSettings', 'retry', 'dismiss'] },
  cannotRead: { icon: 'info', steps: ['openSettings', 'retry', 'dismiss'] },
  providersDown: { icon: 'info', steps: ['retry', 'dismiss'] },
  offline: { icon: 'info', steps: ['retry', 'dismiss'] },
};

function localResetTime(resetsAt: string | undefined, locale: string | undefined): string | null {
  if (!resetsAt) return null;
  const when = new Date(resetsAt);
  if (Number.isNaN(when.getTime())) return null;
  return when.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
}

export type NoticeTexts = { readonly title: string; readonly body: string };

export function noticeTexts(state: PanelStateName, words: Words, resetsAt?: string, locale?: string): NoticeTexts {
  const time = state === 'limit' ? localResetTime(resetsAt, locale) : null;
  const body = `notice.${state}.body`;
  return { title: words.say(`notice.${state}.title`), body: time ? words.say(`${body}-time`, { time }) : words.say(body) };
}

const CODE_STATES: Readonly<Partial<Record<ChatErrorCode, PanelStateName>>> = {
  not_signed_in: 'signedOut',
  auth: 'signedOut',
  daily_limit: 'limit',
  monthly_cap: 'limit',
  no_credits: 'limit',
  quota: 'limit',
  not_configured: 'notConfigured',
  chat_disabled: 'notConfigured',
  no_key: 'noKey',
  cards_only: 'cardsOnly',
  key_refused: 'keyRefused',
  cannot_read_files: 'cannotRead',
  offline: 'offline',
  network: 'offline',
};

export function stateFor(code: ChatErrorCode): PanelStateName {
  return CODE_STATES[code] ?? 'providersDown';
}
