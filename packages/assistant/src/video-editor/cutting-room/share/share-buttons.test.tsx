import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EditorShare } from '../host/contract';
import { installEditorHost } from '../host/current';
import { STANDALONE_HOST } from '../host/standalone';
import { hasShare } from './has-share';
import { ShareProjectButton } from './ShareButtons';

function fakeShare(): EditorShare {
  return {
    createLink: vi.fn(async () => null),
    readLink: vi.fn(async () => null),
    revokeLink: vi.fn(async () => true),
    listLinks: vi.fn(async () => []),
    pageFor: vi.fn(() => ''),
  };
}

let box: HTMLDivElement;
let root: Root;

const shareButton = (): Element | null => box.querySelector('[data-testid="row-share"]');

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  box = document.createElement('div');
  document.body.appendChild(box);
  root = createRoot(box);
});

afterEach(() => {
  act(() => root.unmount());
  box.remove();
  installEditorHost(STANDALONE_HOST);
});

describe('share buttons follow the host', () => {
  it('shows no share button when the host has no share', () => {
    installEditorHost({ name: 'no-share' });
    expect(hasShare()).toBe(false);
    act(() => root.render(<ShareProjectButton id="p1" name="Film" testId="row-share" />));
    expect(shareButton()).toBeNull();
  });

  it('shows the share button when the host has share', () => {
    installEditorHost({ name: 'with-share', share: fakeShare() });
    expect(hasShare()).toBe(true);
    act(() => root.render(<ShareProjectButton id="p1" name="Film" testId="row-share" />));
    expect(shareButton()).not.toBeNull();
  });

  it('follows a host installed after the button is drawn', () => {
    installEditorHost({ name: 'no-share' });
    act(() => root.render(<ShareProjectButton id="p1" name="Film" testId="row-share" />));
    expect(shareButton()).toBeNull();
    act(() => void installEditorHost({ name: 'with-share', share: fakeShare() }));
    expect(shareButton()).not.toBeNull();
    act(() => void installEditorHost({ name: 'no-share-again' }));
    expect(shareButton()).toBeNull();
  });
});
