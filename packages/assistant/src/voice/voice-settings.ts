export type ReadAloudMode = 'hands-free' | 'always' | 'never';

export type VoiceSettings = {
  voiceOn: boolean;
  dictationOnly?: boolean;
  dictationMaxMs?: number;
  sendAfterQuietMs: number;
  handsFree: boolean;
  readAloud: ReadAloudMode;
  voiceLanguage: string;
  voiceName: string;
  hideMicWhenUnsupported: boolean;
  barEveryMs: number;
  codeNote: string;
};

const DICTATION_MAX_MS = 120_000;

const LONGEST_TIMER_MS = 2_147_483_647;

export const VOICE_DEFAULTS: Readonly<VoiceSettings> = {
  voiceOn: true,
  dictationOnly: false,
  dictationMaxMs: DICTATION_MAX_MS,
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

export function isDictationOnly(settings: Pick<VoiceSettings, 'dictationOnly'>): boolean {
  return settings.dictationOnly === true;
}

export function dictationMaxMsOf(settings: Pick<VoiceSettings, 'dictationMaxMs'>): number {
  const asked = settings.dictationMaxMs;
  if (asked === undefined || !Number.isFinite(asked) || asked <= 0) return DICTATION_MAX_MS;
  return Math.min(asked, LONGEST_TIMER_MS);
}

export function isHandsFree(settings: Pick<VoiceSettings, 'handsFree' | 'dictationOnly'>): boolean {
  return settings.handsFree && !isDictationOnly(settings);
}

export function readsAloud(settings: Pick<VoiceSettings, 'readAloud' | 'handsFree' | 'dictationOnly'>): boolean {
  return READS[settings.readAloud](isHandsFree(settings));
}

export function languageOf(settings: Pick<VoiceSettings, 'voiceLanguage'>): string {
  if (settings.voiceLanguage.trim() !== '') return settings.voiceLanguage;
  return typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-US';
}
