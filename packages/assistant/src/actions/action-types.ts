import type { ChatSelection } from './selection';

export type JsonType = 'string' | 'number' | 'integer' | 'boolean' | 'object' | 'array' | 'null';

export type JsonSchema = {
  type?: JsonType | readonly JsonType[];
  description?: string;
  title?: string;
  default?: unknown;
  examples?: readonly unknown[];
  enum?: readonly unknown[];
  const?: unknown;
  properties?: Readonly<Record<string, JsonSchema>>;
  required?: readonly string[];
  additionalProperties?: boolean;
  items?: JsonSchema;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  multipleOf?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  minItems?: number;
  maxItems?: number;
};

export type ActionArgs = Record<string, unknown>;

export type ActionRow = {
  /* keep: Omit this action until the host attaches an item that allows it. */
  requiresSelection?: boolean;
  name: string;
  description: string;
  parameters: JsonSchema;
  label: (args: ActionArgs) => string;
  before?: (args: ActionArgs) => string;
  after?: (args: ActionArgs) => string;
};

export type Change = {
  selection?: ChatSelection;
  id: string;
  action: string;
  args: ActionArgs;
  label: string;
  before?: string;
  after?: string;
};

export type Proposal = {
  changes: Change[];
  assumptions: string[];
  openQuestions: string[];
  understoodWithoutAI: boolean;
};

export type ToolCall = {
  toolCallId?: string;
  toolName: string;
  input: unknown;
};

export type Refusal =
  | { kind: 'unknown-action'; action: string; reason: string }
  | { kind: 'invalid-arguments'; action: string; field: string; reason: string; value: unknown };

export type ActionSettings = {
  notesToolName: string;
  refuseUnknownArguments: boolean;
  promptHeading: string;
  noModelLabel: string;
};

export const ACTION_DEFAULTS: Readonly<ActionSettings> = {
  notesToolName: 'note_assumptions',
  refuseUnknownArguments: true,
  promptHeading: 'Actions',
  noModelLabel: 'No model answered, so nothing was understood or changed.',
};
