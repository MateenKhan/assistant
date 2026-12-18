import type { ChatErrorCode } from '../../chat-events';
import type { IconName } from '../../ui/icon-paths';

export type PanelStateName =
  | 'signedOut'
  | 'limit'
  | 'notConfigured'
  | 'noKey'
  | 'cardsOnly'
  | 'keyRefused'
  | 'providersDown'
  | 'offline';

export type PanelNextStep = 'signIn' | 'openSettings' | 'retry' | 'dismiss';

export type PanelState = {
  icon: IconName;
  title: string;
  body: (resetsAt: string | undefined) => string;
  steps: readonly PanelNextStep[];
};

export function localResetTime(resetsAt: string | undefined, locale?: string): string | null {
  if (!resetsAt) return null;
  const when = new Date(resetsAt);
  if (Number.isNaN(when.getTime())) return null;
  return when.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
}

export const PANEL_STATES: Readonly<Record<PanelStateName, PanelState>> = {
  signedOut: {
    icon: 'account',
    title: 'Sign in to ask the assistant',
    body: () => 'The assistant answers signed-in people. Sign in, then send your message again.',
    steps: ['signIn', 'retry'],
  },
  limit: {
    icon: 'coins',
    title: 'Daily limit reached',
    body: (resetsAt) => {
      const time = localResetTime(resetsAt);
      return time ? `You can ask again at ${time} your time.` : 'You can ask again tomorrow.';
    },
    steps: ['dismiss'],
  },
  notConfigured: {
    icon: 'settings',
    title: 'The assistant is not set up',
    body: () => 'This site has not connected a model yet. Tell the site owner.',
    steps: ['dismiss'],
  },
  noKey: {
    icon: 'settings',
    title: 'Add your own AI key',
    body: () => 'Open the AI settings, add a key, then send your message again. Your message is kept.',
    steps: ['openSettings', 'retry', 'dismiss'],
  },
  cardsOnly: {
    icon: 'settings',
    title: 'Want a written answer?',
    body: () => 'This is the closest help card. Add your own AI key in the AI settings to get an answer written for you, in your language.',
    steps: ['openSettings', 'dismiss'],
  },
  keyRefused: {
    icon: 'settings',
    title: 'Your AI key was refused',
    body: () => 'Check the key in the AI settings or add another, then send your message again. Your message is kept.',
    steps: ['openSettings', 'retry', 'dismiss'],
  },
  providersDown: {
    icon: 'info',
    title: 'Every model is down right now',
    body: () => 'Wait a few minutes, then try again. Your message is kept.',
    steps: ['retry', 'dismiss'],
  },
  offline: {
    icon: 'info',
    title: 'You are offline',
    body: () => 'Check the connection, then try again. Your message is kept.',
    steps: ['retry', 'dismiss'],
  },
};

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
  offline: 'offline',
  network: 'offline',
};

export function stateFor(code: ChatErrorCode): PanelStateName {
  return CODE_STATES[code] ?? 'providersDown';
}
