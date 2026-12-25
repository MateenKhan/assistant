import type { VoiceSettings } from '../../voice/voice-settings';
import { PAY_CHOICES, READ_ALOUD_WORDS, resolveAiSettings, type AiSettingsInput, type AiSettingsValue } from './ai-settings-config';

type VoiceChoice = 'voiceLanguage' | 'handsFree' | 'sendAfterQuietMs' | 'readAloud' | 'voiceName';

type PlainChoice = 'payWith' | 'creditModel' | 'searchWhenAiCannot';

type VoiceChoices = Partial<Pick<VoiceSettings, VoiceChoice>>;

export type AiChoices = Partial<Pick<AiSettingsValue, PlainChoice>> & { voice?: VoiceChoices };

type Check = (value: unknown) => boolean;

const isText: Check = (value) => typeof value === 'string';

const isFlag: Check = (value) => typeof value === 'boolean';

const PLAIN_CHECKS: Readonly<Record<PlainChoice, Check>> = {
  payWith: (value) => PAY_CHOICES.some((choice) => choice === value),
  creditModel: (value) => value === null || isText(value),
  searchWhenAiCannot: isFlag,
};

const VOICE_CHECKS: Readonly<Record<VoiceChoice, Check>> = {
  voiceLanguage: isText,
  handsFree: isFlag,
  sendAfterQuietMs: (value) => typeof value === 'number' && Number.isFinite(value) && value > 0,
  readAloud: (value) => typeof value === 'string' && Object.keys(READ_ALOUD_WORDS).includes(value),
  voiceName: isText,
};

function pick<T extends object>(source: object, checks: Readonly<Record<string, Check>>, base?: object): T {
  const from = new Map(Object.entries(source));
  const before = new Map(Object.entries(base ?? {}));
  const differs = (name: string): boolean => !base || from.get(name) !== before.get(name);
  const kept = Object.entries(checks).filter(([name, check]) => from.has(name) && check(from.get(name)) && differs(name));
  return Object.fromEntries(kept.map(([name]) => [name, from.get(name)])) as T;
}

export function choicesOf(next: AiSettingsValue, base: AiSettingsInput): AiChoices {
  const before = resolveAiSettings(base);
  return { ...pick<AiChoices>(next, PLAIN_CHECKS, before), voice: pick<VoiceChoices>(next.voice, VOICE_CHECKS, before.voice) };
}

export function withChoices(base: AiSettingsInput, choices: AiChoices): AiSettingsInput {
  return { ...base, ...choices, voice: { ...base.voice, ...choices.voice } };
}

export function parseChoices(text: string | null): AiChoices {
  if (text === null) return {};
  try {
    const saved: unknown = JSON.parse(text);
    if (typeof saved !== 'object' || saved === null) return {};
    const voice = 'voice' in saved && typeof saved.voice === 'object' && saved.voice !== null ? saved.voice : {};
    return { ...pick<AiChoices>(saved, PLAIN_CHECKS), voice: pick<VoiceChoices>(voice, VOICE_CHECKS) };
  } catch {
    return {};
  }
}
