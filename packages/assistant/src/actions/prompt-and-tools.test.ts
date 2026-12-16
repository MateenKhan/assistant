import { describe, expect, it } from 'vitest';

import { ActionSetupError, resolveActionSettings } from './action-rows';
import type { ActionRow } from './action-types';
import { renderActionsPrompt } from './prompt-section';
import { TEST_ROWS, testRow } from './test-rows';
import { actionToolSet } from './tool-set';

const SETTINGS = resolveActionSettings();

function listedActions(prompt: string): string[] {
  return [...prompt.matchAll(/^- ([a-zA-Z][\w-]*): /gm)].map((match) => match[1] ?? '');
}

describe('the prompt section and the tool set come from the same rows', () => {
  it('lists every row in the prompt and nothing else', () => {
    const prompt = renderActionsPrompt(TEST_ROWS, SETTINGS);
    expect(listedActions(prompt)).toEqual(TEST_ROWS.map((row) => row.name));
    expect(prompt).toContain('- width (number, required, at least 300, at most 2400): Width in millimetres.');
    expect(prompt).toContain('- anchor (string, optional, one of "left", "right")');
    expect(prompt).toContain('- count (integer, required, at least 1, at most 12)');
    expect(prompt).toContain(`call ${SETTINGS.notesToolName} once`);
  });

  it('builds one tool per row plus the notes tool, and nothing else', () => {
    const tools = actionToolSet(TEST_ROWS, SETTINGS);
    expect(Object.keys(tools).sort()).toEqual([...TEST_ROWS.map((row) => row.name), SETTINGS.notesToolName].sort());
    expect(tools.set_width?.description).toBe(testRow('set_width').description);
  });

  it('hands the model the row schema unchanged', async () => {
    const tools = actionToolSet(TEST_ROWS, SETTINGS);
    const schema = (tools.add_shelf?.inputSchema as { jsonSchema: unknown }).jsonSchema;
    expect(await schema).toEqual(testRow('add_shelf').parameters);
  });

  it('refuses rows it could not enforce, naming each problem', () => {
    const rows: ActionRow[] = [
      ...TEST_ROWS,
      { ...testRow('set_width') },
      { name: SETTINGS.notesToolName, description: 'x', parameters: { type: 'object' }, label: () => 'x' },
      {
        name: 'odd',
        description: 'x',
        parameters: { type: 'object', properties: { a: { type: 'string', format: 'email' } as never } },
        label: () => 'x',
      },
    ];
    expect(() => renderActionsPrompt(rows, SETTINGS)).toThrow(ActionSetupError);
    expect(() => actionToolSet(rows, SETTINGS)).toThrow(/"set_width" is listed more than once/);
    expect(() => actionToolSet(rows, SETTINGS)).toThrow(/kept for assumptions/);
    expect(() => actionToolSet(rows, SETTINGS)).toThrow(/odd\.a: the keyword "format" is not supported/);
  });

  it('refuses a bad setting with its reason instead of changing it', () => {
    expect(() => resolveActionSettings({ notesToolName: 'has space' })).toThrow(/notesToolName must be a tool name/);
    expect(() => resolveActionSettings({ refuseUnknownArguments: 'yes' as never })).toThrow(/true or false/);
    expect(() => resolveActionSettings({ colour: 'red' } as never)).toThrow(/colour is not an action setting/);
  });
});
