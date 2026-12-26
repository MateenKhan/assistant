import type { ActionRow, ActionSettings, Proposal, Refusal, ToolCall } from './action-types';
import { readToolCalls } from './tool-calls';

export type ActionEvent = { type: 'proposal'; proposal: Proposal } | { type: 'refused'; refusals: string[] };

type RefusalWords = { [K in Refusal['kind']]: (refusal: Extract<Refusal, { kind: K }>) => string };

const REFUSAL_WORDS: RefusalWords = {
  'unknown-action': (refusal) => refusal.reason,
  'invalid-arguments': (refusal) =>
    refusal.field === '' ? `${refusal.action}: ${refusal.reason}` : `${refusal.action}: ${refusal.field} ${refusal.reason}`,
};

export function plainRefusal(refusal: Refusal): string {
  return (REFUSAL_WORDS[refusal.kind] as (value: Refusal) => string)(refusal);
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

function saysNothing(proposal: Proposal): boolean {
  return proposal.changes.length + proposal.assumptions.length + proposal.openQuestions.length === 0;
}

export function eventForCalls(rows: readonly ActionRow[], settings: ActionSettings, calls: readonly ToolCall[]): ActionEvent | null {
  const mine = uniqueCalls(calls);
  if (mine.length === 0) return null;
  const result = readToolCalls(rows, mine, settings);
  if (!result.ok) return { type: 'refused', refusals: result.refusals.map(plainRefusal) };
  return saysNothing(result.proposal) ? null : { type: 'proposal', proposal: result.proposal };
}
