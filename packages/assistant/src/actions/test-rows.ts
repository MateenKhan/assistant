import type { ActionRow } from './action-types';

export const TEST_ROWS: ActionRow[] = [
  {
    name: 'set_width',
    description: 'Set the width of the selected cupboard.',
    parameters: {
      type: 'object',
      properties: {
        width: { type: 'number', minimum: 300, maximum: 2400, description: 'Width in millimetres.' },
        anchor: { type: 'string', enum: ['left', 'right'] },
      },
      required: ['width'],
    },
    label: (args) => `Width to ${String(args.width)} mm`,
    after: (args) => `${String(args.width)} mm`,
  },
  {
    name: 'add_shelf',
    description: 'Add shelves to the selected bay.',
    parameters: {
      type: 'object',
      properties: { count: { type: 'integer', minimum: 1, maximum: 12 } },
      required: ['count'],
    },
    label: (args) => `Add ${String(args.count)} shelves`,
  },
  {
    name: 'rename',
    description: 'Rename the selected cupboard.',
    parameters: { type: 'object', properties: { name: { type: 'string', minLength: 1 } }, required: ['name'] },
    label: (args) => `Rename to ${String(args.name)}`,
  },
];

export function testRow(name: string): ActionRow {
  const row = TEST_ROWS.find((candidate) => candidate.name === name);
  if (!row) throw new Error(`no test row ${name}`);
  return row;
}
