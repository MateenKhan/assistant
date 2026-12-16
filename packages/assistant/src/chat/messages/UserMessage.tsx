import { FoldedText } from './FoldedText';
import { ImageChips } from './ImageChips';
import type { MessageBodyProps } from './message-types';
import { MessageToolbar } from './MessageToolbar';

export function UserMessage({ message }: MessageBodyProps) {
  return (
    <div className="assistant-bubble" data-testid="user-message">
      <ImageChips images={message.images} />
      <FoldedText text={message.text} />
      <MessageToolbar message={message} />
    </div>
  );
}
