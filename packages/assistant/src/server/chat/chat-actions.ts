import type { ToolSet } from 'ai';
import { resolveActionSettings } from '../../actions/action-rows';
import type { ActionRow, ActionSettings, Refusal, ToolCall } from '../../actions/action-types';
import { renderActionsPrompt } from '../../actions/prompt-section';
import { readToolCalls } from '../../actions/tool-calls';
import { actionToolSet } from '../../actions/tool-set';
import type { ChatEvent } from './events';

export type ChatActions = {
  rows: readonly ActionRow[];
  settings?: Partial<ActionSettings>;
};

export type ResolvedChatActions = {
  rows: readonly ActionRow[];
  settings: ActionSettings;
  tools: ToolSet;
  prompt: string;
};

type RefusalWords = { [K in Refusal['kind']]: (refusal: Extract<Refusal, { kind: K }>) => string };

const REFUSAL_WORDS: RefusalWords = {
  'unknown-action': (refusal) => refusal.reason,
  'invalid-arguments': (refusal) =>
    refusal.field === '' ? `${refusal.action}: ${refusal.reason}` : `${refusal.action}: ${refusal.field} ${refusal.reason}`,
};

export function plainRefusal(refusal: Refusal): string {
  return (REFUSAL_WORDS[refusal.kind] as (value: Refusal) => string)(refusal);
}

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

function uniqueCalls(calls: readonly ToolCall[]): ToolCall[] {
  const seen = new Set<string>();
  return calls.filter((call) => {
    if (call.toolCallId === undefined) return true;
    if (seen.has(call.toolCallId)) return false;
    seen.add(call.toolCallId);
    return true;
  });
}

export function actionEvent(
  actions: ResolvedChatActions,
  calls: readonly ToolCall[],
  hostTools: ToolSet | undefined,
): ChatEvent | null {
  const mine = uniqueCalls(calls.filter((call) => !(hostTools && Object.hasOwn(hostTools, call.toolName))));
  if (mine.length === 0) return null;
  const result = readToolCalls(actions.rows, mine, actions.settings);
  return result.ok ? { type: 'proposal', proposal: result.proposal } : { type: 'refused', refusals: result.refusals.map(plainRefusal) };
}
