import type { ComponentType } from 'react';
import { ChangesMessage } from '../changes/ChangesMessage';
import { AnswerMessage } from './AnswerMessage';
import { AssistantMessage } from './AssistantMessage';
import { ErrorMessage } from './ErrorMessage';
import type { MessageBodyProps, MessageKind, MessageLook } from './message-types';
import { NoteMessage } from './NoteMessage';
import { NoticeMessage } from './NoticeMessage';
import { QuestionMessage } from './QuestionMessage';
import { UserMessage } from './UserMessage';

export const MESSAGE_KINDS: Readonly<Record<MessageKind, ComponentType<MessageBodyProps>>> = {
  user: UserMessage,
  assistant: AssistantMessage,
  note: NoteMessage,
  error: ErrorMessage,
  changes: ChangesMessage,
  notice: NoticeMessage,
};

export const LOOK_KINDS: Readonly<Record<MessageLook, Readonly<Record<MessageKind, ComponentType<MessageBodyProps>>>>> = {
  classic: MESSAGE_KINDS,
  window: { ...MESSAGE_KINDS, user: QuestionMessage, assistant: AnswerMessage },
};

export const FALLBACK_KIND: MessageKind = 'note';
