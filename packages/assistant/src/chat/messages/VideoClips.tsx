import { canShow } from '../media/media-kind';
import { VideoPlayer } from '../media/VideoPlayer';
import type { MessageVideo } from './message-types';

export type VideoClipsProps = {
  videos: readonly MessageVideo[] | undefined;
};

export function VideoClips({ videos }: VideoClipsProps) {
  if (!videos || videos.length === 0) return null;
  return (
    <ul className="assistant-video-clips" data-testid="message-videos">
      {videos.map((video, index) => (
        <li key={`${index}-${video.name}`} className="assistant-video-clip">
          {canShow('video', video.url) ? (
            <VideoPlayer name={video.name} url={video.url} data-testid={`message-video-${index}`} />
          ) : (
            <span className="assistant-image-chip">
              <span className="assistant-image-chip-name">{video.name}</span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
