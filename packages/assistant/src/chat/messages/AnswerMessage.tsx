import { AnswerActions } from './AnswerActions';
import { ImageChips } from './ImageChips';
import { MarkdownText } from './MarkdownText';
import { useMessageSettings } from './message-list-settings';
import type { MessageBodyProps } from './message-types';
import { MessageCards } from './MessageCards';
import { MessageSources } from './MessageSources';
import { VideoClips } from './VideoClips';

export function AnswerMessage({ message, streaming }: MessageBodyProps) {
  const { labels } = useMessageSettings();
  return (
    <div className="assistant-answer" data-testid="assistant-message" aria-busy={streaming || undefined}>
      <ImageChips images={message.images} />
      <VideoClips videos={message.videos} />
      <MarkdownText text={message.text} />
      <MessageCards message={message} streaming={streaming} />
      <MessageSources sources={message.sources} />
      {message.stopped ? (
        <p className="assistant-stopped" data-testid="message-stopped">
          {labels.stopped}
        </p>
      ) : null}
      {streaming ? null : <AnswerActions message={message} />}
    </div>
  );
}
