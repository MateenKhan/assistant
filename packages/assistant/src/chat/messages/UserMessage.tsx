import { FoldedText } from './FoldedText';
import { ImageChips } from './ImageChips';
import type { MessageBodyProps } from './message-types';
import { MessageToolbar } from './MessageToolbar';
import { VideoClips } from './VideoClips';

export function UserMessage({ message }: MessageBodyProps) {
  return (
    <div className="assistant-bubble" data-testid="user-message">
      <ImageChips images={message.images} />
      <VideoClips videos={message.videos} />
      <FoldedText text={message.text} />
      <MessageToolbar message={message} />
    </div>
  );
}
