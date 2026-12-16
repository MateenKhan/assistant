import { ACTION_DEFAULTS, type ActionRow, type ActionSettings, type JsonSchema } from './action-types';
import { unsupportedKeywords } from './schema-check';

const NAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/;

export const NOTES_DESCRIPTION =
  'List what you had to assume to make these changes and what you would have asked the user. Call it once, even with empty lists.';

export const NOTES_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    assumptions: { type: 'array', items: { type: 'string' }, description: 'Each thing you assumed, one per item.' },
    openQuestions: { type: 'array', items: { type: 'string' }, description: 'Each question you would ask the user.' },
  },
  required: ['assumptions', 'openQuestions'],
  additionalProperties: false,
};

export class ActionSetupError extends Error {
  readonly problems: string[];

  constructor(problems: string[]) {
    super(`The actions cannot be used: ${problems.join('; ')}`);
    this.name = 'ActionSetupError';
    this.problems = problems;
  }
}

const SETTING_CHECKS: Readonly<Record<keyof ActionSettings, (value: unknown) => string | null>> = {
  notesToolName: (value) =>
    typeof value === 'string' && NAME_PATTERN.test(value) ? null : 'notesToolName must be a tool name of letters, digits, _ or -',
  refuseUnknownArguments: (value) => (typeof value === 'boolean' ? null : 'refuseUnknownArguments must be true or false'),
  promptHeading: (value) => (typeof value === 'string' && value.trim() !== '' ? null : 'promptHeading must be text'),
  noModelLabel: (value) => (typeof value === 'string' && value.trim() !== '' ? null : 'noModelLabel must be text'),
};

export function resolveActionSettings(overrides: Partial<ActionSettings> = {}): ActionSettings {
  const settings = { ...ACTION_DEFAULTS, ...overrides };
  const unknown = Object.keys(overrides)
    .filter((key) => !(key in SETTING_CHECKS))
    .map((key) => `${key} is not an action setting`);
  const problems = (Object.keys(SETTING_CHECKS) as (keyof ActionSettings)[])
    .map((key) => SETTING_CHECKS[key](settings[key]))
    .filter((problem): problem is string => problem !== null);
  if (unknown.length + problems.length > 0) throw new ActionSetupError([...unknown, ...problems]);
  return settings;
}

function rowProblems(row: ActionRow, settings: ActionSettings): string[] {
  const name = String(row.name);
  const problems: string[] = [];
  if (!NAME_PATTERN.test(name)) problems.push(`"${name}" is not a valid action name`);
  if (name === settings.notesToolName) problems.push(`"${name}" is the name kept for assumptions and open questions`);
  if (typeof row.description !== 'string' || row.description.trim() === '') problems.push(`"${name}" has no description`);
  if (typeof row.label !== 'function') problems.push(`"${name}" has no label function`);
  if (row.parameters?.type !== 'object') problems.push(`"${name}" parameters must be a JSON Schema of type object`);
  return [...problems, ...unsupportedKeywords(row.parameters ?? {}, name)];
}

export function checkActionRows(rows: readonly ActionRow[], settings: ActionSettings): void {
  const seen = new Set<string>();
  const duplicates = rows
    .filter((row) => (seen.has(row.name) ? true : (seen.add(row.name), false)))
    .map((row) => `"${row.name}" is listed more than once`);
  const problems = [...duplicates, ...rows.flatMap((row) => rowProblems(row, settings))];
  if (problems.length > 0) throw new ActionSetupError(problems);
}

export function rowsByName(rows: readonly ActionRow[]): ReadonlyMap<string, ActionRow> {
  return new Map(rows.map((row) => [row.name, row]));
}
