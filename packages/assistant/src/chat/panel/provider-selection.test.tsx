import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { createConversationStore } from './conversation-store';
import { AssistantPanel } from './AssistantPanel';
import { AnswerActions } from '../messages/AnswerActions';
import { createServerTransport } from '../../browser/transport/server-transport';
import { parseChatBody } from '../../server/chat/body';
import { bindSelection, readSelection, selectedRows, selectionAllows } from '../../actions/selection';
import { planHeaders, providerLimits } from '../../provider-usage';
import type { ActionRow, Proposal } from '../../actions/action-types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const item = { ref: 'wall-2', kind: 'wall', name: 'West wall', actions: ['paint'], revision: '2' };
const proposal: Proposal = {
  changes: [{ id: 'change', action: 'paint', label: 'Paint', args: {} }],
  openQuestions: [], assumptions: [], understoodWithoutAI: false,
};

it('binds the actions to the original target and rejects unlisted actions or a changed selection', () => {
  const row: ActionRow = { name: 'paint', description: 'Paint', parameters: { type: 'object' }, label: () => 'Paint', requiresSelection: true };
  const rows = [row, { ...row, name: 'resize' }];
  expect(selectedRows(rows)).toEqual([]);
  expect(selectedRows(rows, item)).toEqual([row]);
  expect(bindSelection(proposal, item)?.changes[0]?.selection).toEqual(item);
  expect(bindSelection(proposal, { ...item, actions: [] })).toBeNull();
  expect(selectionAllows(item, { ...item, ref: 'wall-3' }, 'paint')).toBe(false);
  expect(selectionAllows(item, { ...item, revision: '3' }, 'paint')).toBe(false);
  expect(selectionAllows(item, undefined, 'paint')).toBe(false);
  expect(readSelection({ ...item, actions: [false] })).toBeUndefined();
});

it('snapshots the selection for each send without attaching it to the next question', async () => {
  const seen: unknown[] = [];
  const store = createConversationStore({ async *send(_, options) {
    seen.push(options?.selection);
    yield { type: 'model', provider: 'google', model: 'flash' };
    yield { type: 'usage', inputTokens: 21, outputTokens: 4 };
    yield { type: 'proposal', proposal };
    yield { type: 'done' };
  } });
  const target = { ...item };
  const result = store.getState().send({ text: 'paint it', selection: target });
  target.ref = 'wall-3';
  await result;
  expect(store.getState().messages.at(-1)?.proposal?.changes[0]?.selection).toEqual(item);
  expect(store.getState().usage?.inputTokens).toBe(21);
  await store.getState().send({ text: 'another question' });
  expect(seen).toEqual([item, undefined]);
});

it('carries the typed reference through the server transport, rejecting invalid selections', async () => {
  let wire: unknown;
  const transport = createServerTransport({ url: '/chat', fetch: async (_, init) => {
    wire = JSON.parse(String(init?.body));
    return new Response('data: {"type":"done"}\n\n');
  } });
  for await (const _ of transport.send([{ role: 'user', content: 'paint' }], { selection: item })) continue;
  expect(parseChatBody(wire, 2)?.selection).toEqual(item);
  expect(parseChatBody({ ...(wire as object), selection: { ...item, ref: '' } }, 2)).toBeNull();
});

it('reads provider-specific reset windows and excludes unrelated headers', () => {
  expect(providerLimits({ 'X-RateLimit-Remaining-Tokens': '25', 'x-ratelimit-limit-tokens': '100', 'x-ratelimit-reset-tokens': '1m2s' }, 0))
    .toEqual([{ label: 'tokens', usedPercent: 75, remaining: 25, limit: 100, resetsAt: 62000 }]);
  expect(providerLimits({ 'anthropic-ratelimit-requests-remaining': '2', 'anthropic-ratelimit-requests-reset': '2027-01-02T00:00:00Z' })[0]?.resetsAt)
    .toBe(Date.parse('2027-01-02T00:00:00Z'));
  const safe = planHeaders(new Headers({ 'x-codex-primary-used-percent': '18', 'x-codex-primary-window-minutes': '300',
    'x-codex-primary-reset-at': '2000000000', 'x-private': 'secret' }));
  expect(safe.has('x-private')).toBe(false);
  expect(providerLimits(Object.fromEntries(safe))).toEqual([{ label: '5h', usedPercent: 18, resetsAt: 2000000000000 }]);
  expect(providerLimits({})).toEqual([]);
});

