import { chatWords, CHAT_ENGLISH } from '../../chat-language/chat-language';
import type { Words } from '../../language/create-words';
import { changedOnly, labelsOf } from '../../language/labels-of';
import { VOICE_DEFAULTS, type VoiceSettings } from '../../voice/voice-settings';

export type ComposerSettings = VoiceSettings & {
  enterSends: boolean;
  acceptedKinds: readonly string[];
  acceptedLabel: string;
  maxFileBytes: number;
  allowVideos: boolean;
  maxVideoBytes: number;
  maxFiles: number;
  maxMentions: number;
  shrinkPicturesToPx: number;
  shrinkQuality: number;
  tooManyFiles: (most: number) => string;
  removeFileLabel: (name: string) => string;
  wrongKind: (name: string, accepted: string) => string;
  tooLarge: (name: string, size: string, most: string) => string;
  pastedPicture: string;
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

export type ComposerTexts = Pick<
  ComposerSettings,
  | 'acceptedLabel'
  | 'tooManyFiles'
  | 'removeFileLabel'
  | 'wrongKind'
  | 'tooLarge'
  | 'pastedPicture'
  | 'placeholder'
  | 'creditWord'
  | 'messageLabel'
  | 'sendLabel'
  | 'stopLabel'
  | 'micLabel'
  | 'stopReadingLabel'
  | 'attachLabel'
  | 'mentionLabel'
  | 'codeNote'
>;

export const composerTexts = labelsOf<ComposerTexts>('composer', CHAT_ENGLISH, {
  tooManyFiles: (words, key) => (most) => words.say(key, { most }),
  removeFileLabel: (words, key) => (name) => words.say(key, { name }),
  wrongKind: (words, key) => (name, accepted) => words.say(key, { name, accepted }),
  tooLarge: (words, key) => (name, size, most) => words.say(key, { name, size, most }),
});

export const COMPOSER_DEFAULTS: Readonly<ComposerSettings> = {
  enterSends: true,
  acceptedKinds: ['image/*'],
  maxFileBytes: 10 * 1024 * 1024,
  allowVideos: false,
  maxVideoBytes: 0,
  maxFiles: 0,
  maxMentions: 0,
  shrinkPicturesToPx: 0,
  shrinkQuality: 0.85,
  maxRows: 8,
  mentionLimit: 8,
  look: 'classic',
  allowFiles: true,
  allowMentions: true,
  showAttach: false,
  showMention: false,
  enterOnTouch: 'send',
  ...VOICE_DEFAULTS,
  ...composerTexts(chatWords()),
};

export type MentionItem = { id: string; name: string };

export type ModelInfo = { name: string; credits?: number };

export type Attachment = { id: string; name: string; file: File; picture: boolean; video?: boolean; showOnly?: boolean; type?: string; size?: number; previewUrl?: string };

export type LoadMentions = () => Promise<readonly MentionItem[]>;

export function resolveComposerSettings(input: Partial<ComposerSettings> = {}, words: Words = chatWords()): ComposerSettings {
  const changed = changedOnly(input, COMPOSER_DEFAULTS);
  const both = changed.allowVideos && changed.acceptedKinds === undefined ? { acceptedLabel: words.say('media.pictures-and-videos') } : {};
  return { ...COMPOSER_DEFAULTS, ...composerTexts(words), ...both, ...changed };
}
