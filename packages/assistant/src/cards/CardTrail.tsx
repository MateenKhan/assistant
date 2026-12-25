import { useCardSurroundings } from './card-context';
import type { CardPartProps } from './card-part';

export function CardTrail({ card }: CardPartProps) {
  const { words } = useCardSurroundings();
  if (!card.trail || card.trail.length === 0) return null;
  return (
    <ol className="assistant-card-trail" data-testid={`card-${card.id}-trail`}>
      {card.trail.map((place, index) => (
        <li key={index}>
          <bdi>{words.text(place)}</bdi>
        </li>
      ))}
    </ol>
  );
}
