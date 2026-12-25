import type { Change } from '../../actions/action-types';
import { IconButton } from '../../ui/IconButton';
import type { IconName } from '../../ui/icon-paths';
import type { ChangeCardsLabels } from './change-cards-settings';
import type { DisplayStatus } from './change-types';

export type RowAction = 'approve' | 'dismiss' | 'undo' | 'keep';

type ButtonLook = { icon: IconName; tone: 'plain' | 'accent' | 'danger'; label: (labels: ChangeCardsLabels, text: string) => string };

const BUTTONS: Readonly<Record<RowAction, ButtonLook>> = {
  approve: { icon: 'check', tone: 'accent', label: (labels, text) => labels.approve(text) },
  keep: { icon: 'check', tone: 'accent', label: (labels, text) => labels.keep(text) },
  dismiss: { icon: 'close', tone: 'plain', label: (labels, text) => labels.dismiss(text) },
  undo: { icon: 'undo', tone: 'plain', label: (labels, text) => labels.undo(text) },
};

const ACTIONS_BY_STATUS: Readonly<Record<DisplayStatus, readonly RowAction[]>> = {
  waiting: ['approve', 'dismiss'],
  failed: ['approve', 'dismiss'],
  previewing: ['keep', 'undo'],
  applied: ['undo'],
  dismissed: [],
  undone: [],
};

export type ChangeRowProps = {
  change: Change;
  status: DisplayStatus;
  labels: ChangeCardsLabels;
  blockedReason: string | undefined;
  testId: string;
  onAction: (action: RowAction, id: string) => void;
  onFocus: (change: Change) => void;
};

export function ChangeRow({ change, status, labels, blockedReason, testId, onAction, onFocus }: ChangeRowProps) {
  const rowId = `${testId}-row-${change.id}`;
  const hasValues = change.before !== undefined || change.after !== undefined;
  return (
    <li className="assistant-change" data-status={status} data-testid={rowId} onFocus={() => onFocus(change)}>
      <div className="assistant-change-text">
        <span className="assistant-change-label" data-testid={`${rowId}-label`}>
          {change.label}
        </span>
        {hasValues ? (
          <span className="assistant-change-values" data-testid={`${rowId}-values`}>
            {change.before !== undefined ? <span className="assistant-change-before">{change.before}</span> : null}
            {change.before !== undefined && change.after !== undefined ? (
              <span aria-hidden="true">
                {' '}
                <span className="assistant-arrow">→</span>{' '}
              </span>
            ) : null}
            {change.after !== undefined ? <span className="assistant-change-after">{change.after}</span> : null}
          </span>
        ) : null}
        <span className="assistant-change-status" data-status={status} data-testid={`${rowId}-status`}>
          {labels[status]}
        </span>
      </div>
      <div className="assistant-change-buttons">
        {ACTIONS_BY_STATUS[status].map((action) => (
          <IconButton
            key={action}
            icon={BUTTONS[action].icon}
            tone={BUTTONS[action].tone}
            aria-label={BUTTONS[action].label(labels, change.label)}
            data-testid={`${testId}-${action}-${change.id}`}
            disabledReason={blockedReason}
            onPress={() => onAction(action, change.id)}
          />
        ))}
      </div>
    </li>
  );
}
