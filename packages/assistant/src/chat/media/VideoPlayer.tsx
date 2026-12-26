import { useState } from 'react';
import { useChatWords } from '../../chat-language/use-chat-words';
import './media.css';

export type VideoPlayerProps = {
  name: string;
  url: string;
  startsNow?: boolean;
  'data-testid': string;
};

export function VideoPlayer({ name, url, startsNow = false, 'data-testid': testId }: VideoPlayerProps) {
  const words = useChatWords();
  const [broken, setBroken] = useState<string | null>(null);
  if (broken === url) {
    return (
      <p className="assistant-media-problem" role="status" data-testid={`${testId}-problem`}>
        {words.say('media.cannot-play', { name })}
      </p>
    );
  }
  return (
    <video
      className="assistant-media-video"
      src={url}
      controls
      playsInline
      autoPlay={startsNow}
      preload="metadata"
      aria-label={name}
      data-testid={testId}
      onError={() => setBroken(url)}
    />
  );
}
