import { memo } from 'react';
import { FALLBACK_KIND, LOOK_KINDS } from './message-kinds';
import { useMessageSettings } from './message-list-settings';
import type { ChatMessage } from './message-types';

export type MessageRowProps = {
  message: ChatMessage;
  streaming: boolean;
};

export const MessageRow = memo(function MessageRow({ message, streaming }: MessageRowProps) {
  const kinds = LOOK_KINDS[useMessageSettings().look];
  const Body = kinds[message.kind] ?? kinds[FALLBACK_KIND];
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
