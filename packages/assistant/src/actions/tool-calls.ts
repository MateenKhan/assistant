import { NOTES_SCHEMA, checkActionRows, rowsByName } from './action-rows';
import type { ActionArgs, ActionRow, ActionSettings, Change, Proposal, Refusal, ToolCall } from './action-types';
import { checkArguments } from './schema-check';

export type ReadResult = { ok: true; proposal: Proposal } | { ok: false; refusals: Refusal[] };

type Notes = { assumptions: string[]; openQuestions: string[] };

function argumentRefusals(row: Pick<ActionRow, 'name' | 'parameters'>, input: unknown, settings: ActionSettings): Refusal[] {
  return checkArguments(row.parameters, input, settings).map((problem) => ({
    kind: 'invalid-arguments',
    action: row.name,
    field: problem.field,
    reason: problem.reason,
    value: problem.value,
  }));
}

function unknownAction(name: string): Refusal {
  return { kind: 'unknown-action', action: name, reason: `"${name}" is not an action this app offers` };
}

export function changeFor(row: ActionRow, args: ActionArgs, id: string): Change {
  const change: Change = { id, action: row.name, args, label: row.label(args) };
  if (row.before) change.before = row.before(args);
  if (row.after) change.after = row.after(args);
  return change;
}

export function refuseChange(
  rows: ReadonlyMap<string, ActionRow>,
  action: string,
  args: unknown,
  settings: ActionSettings,
): Refusal[] {
  const row = rows.get(action);
  return row ? argumentRefusals(row, args, settings) : [unknownAction(action)];
}

export function readToolCalls(rows: readonly ActionRow[], calls: readonly ToolCall[], settings: ActionSettings): ReadResult {
  checkActionRows(rows, settings);
  const byName = rowsByName(rows);
  const notesRow = { name: settings.notesToolName, parameters: NOTES_SCHEMA };
  const actionCalls = calls.filter((call) => call.toolName !== settings.notesToolName);
  const noteCalls = calls.filter((call) => call.toolName === settings.notesToolName);
  const refusals = [
    ...actionCalls.flatMap((call) => refuseChange(byName, call.toolName, call.input, settings)),
    ...noteCalls.flatMap((call) => argumentRefusals(notesRow, call.input, settings)),
  ];
  if (refusals.length > 0) return { ok: false, refusals };
  const notes = noteCalls.map((call) => call.input as Notes);
  return {
    ok: true,
    proposal: {
      changes: actionCalls.map((call, i) =>
        changeFor(byName.get(call.toolName) as ActionRow, call.input as ActionArgs, call.toolCallId ?? `change-${i + 1}`),
      ),
      assumptions: notes.flatMap((note) => note.assumptions),
      openQuestions: notes.flatMap((note) => note.openQuestions),
      understoodWithoutAI: false,
    },
  };
}
