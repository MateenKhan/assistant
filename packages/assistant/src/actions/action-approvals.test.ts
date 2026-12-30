import { expect, it, vi } from 'vitest';
import { createApprovalSession } from './action-approvals';
import type { Proposal } from './action-types';
import { createConversationStore } from '../chat/panel/conversation-store';

const proposal: Proposal = {
  changes: [{ id: 'local', action: 'operation', label: 'Change', args: {} }],
  openQuestions: [], assumptions: [], understoodWithoutAI: true,
};

function setup() {
  const confirm = vi.fn();
  const session = createApprovalSession({
    rules: [
      { id: 'edit', label: 'Edit', level: 'auto' },
      { id: 'manage', label: 'Manage', level: 'full' },
      { id: 'erase', label: 'Erase', level: 'always' },
    ],
    resolve: (_, text) => ({ id: text, confirm }),
  });
  return { confirm, session };
}

it('requires explicit opt-in and never auto-approves unregistered or always-confirm actions', async () => {
  const { session, confirm } = setup();
  expect(session.ticket()).toBeUndefined();
  for (const mode of ['auto', 'full', 'custom'] as const) {
    session.choose(mode, ['manage', 'erase', 'unknown']);
    for (const action of ['erase', 'unknown', 'manage', 'edit']) {
      confirm.mockClear();
      await session.ticket()?.(proposal, action, new AbortController().signal);
      expect(confirm).toHaveBeenCalledTimes(Number(action === 'manage' ? mode !== 'auto' : action === 'edit' && mode !== 'custom'));
    }
  }
});

it('rejects ambiguity, batches, cancellation, replay and stale permissions', async () => {
  const { session, confirm } = setup();
  const control = new AbortController();
  session.choose('full');
  const old = session.ticket();
  session.choose('ask');
  session.choose('full');
  await old?.(proposal, 'edit', control.signal);
  for (const change of [{ assumptions: ['maybe'] }, { openQuestions: ['where?'] }, { changes: [...proposal.changes, ...proposal.changes] }]) {
    await session.ticket()?.({ ...proposal, ...change }, 'edit', control.signal);
  }
  const once = session.ticket();
  await once?.(proposal, 'edit', control.signal);
  await once?.(proposal, 'edit', control.signal);
  control.abort();
  await session.ticket()?.(proposal, 'edit', control.signal);
  expect(confirm).toHaveBeenCalledTimes(1);
});

it('only approves a fresh single successful turn, never retries, edited prompts or partial streams', async () => {
  const { session, confirm } = setup();
  session.choose('auto');
  for (const type of ['local', 'model', 'aborted', 'double', 'refused', 'incomplete'] as const) {
    confirm.mockClear();
    const store = createConversationStore({ async *send() {
      yield { type: 'proposal', proposal };
      if (type === 'double') yield { type: 'proposal', proposal };
      if (type === 'aborted') yield { type: 'error', code: 'aborted' };
      if (type === 'refused') yield { type: 'refused', refusals: ['Denied'] };
      if (type !== 'incomplete') yield { type: 'done' };
    } }, { parseWithoutAI: () => type === 'local' ? proposal : null });
    await store.getState().send({ text: 'edit', approval: session.ticket() });
    expect(confirm, type).toHaveBeenCalledTimes(Number(type === 'local' || type === 'model'));
    confirm.mockClear();
    await store.getState().retryLast();
    await store.getState().editQuestion(store.getState().messages[0]!.id, 'edit');
    expect(confirm).not.toHaveBeenCalled();
  }
});
