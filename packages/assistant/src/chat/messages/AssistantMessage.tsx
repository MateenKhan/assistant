import { ImageChips } from './ImageChips';
import { MarkdownText } from './MarkdownText';
import type { MessageBodyProps } from './message-types';
import { MessageToolbar } from './MessageToolbar';

export function AssistantMessage({ message, streaming }: MessageBodyProps) {
  return (
    <div className="assistant-reply" data-testid="assistant-message" aria-busy={streaming || undefined}>
      <ImageChips images={message.images} />
      <MarkdownText text={message.text} />
      <MessageToolbar message={message} />
    </div>
  );
}
