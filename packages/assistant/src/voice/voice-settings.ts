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
  codeNote: 'Code skipped.',
};

export const VOICE_PRIVACY_NOTE =
  "Speech is turned into text by your browser's own speech service, which may send your voice to its maker (Google, Microsoft or Apple).";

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
