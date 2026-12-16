import type { MessageImage } from './message-types';

const IMAGE_URL = /^(?:https?:|blob:|data:image\/(?:png|jpe?g|gif|webp|avif);)/i;

export type ImageChipsProps = {
  images: readonly MessageImage[] | undefined;
};

export function ImageChips({ images }: ImageChipsProps) {
  if (!images || images.length === 0) return null;
  return (
    <ul className="assistant-image-chips" data-testid="message-images">
      {images.map((image, index) => (
        <li key={`${index}-${image.name}`} className="assistant-image-chip" data-testid="message-image">
          {IMAGE_URL.test(image.url) ? (
            <img src={image.url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
          ) : null}
          <span className="assistant-image-chip-name">{image.name}</span>
        </li>
      ))}
    </ul>
  );
}
