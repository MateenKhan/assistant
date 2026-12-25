import { useCardSurroundings } from './card-context';
import type { CardPartProps } from './card-part';
import { isLowered, priceText } from './price-text';

export function CardPriceView({ card }: CardPartProps) {
  const { words, locale } = useCardSurroundings();
  const { price } = card;
  if (!price) return null;
  return (
    <p className="assistant-card-price" data-testid={`card-${card.id}-price`}>
      <span className="assistant-card-amount">{priceText(price.amount, price.currency, locale)}</span>
      {price.per === undefined ? null : <span className="assistant-card-per">{words.text(price.per)}</span>}
      {isLowered(price) ? (
        <s className="assistant-card-was" aria-label={`${words.say('card.price-was')} ${priceText(price.was, price.currency, locale)}`}>
          {priceText(price.was, price.currency, locale)}
        </s>
      ) : null}
    </p>
  );
}
