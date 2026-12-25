import { chatWords } from '../chat-language/chat-language';

export type ReadAloudMode = 'hands-free' | 'always' | 'never';

export type VoiceSettings = {
  voiceOn: boolean;
  sendAfterQuietMs: number;
  handsFree: boolean;
  readAloud: ReadAloudMode;
  voiceLanguage: string;
  voiceName: string;
  hideMicWhenUnsupported: boolean;
  barEveryMs: number;
  codeNote: string;
};

export const VOICE_DEFAULTS: Readonly<VoiceSettings> = {
  voiceOn: true,
  sendAfterQuietMs: 1500,
  handsFree: false,
  readAloud: 'hands-free',
  voiceLanguage: '',
  voiceName: '',
  hideMicWhenUnsupported: false,
  barEveryMs: 50,
  codeNote: chatWords().say('composer.codeNote'),
};

export const VOICE_PRIVACY_NOTE = chatWords().say('voice.privacy');

const READS: Readonly<Record<ReadAloudMode, (handsFree: boolean) => boolean>> = {
  'hands-free': (handsFree) => handsFree,
  always: () => true,
  never: () => false,
};

export function readsAloud(settings: Pick<VoiceSettings, 'readAloud' | 'handsFree'>): boolean {
  return READS[settings.readAloud](settings.handsFree);
}

export function languageOf(settings: Pick<VoiceSettings, 'voiceLanguage'>): string {
  if (settings.voiceLanguage.trim() !== '') return settings.voiceLanguage;
  return typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-US';
}
