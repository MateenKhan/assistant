import { cardLink } from '../card-data/card-links';
import { CardAnchor } from './CardAnchor';
import { useCardSurroundings } from './card-context';
import type { CardPartProps } from './card-part';

export function CardTitle({ card, titleId }: CardPartProps) {
  const { words } = useCardSurroundings();
  const title = words.text(card.title);
  return (
    <h4 className="assistant-card-title" id={titleId} data-testid={`card-${card.id}-title`}>
      {cardLink(card.link) ? (
        <CardAnchor href={card.link} name={title} className="assistant-card-title-link" data-testid={`card-${card.id}-link`}>
          <bdi>{title}</bdi>
        </CardAnchor>
      ) : (
        <bdi>{title}</bdi>
      )}
    </h4>
  );
}
