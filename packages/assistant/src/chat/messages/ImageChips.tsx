import { useState } from 'react';
import { useChatWords } from '../../chat-language/use-chat-words';
import { canShow } from '../media/media-kind';
import { MediaViewer } from '../media/MediaViewer';
import type { MessageImage } from './message-types';

export type ImageChipsProps = {
  images: readonly MessageImage[] | undefined;
};

export function ImageChips({ images }: ImageChipsProps) {
  const words = useChatWords();
  const [open, setOpen] = useState<number | null>(null);
  if (!images || images.length === 0) return null;
  const shown = images.filter((image) => canShow('picture', image.url));
  return (
    <>
      <ul className="assistant-image-chips" data-testid="message-images">
        {images.map((image, index) => (
          <li key={`${index}-${image.name}`} className="assistant-image-chip" data-testid="message-image">
            {canShow('picture', image.url) ? (
              <button
                type="button"
                className="assistant-media-open"
                aria-label={words.say('media.open', { name: image.name })}
                data-testid={`message-image-${index}-open`}
                onClick={() => setOpen(shown.indexOf(image))}
              >
                <img src={image.url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
              </button>
            ) : null}
            <span className="assistant-image-chip-name">{image.name}</span>
          </li>
        ))}
      </ul>
      {open === null ? null : (
        <MediaViewer items={shown.map(({ name, url }) => ({ kind: 'picture', name, url }))} start={open} onClose={() => setOpen(null)} data-testid="message-media-view" />
      )}
    </>
  );
}
