import type { KeyVerdict } from '../../browser/keys/key-check';
import { KEY_MODELS, PROVIDER_IDS, type ProviderId } from '../../browser/keys/providers';
import { chatWords } from '../../chat-language/chat-language';
import type { Words } from '../../language/create-words';
import { changedOnly } from '../../language/labels-of';
import type { ModelReads } from '../../media/media-kinds';
import { VOICE_DEFAULTS, type ReadAloudMode, type VoiceSettings } from '../../voice/voice-settings';
import { VOICE_LANGUAGES } from './voice-languages';

export type PayWith = 'credits' | 'own-key';

export type CreditMeter = { left: number; of?: number };

export type CreditModel = { id: string; name: string; creditsPerMessage: number };

export type CreditInfo = {
  freeToday?: CreditMeter;
  plan?: CreditMeter;
  bought?: CreditMeter;
  models?: readonly CreditModel[];
};

export type AiSettingsSection = 'pay' | 'keys' | 'voice' | 'search';

export type AiSettingsValue = {
  sections: readonly AiSettingsSection[];
  allowCredits: boolean;
  allowOwnKey: boolean;
  payWith: PayWith;
  creditModel: string | null;
  providers: readonly ProviderId[];
  providerNames: Readonly<Record<ProviderId, string>>;
  keyModels: Readonly<Record<ProviderId, readonly string[]>>;
  modelReads: ModelReads;
  chooseInChat: boolean;
  voice: VoiceSettings;
  quietChoicesMs: readonly number[];
  languages: readonly string[];
  searchWhenAiCannot: boolean;
  storageNote: string;
  keptForNote: string;
  verdictWords: Readonly<Record<KeyVerdict, string>>;
};

export type AiSettingsInput = Partial<Omit<AiSettingsValue, 'voice'>> & { voice?: Partial<VoiceSettings> };

export const PAY_CHOICES: readonly PayWith[] = ['credits', 'own-key'];

export const PAY_ALLOWED: Readonly<Record<PayWith, (settings: AiSettingsValue) => boolean>> = {
  credits: (settings) => settings.allowCredits,
  'own-key': (settings) => settings.allowOwnKey,
};

const READ_ALOUD_MODES: readonly ReadAloudMode[] = ['hands-free', 'always', 'never'];
const VERDICTS: readonly KeyVerdict[] = ['works', 'quota', 'auth', 'blocked', 'failed'];

function wordsOf<Name extends string>(names: readonly Name[], start: string, words: Words): Readonly<Record<Name, string>> {
  return Object.fromEntries(names.map((name) => [name, words.say(`${start}.${name}`)])) as Record<Name, string>;
}

export function readAloudWords(words: Words = chatWords()): Readonly<Record<ReadAloudMode, string>> {
  return wordsOf(READ_ALOUD_MODES, 'ai.read-aloud', words);
}

export const READ_ALOUD_WORDS: Readonly<Record<ReadAloudMode, string>> = readAloudWords();

export const AI_SETTINGS_DEFAULTS: Readonly<AiSettingsValue> = {
  sections: ['pay', 'keys', 'voice', 'search'],
  allowCredits: true,
  allowOwnKey: true,
  payWith: 'credits',
  creditModel: null,
  providers: PROVIDER_IDS,
  providerNames: { google: 'Gemini', anthropic: 'Claude', openai: 'OpenAI', deepseek: 'DeepSeek' },
  keyModels: KEY_MODELS,
  modelReads: {},
  chooseInChat: false,
  voice: VOICE_DEFAULTS,
  quietChoicesMs: [1000, 1500, 2000, 3000],
  languages: ['', ...VOICE_LANGUAGES.map((language) => language.tag)],
  searchWhenAiCannot: true,
  storageNote: chatWords().say('ai.storageNote'),
  keptForNote: '',
  verdictWords: wordsOf(VERDICTS, 'ai.verdict', chatWords()),
};

export function resolveAiSettings(input: AiSettingsInput | undefined): AiSettingsValue {
  const merged: AiSettingsValue = { ...AI_SETTINGS_DEFAULTS, ...input, voice: { ...AI_SETTINGS_DEFAULTS.voice, ...input?.voice } };
  if (PAY_ALLOWED[merged.payWith](merged)) return merged;
  const allowed = PAY_CHOICES.find((choice) => PAY_ALLOWED[choice](merged));
  return allowed ? { ...merged, payWith: allowed } : merged;
}

export type AiSettingsTexts = Pick<AiSettingsValue, 'storageNote' | 'verdictWords'>;

export function aiSettingsTexts(settings: AiSettingsValue, words: Words): AiSettingsTexts {
  return {
    storageNote: settings.storageNote === AI_SETTINGS_DEFAULTS.storageNote ? words.say('ai.storageNote') : settings.storageNote,
    verdictWords: { ...wordsOf(VERDICTS, 'ai.verdict', words), ...changedOnly(settings.verdictWords, AI_SETTINGS_DEFAULTS.verdictWords) },
  };
}

export function meterText(meter: CreditMeter, words: Words = chatWords()): string {
  const left = String(meter.left);
  return meter.of === undefined ? words.say('ai.left', { left }) : words.say('ai.left-of', { left, of: String(meter.of) });
}
