import type { ChatTransport } from '../browser/keys/chat-transport';
import type { ChatEvent } from '../chat-events';
import type { ActionRow, Change, JsonSchema, Proposal } from './action-types';
import { selectionAllows, type ChatSelection } from './selection';

type Field = { description: string } & (
  | { choices: Readonly<Record<string, string>> }
  | { numeric: true }
  | { literal: string; aliases?: Readonly<Record<string, string>> }
);

type Command = {
  name: string;
  description: string;
  template: string;
  fields: Readonly<Record<string, Field>>;
  requiresSelection?: boolean;
};

function schema(field: Field): JsonSchema {
  const description = field.description;
  if ('numeric' in field) return { type: 'number', description };
  if ('choices' in field) return { type: 'string', enum: Object.keys(field.choices), description };
  return { type: 'string', description, maxLength: 128 };
}

export function commandActions(commands: readonly Command[]) {
  const rows: ActionRow[] = commands.map(command => ({
    name: command.name, description: command.description,
    requiresSelection: command.requiresSelection,
    label: () => command.name,
    parameters: {
      type: 'object', required: Object.keys(command.fields), additionalProperties: false,
      properties: Object.fromEntries(Object.entries(command.fields).map(([key, field]) => [key, schema(field)])),
    },
  }));
  return { rows, commands };
}

function render(command: Command, change: Change, source: string): string | undefined {
  const values = new Map<string, string>();
  if (Object.keys(command.fields).length !== Object.keys(change.args).length) return;
  const numbers: number[] = [];
  for (const [key, field] of Object.entries(command.fields)) {
    const value = change.args[key];
    if ('numeric' in field) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return;
      numbers.push(value);
      values.set(key, String(value));
      continue;
    }
    if (typeof value !== 'string' || value.length > 128) return;
    const options = 'choices' in field ? field.choices : field.aliases;
    if (options && Object.hasOwn(options, value)) values.set(key, options[value]!);
    else if ('literal' in field && new RegExp('^(?:' + field.literal + ')$', 'u').test(value) && source.toLowerCase().includes(value.toLowerCase())) values.set(key, value);
    else return;
  }
  if (numbers.length) {
    const given = source.match(/[-+]?\d+(?:[.,]\d+)?/g) ?? [];
    if (given.length !== numbers.length || given.some((v, i) => Number(v.replace(',', '.')) !== numbers[i])) return;
  }
  return command.template.replace(/\{(\w+)\}/g, (_, key: string) => values.get(key) ?? '').replace(/\s+/g, ' ').trim();
}

type Review<Mark> = {
  commands: readonly Command[];
  turn: () => { chatId: string; valid: () => boolean } | null;
  snapshot: () => Mark;
  unchanged: (before: Mark, now: Mark) => boolean;
  available: () => boolean;
  selectionRef: () => string | null | undefined;
  parse: (command: string, chatId: string) => Proposal | null;
  accept: (event: Extract<ChatEvent, { type: 'proposal' }>) => ChatEvent;
};

// keep: Never pass a provider proposal to the UI directly. Rebuild it with the host's
// keep: normal validator after the stream completes, while the original target is still current.
export function reviewCommands<Mark>(transport: ChatTransport, config: Review<Mark>): ChatTransport {
  return {
    ...transport,
    async *send(messages, options) {
      const turn = config.turn();
      const latest = messages.at(-1);
      const before = turn && config.available() ? { mark: config.snapshot() } : null;
      const item: ChatSelection | undefined = options?.selection;
      let pending: Proposal | undefined;
      let rejected = false;
      for await (const event of transport.send(messages, options)) {
        if (event.type === 'proposal') {
          if (pending) rejected = true;
          pending = event.proposal;
          continue;
        }
        if (event.type === 'error' || event.type === 'refused') rejected = true;
        if (event.type === 'done' && pending && !rejected && !options?.signal?.aborted) {
          const change = pending.changes[0];
          const command = config.commands.find(row => row.name === change?.action);
          const eligible = command && change && pending.changes.length === 1 && !pending.openQuestions.length && !pending.assumptions.length
            && latest?.role === 'user' && !latest.files?.length && !latest.pages?.length && !options?.files?.length && !options?.summary
            && turn?.valid() && before && config.available() && config.unchanged(before.mark, config.snapshot())
            && (!command.requiresSelection || item)
            && (item ? item.ref === config.selectionRef() && selectionAllows(item, change.selection, change.action) : !change.selection);
          const text = eligible && render(command, change, latest.content);
          const checked = text && turn && config.parse(text, turn.chatId);
          if (checked) yield config.accept({ type: 'proposal', proposal: { ...checked, understoodWithoutAI: false } });
          else yield { type: 'refused', refusals: ['The request could not be verified for the current selection.'] };
          pending = undefined;
        }
        yield event;
      }
    },
  };
}
