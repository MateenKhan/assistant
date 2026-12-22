import type { StoreApi } from 'zustand/vanilla';
import type { ChatEntry } from '../window/chat-entry';
import type { SavedFile } from '../window/save-file';
import type { ConversationState } from './conversation-store';

export type PanelChatInfo = {
  readonly name: string;
  readonly title?: string | null;
  readonly summary?: { readonly text: string } | string | null;
  readonly startedAt?: number;
  readonly lastUsedAt?: number;
  readonly questions?: number;
  readonly answers?: number;
  readonly models?: readonly { readonly model: string }[];
  readonly tokens?: { readonly in: number; readonly out: number } | null;
  readonly cost?: { readonly amount: number; readonly currency: string } | null;
  readonly context?: { readonly share: number } | null;
};

export type PanelSaving = { readonly state: 'saved' | 'full' | 'unavailable'; readonly previewsLeftOut?: boolean };

export type PanelChatsState = {
  readonly chats: readonly ChatEntry[];
  readonly activeId: string | null;
  readonly active: StoreApi<ConversationState> | null;
  readonly busyIds?: readonly string[];
  readonly saving?: PanelSaving;
  newChat(): string;
  open(id: string): Promise<void> | void;
  rename(id: string, name: string): void;
  pin(id: string, on: boolean): void;
  remove(id: string): void;
  clear(id: string): Promise<void> | void;
  undoLast(): void;
  info?(id: string): Promise<PanelChatInfo | null>;
  exportChat?(id: string, format: never): Promise<SavedFile | null>;
  getDraft?(id: string): string;
  setDraft?(id: string, text: string): void;
};
