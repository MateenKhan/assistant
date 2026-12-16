import type { ComponentType } from 'react';
import { ChangesMessage } from '../changes/ChangesMessage';
import { AssistantMessage } from './AssistantMessage';
import { ErrorMessage } from './ErrorMessage';
import type { MessageBodyProps, MessageKind } from './message-types';
import { NoteMessage } from './NoteMessage';
import { UserMessage } from './UserMessage';

export const MESSAGE_KINDS: Readonly<Record<MessageKind, ComponentType<MessageBodyProps>>> = {
  user: UserMessage,
  assistant: AssistantMessage,
  note: NoteMessage,
  error: ErrorMessage,
  changes: ChangesMessage,
};

export const FALLBACK_KIND: MessageKind = 'note';
