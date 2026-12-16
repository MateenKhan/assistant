import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Change, Proposal } from '../../actions/action-types';
import { createApplySession, type ActionHost } from '../../actions/apply-session';
import { MessageList } from '../messages/MessageList';
import { ChangeCards } from './ChangeCards';
import type { ChangeLayout } from './change-cards-settings';

let host: HTMLDivElement;
let root: Root;

const CHANGES: Change[] = [
  { id: 'width', action: 'set_width', args: { mm: 2400 }, label: 'Width', before: '1800 mm', after: '2400 mm' },
  { id: 'doors', action: 'set_doors', args: { count: 3 }, label: 'Doors', before: '2', after: '3' },
  { id: 'drawers', action: 'set_drawers', args: { count: 4 }, label: 'Drawers', before: '2', after: '4' },
];

function proposalOf(fields: Partial<Proposal> = {}): Proposal {
  return { changes: CHANGES, assumptions: [], openQuestions: [], understoodWithoutAI: false, ...fields };
}

function fakeHost(failOn?: string): ActionHost & { apply: ReturnType<typeof vi.fn>; undo: ReturnType<typeof vi.fn> } {
  return {
    apply: vi.fn(async (change: Change) => {
      if (change.id === failOn) throw new Error('the drawers do not fit');
      return `token-${change.id}`;
    }),
    undo: vi.fn(async () => undefined),
  };
}

const find = (id: string): HTMLElement => {
  const element = host.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!element) throw new Error(`No element with data-testid "${id}"`);
  return element;
};

const statusOf = (id: string): string | null => find(`changes-row-${id}-status`).getAttribute('data-status');

async function press(id: string): Promise<void> {
  await act(async () => {
    find(id).click();
  });
}

