import { checkActionRows, rowsByName } from './action-rows';
import type { ActionRow, ActionSettings, Proposal, Refusal, ToolCall } from './action-types';
import { readToolCalls, refuseChange } from './tool-calls';

export type ParseWithoutAI<Context> = (text: string, context: Context) => Proposal | null;

export type ModelReply = { toolCalls: readonly ToolCall[] };

export type AskModel<Context> = (text: string, context: Context) => Promise<ModelReply | null>;

export type RunResult =
  | { kind: 'proposal'; proposal: Proposal }
  | { kind: 'refused'; refusals: Refusal[]; understoodWithoutAI: boolean }
  | { kind: 'no-model'; label: string; reason: string };

export type RunRequest<Context> = {
  text: string;
  context: Context;
  rows: readonly ActionRow[];
  settings: ActionSettings;
  parseWithoutAI?: ParseWithoutAI<Context>;
  askModel?: AskModel<Context>;
};

function fastPathResult(rows: readonly ActionRow[], proposal: Proposal, settings: ActionSettings): RunResult {
  const byName = rowsByName(rows);
  const refusals = proposal.changes.flatMap((change) => refuseChange(byName, change.action, change.args, settings));
  if (refusals.length > 0) return { kind: 'refused', refusals, understoodWithoutAI: true };
  return { kind: 'proposal', proposal: { ...proposal, understoodWithoutAI: true } };
}

function noModel(settings: ActionSettings, reason: string): RunResult {
  return { kind: 'no-model', label: settings.noModelLabel, reason };
}

async function askSafely<Context>(ask: AskModel<Context>, text: string, context: Context): Promise<ModelReply | string> {
  try {
    return (await ask(text, context)) ?? 'The model gave no answer.';
  } catch (error) {
    return `The model call failed: ${error instanceof Error ? error.message : String(error)}`;
  }
}

export async function runActions<Context>(request: RunRequest<Context>): Promise<RunResult> {
  const { text, context, rows, settings, parseWithoutAI, askModel } = request;
  checkActionRows(rows, settings);
  const fast = parseWithoutAI ? parseWithoutAI(text, context) : null;
  if (fast) return fastPathResult(rows, fast, settings);
  if (!askModel) return noModel(settings, 'No model is set up.');
  const reply = await askSafely(askModel, text, context);
  if (typeof reply === 'string') return noModel(settings, reply);
  const read = readToolCalls(rows, reply.toolCalls, settings);
  return read.ok
    ? { kind: 'proposal', proposal: read.proposal }
    : { kind: 'refused', refusals: read.refusals, understoodWithoutAI: false };
}
