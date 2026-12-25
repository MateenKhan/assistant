import type { Proposal } from '../../actions/action-types';
import './changes.css';

export type ReadOnlyChangesProps = {
  proposal: Proposal;
  note: string;
  listLabel: string;
  'data-testid'?: string;
};

export function ReadOnlyChanges({ proposal, note, listLabel, 'data-testid': testId = 'read-only-changes' }: ReadOnlyChangesProps) {
  return (
    <div className="assistant-changes assistant-changes-read-only" data-testid={testId}>
      <ul className="assistant-change-list" aria-label={listLabel} data-testid={`${testId}-list`}>
        {proposal.changes.map((change) => (
          <li key={change.id} className="assistant-read-only-change" data-testid={`${testId}-${change.id}`}>
            <span className="assistant-read-only-label">{change.label}</span>
            {change.before !== undefined || change.after !== undefined ? (
              <span className="assistant-read-only-values">
                {change.before !== undefined ? <span>{change.before}</span> : null}
                {change.before !== undefined && change.after !== undefined ? (
                  <>
                    {' '}
                    <span className="assistant-arrow">→</span>{' '}
                  </>
                ) : null}
                {change.after !== undefined ? <span>{change.after}</span> : null}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      <p className="assistant-read-only-note" data-testid={`${testId}-note`}>
        {note}
      </p>
    </div>
  );
}
