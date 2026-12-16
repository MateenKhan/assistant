import { memo } from 'react';
import { FALLBACK_KIND, MESSAGE_KINDS } from './message-kinds';
import type { ChatMessage } from './message-types';

export type MessageRowProps = {
  message: ChatMessage;
  streaming: boolean;
};

export const MessageRow = memo(function MessageRow({ message, streaming }: MessageRowProps) {
  const Body = MESSAGE_KINDS[message.kind] ?? MESSAGE_KINDS[FALLBACK_KIND];
  return (
    <article
      className="assistant-message"
      data-kind={message.kind}
      data-testid={`message-${message.id}`}
      data-streaming={streaming ? 'true' : undefined}
    >
      <Body message={message} streaming={streaming} />
    </article>
  );
});
