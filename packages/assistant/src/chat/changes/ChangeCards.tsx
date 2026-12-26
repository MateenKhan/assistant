import { useMemo, useRef } from 'react';
import type { Change, Proposal } from '../../actions/action-types';
import type { ApplySession } from '../../actions/apply-session';
import { useChatWords } from '../../chat-language/use-chat-words';
import { IconButton } from '../../ui/IconButton';
import { resolveChangeCardsSettings, type ChangeCardsLabels, type ChangeCardsSettingsInput } from './change-cards-settings';
import type { ChangeFocus, FailureNote } from './change-types';
import { ChangeRow, type RowAction } from './ChangeRow';
import { ProposalNotes } from './ProposalNotes';
import { useChangeFlow, type ChangeFlow } from './use-change-flow';
import { useNarrow } from './use-narrow';
import './changes.css';

export type ChangeCardsProps = {
  proposal: Proposal;
  session: ApplySession;
  settings?: ChangeCardsSettingsInput;
  onFocus?: ChangeFocus;
  'data-testid'?: string;
};

const ROW_ACTIONS: Readonly<Record<RowAction, (flow: ChangeFlow, id: string) => void>> = {
  approve: (flow, id) => flow.approve(id),
  dismiss: (flow, id) => flow.dismiss(id),
  undo: (flow, id) => flow.undo(id),
  keep: (flow) => flow.keep(),
};

function failureText(note: FailureNote, labels: ChangeCardsLabels): string {
  const parts = [labels.failure(note.failed.label, note.failed.reason)];
  if (note.rolledBack > 0) parts.push(labels.rolledBack(note.rolledBack));
  if (note.rollbackFailed > 0) parts.push(labels.rollbackFailed(note.rollbackFailed));
  return parts.join(' ');
}

const ignoreFocus: ChangeFocus = () => undefined;

export function ChangeCards({ proposal, session, settings, onFocus = ignoreFocus, 'data-testid': testId = 'changes' }: ChangeCardsProps) {
  const words = useChatWords();
  const resolved = useMemo(() => resolveChangeCardsSettings(settings, words), [settings, words]);
  const { labels } = resolved;
  const root = useRef<HTMLDivElement>(null);
  const narrow = useNarrow(root, resolved.layout, resolved.phoneMaxWidthPx);
  const flow = useChangeFlow(proposal, session, narrow && resolved.previewOnPhone, onFocus);
  const statuses = proposal.changes.map((change) => flow.status(change.id));
  const anyWaiting = statuses.some((status) => status === 'waiting' || status === 'failed');
  const anyApplied = statuses.some((status) => status === 'applied' || status === 'previewing');

  const blockedFor = (change: Change): string | undefined => {
    if (flow.busy) return labels.working;
    if (flow.previewing !== null && flow.previewing !== change.id) return labels.finishPreview;
    return undefined;
  };
  const allBlocked = (empty: boolean, emptyReason: string): string | undefined => {
    if (flow.busy) return labels.working;
    if (flow.previewing !== null) return labels.finishPreview;
    return empty ? emptyReason : undefined;
  };

  return (
    <div ref={root} className="assistant-changes" data-layout={narrow ? 'phone' : 'desktop'} data-testid={testId}>
      {proposal.changes.length > 0 ? (
        <ul className="assistant-change-list" aria-label={labels.list} data-testid={`${testId}-list`}>
          {proposal.changes.map((change, index) => (
            <ChangeRow
              key={change.id}
              change={change}
              status={statuses[index] ?? 'waiting'}
              labels={labels}
              blockedReason={blockedFor(change)}
              testId={testId}
              onAction={(action, id) => ROW_ACTIONS[action](flow, id)}
              onFocus={onFocus}
            />
          ))}
        </ul>
      ) : null}
      {flow.failure ? (
        <p className="assistant-change-failure" role="alert" data-testid={`${testId}-failure`}>
          {failureText(flow.failure, labels)}
        </p>
      ) : null}
      {proposal.changes.length > 0 ? (
        <div className="assistant-change-all">
          <IconButton
            icon="check"
            tone="accent"
            aria-label={labels.approveAll}
            data-testid={`${testId}-approve-all`}
            disabledReason={allBlocked(!anyWaiting, labels.nothingWaiting)}
            onPress={flow.approveAll}
          />
          <IconButton
            icon="undo"
            aria-label={labels.undoAll}
            data-testid={`${testId}-undo-all`}
            disabledReason={flow.busy ? labels.working : anyApplied ? undefined : labels.nothingApplied}
            onPress={flow.undoAll}
          />
        </div>
      ) : null}
      <ProposalNotes proposal={proposal} labels={labels} testId={testId} />
    </div>
  );
}