function render(proposal: Proposal, actionHost: ActionHost, layout: ChangeLayout = 'desktop', previewOnPhone = true): void {
  const session = createApplySession(proposal, actionHost);
  act(() => root.render(<ChangeCards proposal={proposal} session={session} settings={{ layout, previewOnPhone }} />));
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('change cards', () => {
  it('approving one applies only that change through the host', async () => {
    const actionHost = fakeHost();
    render(proposalOf(), actionHost);
    await press('changes-approve-doors');
    expect(actionHost.apply).toHaveBeenCalledTimes(1);
    expect(actionHost.apply.mock.calls[0]?.[0]).toMatchObject({ id: 'doors' });
    expect(statusOf('doors')).toBe('applied');
    expect(statusOf('width')).toBe('waiting');
    expect(find('changes-row-width-values').textContent).toContain('1800 mm');
    expect(find('changes-row-width-values').textContent).toContain('2400 mm');
  });

  it('dismissing never calls apply', async () => {
    const actionHost = fakeHost();
    render(proposalOf(), actionHost);
    await press('changes-dismiss-width');
    expect(actionHost.apply).not.toHaveBeenCalled();
    expect(statusOf('width')).toBe('dismissed');
  });

  it('undoing one calls undo with its own token', async () => {
    const actionHost = fakeHost();
    render(proposalOf(), actionHost);
    await press('changes-approve-width');
    await press('changes-approve-doors');
    await press('changes-undo-width');
    expect(actionHost.undo).toHaveBeenCalledTimes(1);
    expect(actionHost.undo).toHaveBeenCalledWith('token-width');
    expect(statusOf('width')).toBe('undone');
    expect(statusOf('doors')).toBe('applied');
  });

  it('approve all with a failure on the third rolls back the first two and marks the third failed', async () => {
    const actionHost = fakeHost('drawers');
    render(proposalOf(), actionHost);
    await press('changes-approve-all');
    expect(actionHost.apply).toHaveBeenCalledTimes(3);
    expect(actionHost.undo.mock.calls.map((call) => call[0])).toEqual(['token-doors', 'token-width']);
    expect(statusOf('drawers')).toBe('failed');
    expect(statusOf('width')).toBe('waiting');
    expect(statusOf('doors')).toBe('waiting');
    const failure = find('changes-failure').textContent ?? '';
    expect(failure).toContain('Drawers');
    expect(failure).toContain('the drawers do not fit');
    expect(failure).toContain('The 2 earlier changes were rolled back.');
  });

  it('undo all puts every applied change back', async () => {
    const actionHost = fakeHost();
    render(proposalOf(), actionHost);
    await press('changes-approve-all');
    expect(CHANGES.map((change) => statusOf(change.id))).toEqual(['applied', 'applied', 'applied']);
    await press('changes-undo-all');
    expect(actionHost.undo).toHaveBeenCalledTimes(3);
    expect(CHANGES.map((change) => statusOf(change.id))).toEqual(['undone', 'undone', 'undone']);
  });

  it('lists assumptions and open questions, and marks a proposal understood without AI', () => {
    render(
      proposalOf({ assumptions: ['The wardrobe stands on the floor'], openQuestions: ['Should the drawers be inside the doors?'], understoodWithoutAI: true }),
      fakeHost(),
    );
    expect(find('changes-assumptions').textContent).toContain('The wardrobe stands on the floor');
    expect(find('changes-openQuestions').textContent).toContain('Should the drawers be inside the doors?');
    expect(find('changes-without-ai').textContent).toContain('no credits used');
  });

  it('leaves out the notes and the mark when there are none', () => {
    render(proposalOf(), fakeHost());
    expect(host.querySelector('[data-testid="changes-openQuestions"]')).toBeNull();
    expect(host.querySelector('[data-testid="changes-without-ai"]')).toBeNull();
  });

  it('on a phone the second change waits until the first is kept', async () => {
    const actionHost = fakeHost();
    render(proposalOf(), actionHost, 'phone');
    await press('changes-approve-all');
    expect(actionHost.apply).toHaveBeenCalledTimes(1);
    expect(statusOf('width')).toBe('previewing');
    expect(statusOf('doors')).toBe('waiting');
    expect(find('changes-approve-doors').getAttribute('aria-disabled')).toBe('true');
    await press('changes-keep-width');
    expect(actionHost.apply).toHaveBeenCalledTimes(2);
    expect(statusOf('width')).toBe('applied');
    expect(statusOf('doors')).toBe('previewing');
    await press('changes-undo-doors');
    expect(actionHost.undo).toHaveBeenCalledWith('token-doors');
    expect(statusOf('doors')).toBe('undone');
    expect(statusOf('drawers')).toBe('previewing');
    await press('changes-keep-drawers');
    expect(actionHost.apply).toHaveBeenCalledTimes(3);
    expect(CHANGES.map((change) => statusOf(change.id))).toEqual(['applied', 'undone', 'applied']);
  });

  it('on a phone with preview turned off, approve all applies everything at once', async () => {
    const actionHost = fakeHost();
    render(proposalOf(), actionHost, 'phone', false);
    await press('changes-approve-all');
    expect(actionHost.apply).toHaveBeenCalledTimes(3);
  });

  it('tells the host which change to highlight', async () => {
    const onFocus = vi.fn();
    const proposal = proposalOf();
    const session = createApplySession(proposal, fakeHost());
    act(() => root.render(<ChangeCards proposal={proposal} session={session} onFocus={onFocus} settings={{ layout: 'desktop' }} />));
    await press('changes-approve-doors');
    expect(onFocus).toHaveBeenCalledWith(expect.objectContaining({ id: 'doors' }));
    onFocus.mockClear();
    await press('changes-approve-all');
    expect(onFocus).toHaveBeenCalledWith(expect.objectContaining({ id: 'width' }));
  });

  it('every button is icon-only with a label', () => {
    render(proposalOf(), fakeHost());
    const buttons = [...host.querySelectorAll('button')];
    expect(buttons.length).toBeGreaterThan(0);
    for (const button of buttons) {
      expect(button.getAttribute('aria-label')).toBeTruthy();
      expect(button.textContent?.trim()).toBe('');
      expect(button.querySelector('svg')).not.toBeNull();
    }
  });

  it('shows the cards inside the conversation as a changes message', () => {
    const proposal = proposalOf();
    const session = createApplySession(proposal, fakeHost());
    act(() =>
      root.render(
        <MessageList messages={[{ id: 'p1', kind: 'changes', text: 'Here is the plan', changes: { proposal, session } }]} />,
      ),
    );
    expect(find('message-p1').getAttribute('data-kind')).toBe('changes');
    expect(find('changes-p1-row-width')).toBeTruthy();
    expect(find('message-p1').textContent).toContain('Here is the plan');
  });
});
