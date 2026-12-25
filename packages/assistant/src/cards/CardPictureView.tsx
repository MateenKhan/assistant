import { useState } from 'react';
import { cardPicture } from '../card-data/card-links';
import { Icon } from '../ui/Icon';
import type { CardPartProps } from './card-part';
import { useCardSurroundings } from './card-context';

export function CardPictureView({ card }: CardPartProps) {
  const { words } = useCardSurroundings();
  const [broken, setBroken] = useState<string | null>(null);
  const { picture } = card;
  if (!picture) return null;
  const src = cardPicture(picture.src);
  const alt = picture.alt === undefined ? '' : words.text(picture.alt);
  return (
    <div className="assistant-card-picture" data-testid={`card-${card.id}-picture`}>
      {src && broken !== src ? (
        <img src={src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(src)} />
      ) : (
        <span className="assistant-card-no-picture" role={alt ? 'img' : undefined} aria-label={alt || undefined}>
          <Icon name="image" size={24} />
        </span>
      )}
    </div>
  );
}
