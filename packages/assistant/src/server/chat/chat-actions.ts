import { bindSelection, type ChatSelection } from '../../actions/selection';
import type { ToolSet } from 'ai';
import { eventForCalls } from '../../actions/action-event';
import { resolveActionSettings } from '../../actions/action-rows';
import type { ActionRow, ActionSettings, ToolCall } from '../../actions/action-types';
import { renderActionsPrompt } from '../../actions/prompt-section';
import { actionToolSet } from '../../actions/tool-set';
import type { ChatEvent } from './events';

export { plainRefusal } from '../../actions/action-event';

export type ChatActions = {
  rows: readonly ActionRow[];
  settings?: Partial<ActionSettings>;
};

export type ResolvedChatActions = {
  selection?: ChatSelection;
  rows: readonly ActionRow[];
  settings: ActionSettings;
  tools: ToolSet;
  prompt: string;
};

export function resolveChatActions(actions: ChatActions | undefined): ResolvedChatActions | null {
  if (!actions) return null;
  const settings = resolveActionSettings(actions.settings);
  return {
    rows: actions.rows,
    settings,
    tools: actionToolSet(actions.rows, settings),
    prompt: renderActionsPrompt(actions.rows, settings),
  };
}

export function actionEvent(
  actions: ResolvedChatActions,
  calls: readonly ToolCall[],
  hostTools: ToolSet | undefined,
): ChatEvent | null {
  const mine = calls.filter((call) => !(hostTools && Object.hasOwn(hostTools, call.toolName)));
  const event = eventForCalls(actions.rows, actions.settings, mine);
  if (event?.type !== 'proposal' || !actions.selection) return event;
  const proposal = bindSelection(event.proposal, actions.selection);
  return proposal ? { type: 'proposal', proposal } : { type: 'refused', refusals: ['Action unavailable for this selection.'] };
}