it('delivers only the rated turn, retries a downvote once and honours withdrawal', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const onResponseFeedback = vi.fn();
  let calls = 0;
  try {
    await act(async () => root.render(<AssistantPanel
      transport={{ async *send() {
        calls++;
        yield { type: 'text', delta: 'A fresh answer' };
        yield { type: 'done' };
      } }}
      window={{ settings: { emptyChat: false }, retryOnDownvote: true, feedbackReasons: ['Wrong item'], onResponseFeedback }}
      parseWithoutAI={() => proposal}
      renderMessages={({ messages, ask, actions }) => {
        const first = messages[1];
        return first ? <AnswerActions feedbackOnly message={{ ...first, text: first.content }} actions={actions} /> :
          <button id="ask" onClick={() => ask('paint it')}>Ask</button>;
      }}
    />));
    const click = (selector: string) => act(async () => host.querySelector<HTMLButtonElement>(selector)!.click());
    await click('#ask');
    await click('[data-testid="message-helpful"]');
    expect(calls).toBe(0);
    expect(onResponseFeedback).toHaveBeenCalledWith(expect.objectContaining({
      request: 'paint it', response: 'Paint', source: 'local', helpful: true,
    }));
    await click('[data-testid="message-not-helpful"]');
    expect(calls).toBe(1);
    const reasons = host.querySelector<HTMLSelectElement>('[data-testid="message-feedback-reason"]')!;
    reasons.value = 'Wrong item';
    await act(async () => { reasons.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(onResponseFeedback).toHaveBeenLastCalledWith(expect.objectContaining({ helpful: false, reason: 'Wrong item' }));
    await click('[data-testid="message-not-helpful"]');
    expect(onResponseFeedback).toHaveBeenLastCalledWith(expect.objectContaining({ helpful: null }));
    expect(calls).toBe(1);
  } finally {
    act(() => root.unmount());
    host.remove();
  }
});

it('renders a removable chip and the model picker inside the input and keeps the account private', () => {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const clear = vi.fn();
  const choose = vi.fn();
  const logout = vi.fn();
  try {
    act(() => root.render(<AssistantPanel transport={{ async *send() { yield { type: 'done' }; } }} renderMessages={() => null}
      selection={{ item, onClear: clear }} providerControl={{ provider: 'chatgpt-plan', model: 'a',
        models: [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }], onModelChange: choose,
        account: { name: 'alex.person@example.test', onSignOut: logout } }} />));
    const box = host.querySelector('.assistant-composer-box')!;
    expect(box.textContent).toContain('West wall');
    expect(box.textContent).toContain('AP');
    expect(box.textContent).not.toContain('@example');
    const picker = box.querySelector('select')!;
    act(() => { picker.value = 'b'; picker.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(choose).toHaveBeenCalledWith('b');
    act(() => box.querySelector<HTMLButtonElement>('[data-testid$="-selection-remove"]')!.click());
    expect(clear).toHaveBeenCalledWith(item);
    act(() => box.querySelector<HTMLButtonElement>('[data-testid$="-provider-usage"]')!.click());
    act(() => box.querySelector<HTMLButtonElement>('.assistant-provider-details button')!.click());
    expect(logout).toHaveBeenCalledOnce();
  } finally {
    act(() => root.unmount());
    host.remove();
  }
});
