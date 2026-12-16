import { jsonSchema, tool, type JSONSchema7, type Tool } from 'ai';

import { NOTES_DESCRIPTION, NOTES_SCHEMA, checkActionRows } from './action-rows';
import type { ActionRow, ActionSettings, JsonSchema } from './action-types';

function toolFor(description: string, parameters: JsonSchema): Tool {
  return tool({ description, inputSchema: jsonSchema(structuredClone(parameters) as JSONSchema7) });
}

export function actionToolSet(rows: readonly ActionRow[], settings: ActionSettings): Record<string, Tool> {
  checkActionRows(rows, settings);
  return Object.fromEntries([
    ...rows.map((row) => [row.name, toolFor(row.description, row.parameters)] as const),
    [settings.notesToolName, toolFor(NOTES_DESCRIPTION, NOTES_SCHEMA)] as const,
  ]);
}
