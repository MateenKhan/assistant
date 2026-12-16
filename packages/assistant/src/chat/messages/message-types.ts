import type { ChangesData } from '../changes/change-types';

export type MessageKind = 'user' | 'assistant' | 'note' | 'error' | 'changes';

export type MessageImage = {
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
  readonly model?: ModelLine;
  readonly code?: string;
  readonly resetsAt?: number | string;
  readonly changes?: ChangesData;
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
  readonly labels: MessageListLabels;
};

export type MessageBodyProps = {
  readonly message: ChatMessage;
  readonly streaming: boolean;
};
