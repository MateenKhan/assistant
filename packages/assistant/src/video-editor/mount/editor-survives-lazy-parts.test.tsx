import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTextHost, installedTextHost } from '../packages/text/host-port';
import { createRoot } from 'react-dom/client';
import { EDITOR_ROOT_CLASS } from './editor-root';
import { EDITOR_FAILED_TEST_ID, EditorBoundary } from './EditorBoundary';
import { FakeAudioContext, QuietObserver } from './fake-audio';
import { mountVideoEditor } from './VideoEditor';

const SETTLE_ROUNDS = 4;

type Mounted = { readonly element: HTMLElement; readonly unmount: () => void };

async function settleLazyParts(): Promise<void> {
  for (let round = 0; round < SETTLE_ROUNDS; round += 1) {
    await act(async () => {
      await vi.dynamicImportSettled();
    });
  }
}

function mountEditor(reportError: (error: unknown) => void): Mounted {
  const element = document.createElement('div');
  document.body.append(element);
  let unmount = (): void => {};
  act(() => {
    unmount = mountVideoEditor(element, { name: 'Test editor', reportError });
  });
  return {
    element,
    unmount: () => {
      act(() => unmount());
      element.remove();
    },
  };
}

function editorRoot(mounted: Mounted): Element | null {
  return mounted.element.querySelector(`.${EDITOR_ROOT_CLASS}`);
}

describe('the editor renders its lazy parts on a page where no module installed anything', () => {
  const thrown: unknown[] = [];
  const keep = (event: ErrorEvent): void => {
    thrown.push(event.error);
  };

  beforeEach(() => {
    thrown.length = 0;
    clearTextHost();
    vi.stubGlobal('ResizeObserver', QuietObserver);
    vi.stubGlobal('AudioContext', FakeAudioContext);
    window.addEventListener('error', keep);
  });

  afterEach(async () => {
    await vi.dynamicImportSettled();
    window.removeEventListener('error', keep);
    vi.unstubAllGlobals();
  });

  it('installs the text tools itself and throws nothing once every lazy part has loaded', async () => {
    const reported: unknown[] = [];
    const editor = mountEditor((error) => reported.push(error));
    await settleLazyParts();
    expect(installedTextHost()).not.toBeNull();
    expect(thrown).toEqual([]);
    expect(reported).toEqual([]);
    expect(editorRoot(editor)?.childElementCount ?? 0).toBeGreaterThan(0);
    editor.unmount();
  });

  it('renders again after an unmount', async () => {
    const reported: unknown[] = [];
    mountEditor((error) => reported.push(error)).unmount();
    const again = mountEditor((error) => reported.push(error));
    await settleLazyParts();
    expect(installedTextHost()).not.toBeNull();
    expect(thrown).toEqual([]);
    expect(reported).toEqual([]);
    expect(editorRoot(again)?.childElementCount ?? 0).toBeGreaterThan(0);
    again.unmount();
  });

  it('shows a plain notice inside the editor and tells the host when a part fails, leaving the page up', async () => {
    const reported: unknown[] = [];
    const neighbour = document.createElement('p');
    neighbour.textContent = 'host page';
    document.body.append(neighbour);
    const editor = mountEditor((error) => reported.push(error));
    clearTextHost();
    await settleLazyParts();
    expect(editorRoot(editor)?.querySelector(`[data-testid="${EDITOR_FAILED_TEST_ID}"]`)).not.toBeNull();
    expect(reported.length).toBeGreaterThan(0);
    expect(String(reported[0])).toContain('text tools have no host');
    expect(document.body.contains(neighbour)).toBe(true);
    expect(document.body.contains(editor.element)).toBe(true);
    editor.unmount();
    neighbour.remove();
  });
});

describe('the editor boundary', () => {
  it('catches a failing part, reports it once and keeps its siblings', () => {
    const failing = (): JSX.Element => {
      throw new Error('part failed');
    };
    const reported: unknown[] = [];
    const element = document.createElement('div');
    document.body.append(element);
    const root = createRoot(element);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    act(() => {
      root.render(
        <>
          <span data-testid="beside">beside</span>
          <EditorBoundary onError={(error) => reported.push(error)}>{createFailing(failing)}</EditorBoundary>
        </>,
      );
    });
    expect(element.querySelector(`[data-testid="${EDITOR_FAILED_TEST_ID}"]`)).not.toBeNull();
    expect(element.querySelector('[data-testid="beside"]')).not.toBeNull();
    expect(reported.map(String)).toEqual(['Error: part failed']);
    act(() => root.unmount());
    element.remove();
    vi.restoreAllMocks();
  });
});

function createFailing(Failing: () => JSX.Element): JSX.Element {
  return <Failing />;
}
