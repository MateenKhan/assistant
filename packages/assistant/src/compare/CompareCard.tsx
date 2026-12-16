import { IconButton } from '../ui/IconButton';
import type { CompareLabels } from './compare-settings';
import type { CompareCardState } from './compare-state';

export type CompareCardProps = {
  card: CompareCardState;
  labels: CompareLabels;
  leader: boolean;
  kind: 'answer' | 'combined';
  onLead?: () => void;
  onUse: () => void;
};

function statusText(card: CompareCardState, labels: CompareLabels): string {
  const base = labels.status[card.status] ?? '';
  const detail = card.code ? labels.status[card.code] ?? card.code : '';
  return detail ? `${base}: ${detail}` : base;
}

export function CompareCard({ card, labels, leader, kind, onLead, onUse }: CompareCardProps) {
  const testId = kind === 'combined' ? 'compare-combined' : `compare-card-${card.id}`;
  const status = statusText(card, labels);
  return (
    <article className="assistant-compare-card" data-testid={testId} data-model={card.id} data-leader={leader} data-kind={kind} data-status={card.status}>
      <header className="assistant-compare-card-head">
        <span className="assistant-compare-card-name">{kind === 'combined' ? `${labels.combinedBy} ${card.label}` : card.label}</span>
        {card.credits !== null ? (
          <span className="assistant-compare-card-credits" data-testid={`${testId}-credits`}>
            {card.credits} {labels.credits}
          </span>
        ) : null}
        {onLead ? (
          <IconButton
            icon="crown"
            aria-label={leader ? labels.isLeader : labels.makeLeader}
            data-testid={`${testId}-crown`}
            pressed={leader}
            onPress={onLead}
          />
        ) : null}
        <IconButton
          icon="check"
          aria-label={labels.useAnswer}
          data-testid={`${testId}-use`}
          disabledReason={card.status === 'done' ? undefined : status || labels.status.waiting}
          onPress={onUse}
        />
      </header>
      {status ? (
        <p className="assistant-compare-card-status" data-testid={`${testId}-status`}>
          {status}
        </p>
      ) : null}
      <div className="assistant-compare-card-text" data-testid={`${testId}-text`}>
        {card.text}
      </div>
    </article>
  );
}
