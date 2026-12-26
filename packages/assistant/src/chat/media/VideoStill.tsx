import { Icon } from '../../ui/Icon';
import './media.css';

const FIRST_PICTURE = '#t=0.1';

export type VideoStillProps = {
  url: string;
  className: string;
};

export function VideoStill({ url, className }: VideoStillProps) {
  return (
    <span className="assistant-media-still">
      <video className={className} src={`${url}${FIRST_PICTURE}`} muted playsInline preload="metadata" tabIndex={-1} aria-hidden="true" />
      <span className="assistant-media-still-sign">
        <Icon name="play" size={16} />
      </span>
    </span>
  );
}
