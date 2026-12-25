import type { CardTone } from '../card-data/answer-card';
import { Icon } from '../ui/Icon';
import type { IconName } from '../ui/icon-paths';
import { useCardSurroundings } from './card-context';
import type { CardPartProps } from './card-part';

const TONE_ICONS: Readonly<Record<Exclude<CardTone, 'plain'>, IconName>> = { good: 'check', waiting: 'warning', danger: 'warning' };

export function CardTag({ card }: CardPartProps) {
  const { words } = useCardSurroundings();
  const tone = card.tone ?? 'plain';
  if (card.tag === undefined && tone === 'plain') return null;
  return (
    <p className="assistant-card-tag" data-tone={tone} data-testid={`card-${card.id}-tag`}>
      {tone === 'plain' ? null : <Icon name={TONE_ICONS[tone]} size={14} />}
      <span>{card.tag === undefined ? words.say(`tone.${tone}`) : words.text(card.tag)}</span>
    </p>
  );
}
