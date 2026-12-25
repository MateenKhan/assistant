import { ImageChips } from './ImageChips';
import { MarkdownText } from './MarkdownText';
import type { MessageBodyProps } from './message-types';
import { MessageCards } from './MessageCards';
import { MessageSources } from './MessageSources';
import { MessageToolbar } from './MessageToolbar';

export function AssistantMessage({ message, streaming }: MessageBodyProps) {
  return (
    <div className="assistant-reply" data-testid="assistant-message" aria-busy={streaming || undefined}>
      <ImageChips images={message.images} />
      <MarkdownText text={message.text} />
      <MessageCards message={message} streaming={streaming} />
      <MessageSources sources={message.sources} />
      <MessageToolbar message={message} />
    </div>
  );
}
