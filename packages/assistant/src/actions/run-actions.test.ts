import { describe, expect, it, vi } from 'vitest';

import { resolveActionSettings } from './action-rows';
import type { Proposal } from './action-types';
import { runActions } from './run-actions';
import { TEST_ROWS } from './test-rows';

const SETTINGS = resolveActionSettings();

const FAST: Proposal = {
  changes: [{ id: 'f1', action: 'add_shelf', args: { count: 3 }, label: 'Add 3 shelves' }],
  assumptions: [],
  openQuestions: [],
  understoodWithoutAI: false,
};

describe('running a request', () => {
  it('tries the fast path first and never calls the model when it understands', async () => {
    const askModel = vi.fn(async () => ({ toolCalls: [] }));
    const parseWithoutAI = vi.fn(() => FAST);
    const result = await runActions({ text: 'add 3 shelves', context: { bay: 1 }, rows: TEST_ROWS, settings: SETTINGS, parseWithoutAI, askModel });
    expect(parseWithoutAI).toHaveBeenCalledWith('add 3 shelves', { bay: 1 });
    expect(askModel).not.toHaveBeenCalled();
    expect(result).toEqual({ kind: 'proposal', proposal: { ...FAST, understoodWithoutAI: true } });
  });

  it('asks the model when the fast path does not understand', async () => {
    const askModel = vi.fn(async () => ({ toolCalls: [{ toolName: 'add_shelf', input: { count: 2 } }] }));
    const result = await runActions({ text: 'more shelves', context: null, rows: TEST_ROWS, settings: SETTINGS, parseWithoutAI: () => null, askModel });
    expect(askModel).toHaveBeenCalledTimes(1);
    expect(result.kind === 'proposal' && result.proposal.understoodWithoutAI).toBe(false);
    expect(result.kind === 'proposal' && result.proposal.changes.map((c) => c.label)).toEqual(['Add 2 shelves']);
  });

  it('refuses a fast-path change the rows do not allow', async () => {
    const bad: Proposal = { ...FAST, changes: [{ id: 'x', action: 'paint', args: {}, label: 'Paint' }] };
    const result = await runActions({ text: 'paint', context: null, rows: TEST_ROWS, settings: SETTINGS, parseWithoutAI: () => bad });
    expect(result).toEqual({
      kind: 'refused',
      understoodWithoutAI: true,
      refusals: [{ kind: 'unknown-action', action: 'paint', reason: '"paint" is not an action this app offers' }],
    });
  });

  it('labels the result honestly when no model is set up, fails or gives no answer', async () => {
    const none = await runActions({ text: 'x', context: null, rows: TEST_ROWS, settings: SETTINGS });
    const failed = await runActions({
      text: 'x', context: null, rows: TEST_ROWS, settings: SETTINGS,
      askModel: async () => { throw new Error('network down'); },
    });
    const silent = await runActions({ text: 'x', context: null, rows: TEST_ROWS, settings: SETTINGS, askModel: async () => null });
    expect(none).toEqual({ kind: 'no-model', label: SETTINGS.noModelLabel, reason: 'No model is set up.' });
    expect(failed).toEqual({ kind: 'no-model', label: SETTINGS.noModelLabel, reason: 'The model call failed: network down' });
    expect(silent).toEqual({ kind: 'no-model', label: SETTINGS.noModelLabel, reason: 'The model gave no answer.' });
  });
});
