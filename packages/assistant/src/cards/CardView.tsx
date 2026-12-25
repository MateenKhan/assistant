import { memo, useId, useRef, type ComponentType } from 'react';
import type { AnswerCard } from '../card-data/answer-card';
import { cardLink } from '../card-data/card-links';
import { CardActions } from './CardActions';
import { useCardSurroundings } from './card-context';
import { CardChanges } from './CardChanges';
import { CardFacts } from './CardFacts';
import { CardLine } from './CardLine';
import type { CardPartProps } from './card-part';
import { CardPictureView } from './CardPictureView';
import { CardPriceView } from './CardPriceView';
import type { CardPart } from './card-settings';
import { CardStepsView } from './CardStepsView';
import { CardTag } from './CardTag';
import { CardTitle } from './CardTitle';
import { CardTrail } from './CardTrail';
import { useCardPress } from './use-card-press';

const BODY_PARTS: Readonly<Partial<Record<CardPart, ComponentType<CardPartProps>>>> = {
  tag: CardTag,
  title: CardTitle,
  trail: CardTrail,
  price: CardPriceView,
  text: (props) => <CardLine {...props} part="text" />,
  changes: CardChanges,
  facts: CardFacts,
  steps: CardStepsView,
  note: (props) => <CardLine {...props} part="note" />,
};

export type CardViewProps = { readonly card: AnswerCard };

export const CardView = memo(function CardView({ card }: CardViewProps) {
  const { settings, words, handlers } = useCardSurroundings();
  const frame = useRef<HTMLElement>(null);
  const titleId = useId();
  const pressing = useCardPress(card, handlers, words);
  const shows = (part: CardPart): boolean => settings.parts.includes(part);
  return (
    <article
      ref={frame}
      className="assistant-card"
      tabIndex={-1}
      aria-labelledby={shows('title') ? titleId : undefined}
      aria-label={shows('title') ? undefined : words.text(card.title)}
      aria-busy={pressing.state.working !== null || undefined}
      data-kind={card.kind}
      data-tone={card.tone ?? 'plain'}
      data-linked={cardLink(card.link) && shows('title') ? 'true' : undefined}
      data-pictured={card.picture && shows('picture') ? 'true' : undefined}
      data-testid={`card-${card.id}`}
    >
      {shows('picture') ? <CardPictureView card={card} titleId={titleId} /> : null}
      <div className="assistant-card-body">
        {settings.parts.map((part) => {
          const Part = BODY_PARTS[part];
          return Part ? <Part key={part} card={card} titleId={titleId} /> : null;
        })}
        {shows('actions') ? <CardActions card={card} frame={frame} pressing={pressing} /> : null}
      </div>
    </article>
  );
});
