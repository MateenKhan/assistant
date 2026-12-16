import { VOICE_DEFAULTS, type VoiceSettings } from '../../voice/voice-settings';

export type ComposerSettings = VoiceSettings & {
  enterSends: boolean;
  acceptedKinds: readonly string[];
  acceptedLabel: string;
  maxFileBytes: number;
  maxRows: number;
  mentionLimit: number;
  placeholder: string;
  creditWord: string;
};

export const COMPOSER_DEFAULTS: Readonly<ComposerSettings> = {
  enterSends: true,
  acceptedKinds: ['image/*'],
  acceptedLabel: 'pictures',
  maxFileBytes: 10 * 1024 * 1024,
  maxRows: 8,
  mentionLimit: 8,
  placeholder: 'Ask anything',
  creditWord: 'credits',
  ...VOICE_DEFAULTS,
};

export type MentionItem = { id: string; name: string };

export type ModelInfo = { name: string; credits?: number };

export type Attachment = { id: string; name: string; file: File; picture: boolean };
