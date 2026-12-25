import type { KeyVerdict } from '../../browser/keys/key-check';
import { DEFAULT_MODELS, PROVIDER_IDS, type ProviderId } from '../../browser/keys/providers';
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

export type AiSettingsValue = {
  allowCredits: boolean;
  allowOwnKey: boolean;
  payWith: PayWith;
  creditModel: string | null;
  providers: readonly ProviderId[];
  providerNames: Readonly<Record<ProviderId, string>>;
  keyModels: Readonly<Record<ProviderId, readonly string[]>>;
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

export const READ_ALOUD_WORDS: Readonly<Record<ReadAloudMode, string>> = {
  'hands-free': 'When hands free',
  always: 'Always',
  never: 'Never',
};

export const AI_SETTINGS_DEFAULTS: Readonly<AiSettingsValue> = {
  allowCredits: true,
  allowOwnKey: true,
  payWith: 'credits',
  creditModel: null,
  providers: PROVIDER_IDS,
  providerNames: { google: 'Gemini', anthropic: 'Claude', openai: 'OpenAI', deepseek: 'DeepSeek' },
  keyModels: {
    google: [DEFAULT_MODELS.google, 'gemini-2.5-pro'],
    anthropic: [DEFAULT_MODELS.anthropic, 'claude-sonnet-4-5'],
    openai: [DEFAULT_MODELS.openai, 'gpt-5'],
    deepseek: [DEFAULT_MODELS.deepseek, 'deepseek-reasoner'],
  },
  voice: VOICE_DEFAULTS,
  quietChoicesMs: [1000, 1500, 2000, 3000],
  languages: ['', ...VOICE_LANGUAGES.map((language) => language.tag)],
  searchWhenAiCannot: true,
  storageNote: 'Your keys are stored encrypted in this browser and go only to their provider.',
  keptForNote: '',
  verdictWords: {
    works: 'Works',
    quota: 'Quota used up',
    auth: 'Wrong key',
    blocked: 'Blocked by the provider for browsers',
    failed: 'Check failed, try again',
  },
};

export function resolveAiSettings(input: AiSettingsInput | undefined): AiSettingsValue {
  const merged: AiSettingsValue = { ...AI_SETTINGS_DEFAULTS, ...input, voice: { ...AI_SETTINGS_DEFAULTS.voice, ...input?.voice } };
  if (PAY_ALLOWED[merged.payWith](merged)) return merged;
  const allowed = PAY_CHOICES.find((choice) => PAY_ALLOWED[choice](merged));
  return allowed ? { ...merged, payWith: allowed } : merged;
}

export function meterText(meter: CreditMeter): string {
  return meter.of === undefined ? `${meter.left} left` : `${meter.left} of ${meter.of} left`;
}
