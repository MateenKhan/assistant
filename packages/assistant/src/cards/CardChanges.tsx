import { useCardSurroundings } from './card-context';
import type { CardPartProps } from './card-part';

export function CardChanges({ card }: CardPartProps) {
  const { words } = useCardSurroundings();
  if (!card.changes || card.changes.length === 0) return null;
  return (
    <dl className="assistant-card-changes" data-testid={`card-${card.id}-changes`}>
      {card.changes.map((change, index) => (
        <div key={index} className="assistant-card-change">
          <dt>{words.text(change.label)}</dt>
          {change.before === undefined ? null : (
            <dd>
              <del aria-label={`${words.say('card.before')}: ${words.text(change.before)}`}>{words.text(change.before)}</del>
            </dd>
          )}
          <dd>
            <ins aria-label={`${words.say('card.after')}: ${words.text(change.after)}`}>{words.text(change.after)}</ins>
          </dd>
        </div>
      ))}
    </dl>
  );
}
