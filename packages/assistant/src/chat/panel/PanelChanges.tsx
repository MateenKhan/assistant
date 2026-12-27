import { useChatWords } from '../../chat-language/use-chat-words';
import { selectionAllows, type ChatSelection } from '../../actions/selection';
import { useCallback, useMemo, useRef, type ReactNode } from 'react';
import { createApplySession, type ActionHost, type ApplySession } from '../../actions/apply-session';
import type { ChangeCardsSettingsInput } from '../changes/change-cards-settings';
import type { ChangeFocus } from '../changes/change-types';
import { ChangesMessage } from '../changes/ChangesMessage';
import { ReadOnlyChanges } from '../changes/ReadOnlyChanges';
import type { PanelMessage } from './conversation-store';
import type { PanelLabels } from './panel-settings';

export type RenderChanges = (message: PanelMessage) => ReactNode;

export type PanelChangesInput = {
  selection?: ChatSelection;
  actionHost?: ActionHost;
  onFocusChange?: ChangeFocus;
  changeCards?: ChangeCardsSettingsInput;
  labels: PanelLabels;
};

export function usePanelChanges({ selection, actionHost, onFocusChange, changeCards, labels }: PanelChangesInput): RenderChanges {
  const words = useChatWords();
  const current = useRef(selection);
  current.current = selection;
  const sessions = useMemo(() => new Map<string, ApplySession>(), [actionHost]);
  return useCallback(
    (message: PanelMessage) => {
      const proposal = message.proposal;
      if (!proposal) return null;
      if (!actionHost) {
        return (
          <ReadOnlyChanges proposal={proposal} note={labels.readOnlyNote} listLabel={labels.changeList} data-testid={`changes-${message.id}`} />
        );
      }
      const session = sessions.get(message.id) ?? createApplySession(proposal, {
        apply(change) {
          if (change.selection && !selectionAllows(change.selection, current.current, change.action)) {
            throw new Error(words.say('provider.changed'));
          }
          return actionHost.apply(change);
        },
        undo: (token) => actionHost.undo(token),
      });
      sessions.set(message.id, session);
      return (
        <ChangesMessage message={{ id: message.id, text: '', changes: { proposal, session, settings: changeCards, onFocus: onFocusChange } }} />
      );
    },
    [actionHost, onFocusChange, changeCards, labels, sessions],
  );
}
