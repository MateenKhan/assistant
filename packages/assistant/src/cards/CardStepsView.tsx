import type { CardDevice, CardSteps } from '../card-data/answer-card';
import type { Text } from '../language/language-file';
import { Icon } from '../ui/Icon';
import { useCardSurroundings } from './card-context';
import type { CardPartProps } from './card-part';

export function stepsFor(steps: CardSteps | undefined, device: CardDevice): readonly Text[] {
  if (!steps) return [];
  return 'desktop' in steps ? steps[device] : steps;
}

export function CardStepsView({ card }: CardPartProps) {
  const { settings, words, device } = useCardSurroundings();
  const steps = stepsFor(card.steps, device);
  if (steps.length === 0) return null;
  const list = (
    <ol className="assistant-card-steps" data-testid={`card-${card.id}-steps`}>
      {steps.map((step, index) => (
        <li key={index}>
          <span>{words.text(step)}</span>
        </li>
      ))}
    </ol>
  );
  if (settings.steps === 'open') return list;
  return (
    <details className="assistant-card-fold">
      <summary data-testid={`card-${card.id}-fold`}>
        <span>{words.count('card.steps', steps.length)}</span>
        <Icon name="chevron" size={16} />
      </summary>
      {list}
    </details>
  );
}
