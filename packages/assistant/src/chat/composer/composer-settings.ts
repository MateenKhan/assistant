import { VOICE_DEFAULTS, type VoiceSettings } from '../../voice/voice-settings';

export type ComposerSettings = VoiceSettings & {
  enterSends: boolean;
  acceptedKinds: readonly string[];
  acceptedLabel: string;
  maxFileBytes: number;
  maxFiles: number;
  maxMentions: number;
  shrinkPicturesToPx: number;
  shrinkQuality: number;
  tooManyFiles: (most: number) => string;
  removeFileLabel: (name: string) => string;
  maxRows: number;
  mentionLimit: number;
  placeholder: string;
  creditWord: string;
  look: 'classic' | 'window';
  allowFiles: boolean;
  allowMentions: boolean;
  showAttach: boolean;
  showMention: boolean;
  enterOnTouch: 'send' | 'newline';
  messageLabel: string;
  sendLabel: string;
  stopLabel: string;
  micLabel: string;
  stopReadingLabel: string;
  attachLabel: string;
  mentionLabel: string;
};

export type DraftKeeper = {
  readonly key: string;
  readonly get: (key: string) => string;
  readonly set: (key: string, text: string) => void;
};

export const COMPOSER_DEFAULTS: Readonly<ComposerSettings> = {
  enterSends: true,
  acceptedKinds: ['image/*'],
  acceptedLabel: 'pictures',
  maxFileBytes: 10 * 1024 * 1024,
  maxFiles: 0,
  maxMentions: 0,
  shrinkPicturesToPx: 0,
  shrinkQuality: 0.85,
  tooManyFiles: (most) => `Only ${most} files fit in one question. The rest were not added.`,
  removeFileLabel: (name) => `Remove ${name}`,
  maxRows: 8,
  mentionLimit: 8,
  placeholder: 'Ask anything',
  creditWord: 'credits',
  look: 'classic',
  allowFiles: true,
  allowMentions: true,
  showAttach: false,
  showMention: false,
  enterOnTouch: 'send',
  messageLabel: 'Message',
  sendLabel: 'Send',
  stopLabel: 'Stop the answer',
  micLabel: 'Speak your message',
  stopReadingLabel: 'Stop reading aloud',
  attachLabel: 'Attach a file',
  mentionLabel: 'Mention something',
  ...VOICE_DEFAULTS,
};

export type MentionItem = { id: string; name: string };

export type ModelInfo = { name: string; credits?: number };

export type Attachment = { id: string; name: string; file: File; picture: boolean; type?: string; size?: number; previewUrl?: string };

export type LoadMentions = () => Promise<readonly MentionItem[]>;
