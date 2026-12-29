import type { AnswerCard } from '../../card-data/answer-card';
import type { ChangesData } from '../changes/change-types';

export type MessageKind = 'user' | 'assistant' | 'note' | 'error' | 'changes' | 'notice';

export type MessageSource = {
  readonly id: string;
  readonly title: string;
  readonly link?: string;
};

export type MessageNotice = {
  readonly reason: string;
  readonly suggestions?: readonly string[];
};

export type MessageImage = {
  readonly url: string;
  readonly name: string;
};

export type MessageVideo = {
  readonly url: string;
  readonly name: string;
};

export type ModelLine = {
  readonly name: string;
  readonly credits?: number;
};

export type ChatMessage = {
  readonly id: string;
  readonly kind: MessageKind;
  readonly text: string;
  readonly images?: readonly MessageImage[];
  readonly videos?: readonly MessageVideo[];
  readonly model?: ModelLine;
  readonly code?: string;
  readonly resetsAt?: number | string;
  readonly changes?: ChangesData;
  readonly sources?: readonly MessageSource[];
  readonly cards?: readonly AnswerCard[];
  readonly notice?: MessageNotice;
  readonly at?: number;
  readonly helpful?: boolean;
  readonly helpfulNote?: string;
  readonly stopped?: boolean;
};

export type MessageLook = 'classic' | 'window';

export type AnswerAllows = {
  readonly lists: boolean;
  readonly tables: boolean;
  readonly code: boolean;
  readonly images: boolean;
  readonly links: boolean;
};

export type CodeFormatter = (source: string) => Promise<string>;

export type ClipboardWriter = {
  writeText(text: string): Promise<void>;
};

export type MessageListLabels = {
  readonly list: string;
  readonly copyMessage: string;
  readonly copyCode: string;
  readonly copied: string;
  readonly wrap: string;
  readonly format: string;
  readonly plainText: string;
  readonly showLess: string;
  readonly showAll: (lines: number) => string;
  readonly lineCount: (lines: number) => string;
  readonly goToNewest: (unseen: number) => string;
  readonly credits: (credits: number) => string;
  readonly resetsAt: (time: string) => string;
  readonly sources: string;
  readonly ask: (question: string) => string;
  readonly showMore: string;
  readonly editQuestion: string;
  readonly editField: string;
  readonly saveEdit: string;
  readonly cancelEdit: string;
  readonly answerAgain: string;
  readonly tryAgain: string;
  readonly helpful: string;
  readonly notHelpful: string;
  readonly stopped: string;
};

export type MessageListSettings = {
  readonly codeLanguages: readonly string[];
  readonly codeWrap: boolean;
  readonly codeFoldLines: number;
  readonly userFoldLines: number;
  readonly formatters: Readonly<Record<string, CodeFormatter>>;
  readonly clipboard: ClipboardWriter | null;
  readonly copiedMs: number;
  readonly bottomSlackPx: number;
  readonly rowSizeGuess: string;
  readonly showModelLine: boolean;
  readonly locale: string | undefined;
  readonly resetTimeFormat: Intl.DateTimeFormatOptions;
  readonly look: MessageLook;
  readonly answerAllows: AnswerAllows;
  readonly questionPreviewChars: number;
  readonly showTime: boolean;
  readonly labels: MessageListLabels;
};

export type MessageBodyProps = {
  readonly message: ChatMessage;
  readonly streaming: boolean;
};
