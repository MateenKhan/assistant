import { describe, expect, it } from 'vitest';

import type { Change, Proposal } from './action-types';
import { createApplySession, type ActionHost } from './apply-session';

function proposalOf(ids: string[]): Proposal {
  return {
    changes: ids.map((id) => ({ id, action: 'set', args: { id }, label: `Change ${id}` })),
    assumptions: [],
    openQuestions: [],
    understoodWithoutAI: false,
  };
}

function recordingHost(failOn: string | null = null): ActionHost & { log: string[] } {
  const log: string[] = [];
  return {
    log,
    apply: async (change: Change) => {
      if (change.id === failOn) throw new Error(`cannot apply ${change.id}`);
      log.push(`apply ${change.id}`);
      return `token-${change.id}`;
    },
    undo: async (token) => {
      log.push(`undo ${String(token)}`);
    },
  };
}

describe('applying a proposal', () => {
  it('applies every change in order', async () => {
    const host = recordingHost();
    const session = createApplySession(proposalOf(['a', 'b', 'c']), host);
    const result = await session.applyAll();
    expect(result).toEqual({ ok: true, applied: ['a', 'b', 'c'], undone: [], failed: null, refused: null, rollbackFailures: [] });
    expect(host.log).toEqual(['apply a', 'apply b', 'apply c']);
  });

  it('approves one, dismisses one, and apply-all then skips both', async () => {
    const host = recordingHost();
    const session = createApplySession(proposalOf(['a', 'b', 'c']), host);
    expect((await session.approve('b')).applied).toEqual(['b']);
    expect(session.dismiss('c').ok).toBe(true);
    expect((await session.applyAll()).applied).toEqual(['a']);
    expect(session.statuses()).toEqual({ a: 'applied', b: 'applied', c: 'dismissed' });
    expect(host.log).toEqual(['apply b', 'apply a']);
  });

  it('refuses to approve or dismiss a change twice, or one that does not exist, with the reason', async () => {
    const session = createApplySession(proposalOf(['a']), recordingHost());
    await session.approve('a');
    expect((await session.approve('a')).refused).toBe('Change "a" is applied, not pending.');
    expect(session.dismiss('a').refused).toBe('Change "a" is applied, not pending.');
    expect((await session.undo('zz')).refused).toBe('There is no change "zz" in this proposal.');
  });

  it('undoes one change with its own token', async () => {
    const host = recordingHost();
    const session = createApplySession(proposalOf(['a', 'b']), host);
    await session.applyAll();
    const result = await session.undo('a');
    expect(result.undone).toEqual(['a']);
    expect(host.log.at(-1)).toBe('undo token-a');
    expect(session.statuses()).toEqual({ a: 'undone', b: 'applied' });
  });

  it('undoes all applied changes, newest first', async () => {
    const host = recordingHost();
    const session = createApplySession(proposalOf(['a', 'b', 'c']), host);
    await session.applyAll();
    const result = await session.undoAll();
    expect(result.undone).toEqual(['c', 'b', 'a']);
    expect(host.log.slice(3)).toEqual(['undo token-c', 'undo token-b', 'undo token-a']);
  });

  it('stops at a failed apply, names it, and rolls back the ones already applied', async () => {
    const host = recordingHost('c');
    const session = createApplySession(proposalOf(['a', 'b', 'c', 'd']), host);
    const result = await session.applyAll();
    expect(result).toEqual({
      ok: false,
      applied: [],
      undone: ['b', 'a'],
      failed: { id: 'c', action: 'set', label: 'Change c', reason: 'cannot apply c' },
      refused: null,
      rollbackFailures: [],
    });
    expect(host.log).toEqual(['apply a', 'apply b', 'undo token-b', 'undo token-a']);
    expect(session.statuses()).toEqual({ a: 'pending', b: 'pending', c: 'pending', d: 'pending' });
  });

  it('reports an undo that fails during rollback instead of hiding it', async () => {
    const host = recordingHost('b');
    host.undo = async () => {
      throw new Error('undo broke');
    };
    const session = createApplySession(proposalOf(['a', 'b']), host);
    const result = await session.applyAll();
    expect(result.rollbackFailures).toEqual([{ id: 'a', action: 'set', label: 'Change a', reason: 'undo broke' }]);
    expect(session.status('a')).toBe('applied');
  });
});
