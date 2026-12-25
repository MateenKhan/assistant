import { useCardSurroundings } from './card-context';
import type { CardPartProps } from './card-part';

export function CardFacts({ card }: CardPartProps) {
  const { words } = useCardSurroundings();
  if (!card.facts || card.facts.length === 0) return null;
  return (
    <dl className="assistant-card-facts" data-testid={`card-${card.id}-facts`}>
      {card.facts.map((fact, index) => (
        <div key={index} className="assistant-card-fact">
          <dt>{words.text(fact.label)}</dt>
          <dd>{words.text(fact.value)}</dd>
        </div>
      ))}
    </dl>
  );
}
