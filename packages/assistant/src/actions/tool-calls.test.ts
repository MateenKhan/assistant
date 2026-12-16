import { describe, expect, it } from 'vitest';

import { resolveActionSettings } from './action-rows';
import { readToolCalls } from './tool-calls';
import { TEST_ROWS } from './test-rows';

const SETTINGS = resolveActionSettings();

describe('reading the model tool calls', () => {
  it('turns valid calls into a proposal in order, with labels, assumptions and open questions', () => {
    const result = readToolCalls(
      TEST_ROWS,
      [
        { toolCallId: 'a', toolName: 'set_width', input: { width: 900, anchor: 'left' } },
        { toolName: SETTINGS.notesToolName, input: { assumptions: ['the left cupboard'], openQuestions: ['Doors too?'] } },
        { toolCallId: 'b', toolName: 'add_shelf', input: { count: 2 } },
      ],
      SETTINGS,
    );
    expect(result).toEqual({
      ok: true,
      proposal: {
        changes: [
          { id: 'a', action: 'set_width', args: { width: 900, anchor: 'left' }, label: 'Width to 900 mm', after: '900 mm' },
          { id: 'b', action: 'add_shelf', args: { count: 2 }, label: 'Add 2 shelves' },
        ],
        assumptions: ['the left cupboard'],
        openQuestions: ['Doors too?'],
        understoodWithoutAI: false,
      },
    });
  });

  it('refuses an unknown action by its name and never maps it to a near match', () => {
    const result = readToolCalls(TEST_ROWS, [{ toolName: 'setWidth', input: { width: 900 } }], SETTINGS);
    expect(result).toEqual({
      ok: false,
      refusals: [{ kind: 'unknown-action', action: 'setWidth', reason: '"setWidth" is not an action this app offers' }],
    });
  });

  it('refuses a wrong type with the field and leaves the value as given', () => {
    const input = { width: '900' };
    const result = readToolCalls(TEST_ROWS, [{ toolName: 'set_width', input }], SETTINGS);
    expect(result).toEqual({
      ok: false,
      refusals: [
        {
          kind: 'invalid-arguments',
          action: 'set_width',
          field: 'width',
          reason: 'must be a number, got a string',
          value: '900',
        },
      ],
    });
    expect(input).toEqual({ width: '900' });
  });

  it('refuses an out-of-range number with the field and never clamps it', () => {
    const input = { width: 5000 };
    const result = readToolCalls(TEST_ROWS, [{ toolName: 'set_width', input }], SETTINGS);
    expect(result).toEqual({
      ok: false,
      refusals: [
        { kind: 'invalid-arguments', action: 'set_width', field: 'width', reason: 'must be at most 2400', value: 5000 },
      ],
    });
    expect(input.width).toBe(5000);
  });

  it('refuses a missing required field, an enum miss, a non-integer and an unknown parameter', () => {
    const result = readToolCalls(
      TEST_ROWS,
      [
        { toolName: 'set_width', input: { anchor: 'middle', depth: 600 } },
        { toolName: 'add_shelf', input: { count: 1.5 } },
      ],
      SETTINGS,
    );
    expect(result.ok).toBe(false);
    const fields = result.ok ? [] : result.refusals.map((r) => (r.kind === 'invalid-arguments' ? `${r.field}: ${r.reason}` : ''));
    expect(fields).toEqual([
      'anchor: must be one of "left", "right"',
      'width: is required',
      'depth: is not a parameter of this action',
      'count: must be an integer, got a number',
    ]);
  });

  it('allows extra parameters only when the setting says so', () => {
    const open = resolveActionSettings({ refuseUnknownArguments: false });
    const result = readToolCalls(TEST_ROWS, [{ toolName: 'set_width', input: { width: 900, depth: 600 } }], open);
    expect(result.ok).toBe(true);
  });

  it('refuses malformed notes instead of dropping them', () => {
    const result = readToolCalls(TEST_ROWS, [{ toolName: SETTINGS.notesToolName, input: { assumptions: 'one' } }], SETTINGS);
    expect(result.ok).toBe(false);
    const fields = result.ok ? [] : result.refusals.map((r) => (r.kind === 'invalid-arguments' ? r.field : r.action));
    expect(fields).toEqual(['assumptions', 'openQuestions']);
  });
});
