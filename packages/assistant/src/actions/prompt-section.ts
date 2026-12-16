import { NOTES_DESCRIPTION, checkActionRows } from './action-rows';
import type { ActionRow, ActionSettings, JsonSchema } from './action-types';

type Constraint = (schema: JsonSchema) => string | null;

const CONSTRAINTS: readonly Constraint[] = [
  (schema) => (schema.enum ? `one of ${schema.enum.map((option) => JSON.stringify(option)).join(', ')}` : null),
  (schema) => (schema.const !== undefined ? `exactly ${JSON.stringify(schema.const)}` : null),
  (schema) => (schema.minimum !== undefined ? `at least ${schema.minimum}` : null),
  (schema) => (schema.maximum !== undefined ? `at most ${schema.maximum}` : null),
  (schema) => (schema.exclusiveMinimum !== undefined ? `more than ${schema.exclusiveMinimum}` : null),
  (schema) => (schema.exclusiveMaximum !== undefined ? `less than ${schema.exclusiveMaximum}` : null),
  (schema) => (schema.multipleOf !== undefined ? `a multiple of ${schema.multipleOf}` : null),
  (schema) => (schema.minLength !== undefined ? `at least ${schema.minLength} characters` : null),
  (schema) => (schema.maxLength !== undefined ? `at most ${schema.maxLength} characters` : null),
  (schema) => (schema.pattern !== undefined ? `matching ${schema.pattern}` : null),
  (schema) => (schema.minItems !== undefined ? `at least ${schema.minItems} items` : null),
  (schema) => (schema.maxItems !== undefined ? `at most ${schema.maxItems} items` : null),
];

function typeWords(schema: JsonSchema): string {
  if (schema.type === undefined) return 'any';
  const types = typeof schema.type === 'string' ? [schema.type] : schema.type;
  const base = types.join(' or ');
  return schema.items?.type !== undefined && types.includes('array') ? `${base} of ${typeWords(schema.items)}` : base;
}

function parameterLines(schema: JsonSchema, depth: number): string[] {
  const required = new Set(schema.required ?? []);
  const indent = '  '.repeat(depth);
  return Object.entries(schema.properties ?? {}).flatMap(([key, child]) => {
    const facts = [typeWords(child), required.has(key) ? 'required' : 'optional'];
    const constraints = CONSTRAINTS.map((constraint) => constraint(child)).filter((text): text is string => text !== null);
    const description = child.description ? `: ${child.description}` : '';
    const line = `${indent}- ${key} (${[...facts, ...constraints].join(', ')})${description}`;
    return [line, ...parameterLines(child, depth + 1)];
  });
}

function actionLines(row: ActionRow): string[] {
  const parameters = parameterLines(row.parameters, 1);
  return [`- ${row.name}: ${row.description}`, ...(parameters.length > 0 ? parameters : ['  - no parameters'])];
}

export function renderActionsPrompt(rows: readonly ActionRow[], settings: ActionSettings): string {
  checkActionRows(rows, settings);
  return [
    `## ${settings.promptHeading}`,
    'You change the app only by calling the tools below, one call per change, in the order the changes should be applied.',
    'Use only these actions and only the parameters listed. Never invent an action or a parameter.',
    'Give every value exactly as the user asked; do not round or adjust it to fit a limit.',
    `Also call ${settings.notesToolName} once: ${NOTES_DESCRIPTION}`,
    '',
    ...rows.flatMap(actionLines),
  ].join('\n');
}
