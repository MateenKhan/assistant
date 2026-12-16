import type { Proposal } from '../../actions/action-types';
import { Icon } from '../../ui/Icon';
import type { ChangeCardsLabels } from './change-cards-settings';

type NoteList = { key: 'assumptions' | 'openQuestions'; items: readonly string[] };

export function ProposalNotes({ proposal, labels, testId }: { proposal: Proposal; labels: ChangeCardsLabels; testId: string }) {
  const lists: readonly NoteList[] = [
    { key: 'assumptions', items: proposal.assumptions },
    { key: 'openQuestions', items: proposal.openQuestions },
  ];
  return (
    <>
      {lists
        .filter((list) => list.items.length > 0)
        .map((list) => (
          <section key={list.key} className="assistant-change-notes" data-testid={`${testId}-${list.key}`}>
            <h4 className="assistant-change-notes-title">{labels[list.key]}</h4>
            <ul>
              {list.items.map((item, index) => (
                <li key={`${list.key}-${index}`}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      {proposal.understoodWithoutAI ? (
        <p className="assistant-change-fast" data-testid={`${testId}-without-ai`}>
          <Icon name="check" size={16} />
          <span>{labels.understoodWithoutAI}</span>
        </p>
      ) : null}
    </>
  );
}
