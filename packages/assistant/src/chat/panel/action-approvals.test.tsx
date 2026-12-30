import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { AssistantPanel } from './AssistantPanel';

it('shows opt-in approvals in the composer and protects mandatory review in Custom', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const transport = { async *send() { yield { type: 'done' as const }; } };
  const button = () => host.querySelector<HTMLButtonElement>('.assistant-composer-box [data-testid$="-approvals"]');
  try {
    act(() => root.render(<AssistantPanel transport={transport} renderMessages={() => null} />));
    expect(button()).toBeNull();
    act(() => root.render(<AssistantPanel transport={transport} renderMessages={() => null} approvals={{
      rules: [{ id: 'edit', label: 'Edit', level: 'auto' }, { id: 'erase', label: 'Erase', level: 'always' }],
      resolve: () => null,
    }} />));
    expect(button()?.getAttribute('aria-label')).toContain('Ask for approval');
    act(() => button()!.click());
    act(() => host.querySelector<HTMLInputElement>('[data-testid$="-approvals-custom"]')!.click());
    const boxes = host.querySelectorAll<HTMLInputElement>('dialog input[type="checkbox"]');
    expect(boxes.length).toBe(2);
    expect(boxes[1]?.disabled).toBe(true);
    act(() => boxes[0]!.click());
    act(() => host.querySelector<HTMLButtonElement>('[data-testid$="-approvals-save"]')!.click());
    expect(button()?.getAttribute('aria-label')).toContain('Custom');
  } finally {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
