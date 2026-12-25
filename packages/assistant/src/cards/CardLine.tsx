import { useCardSurroundings } from './card-context';
import type { CardPartProps } from './card-part';

export type CardLineProps = CardPartProps & { readonly part: 'text' | 'note' };

export function CardLine({ card, part }: CardLineProps) {
  const { words } = useCardSurroundings();
  const line = card[part];
  if (line === undefined) return null;
  return (
    <p className={`assistant-card-${part}`} data-testid={`card-${card.id}-${part}`}>
      {words.text(line)}
    </p>
  );
}
