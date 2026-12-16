import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EditorShare, EditorUser } from '../../cutting-room/host/contract';
import { installEditorHost } from '../../cutting-room/host/current';
import { useProjectSharing } from '../../cutting-room/share/share-project';
import { FilmSharePop } from './FilmSharePop';
import { FilmSharePopMount, filmShareHost } from './film-share-host';
import { shareAfterSaving, shareUser } from './share-save-first';

const FILM_URL = 'https://films.example/watch/abc';

function fakeShare(): EditorShare {
  return {
    createLink: vi.fn(async (filmId: string, title: string) => ({ ref: { token: `t-${filmId}` }, title, url: FILM_URL })),
    readLink: vi.fn(async () => null),
    revokeLink: vi.fn(async () => true),
    listLinks: vi.fn(async () => []),
    pageFor: vi.fn(() => FILM_URL),
  };
}

const fakeUser = (): EditorUser => ({ useSignedIn: () => true, signedIn: () => true, signIn: vi.fn() });

let box: HTMLDivElement;
let root: Root;

beforeEach(() => {
  box = document.createElement('div');
  document.body.appendChild(box);
  root = createRoot(box);
  useProjectSharing.setState({ sharing: { id: 'doc-1', title: 'Film' }, busy: false });
});

afterEach(() => {
  act(() => root.unmount());
  box.remove();
  useProjectSharing.setState({ sharing: null, busy: false });
});

describe('film share', () => {
  it('shows no share control without host.share', () => {
    installEditorHost({ name: 'no-share' });
    act(() => root.render(<FilmSharePop />));
    expect(box.innerHTML).toBe('');
    act(() => root.render(<FilmSharePopMount />));
    expect(box.innerHTML).toBe('');
  });

  it('shows the host share pop when host.share brings one', () => {
    const share = { ...fakeShare(), Pop: () => <div data-testid="host-share-pop" /> };
    installEditorHost({ name: 'with-share', share });
    act(() => root.render(<FilmSharePopMount />));
    expect(box.querySelector('[data-testid="host-share-pop"]')).not.toBeNull();
  });

  it('creates a link through host.share with the film reference', async () => {
    const share = fakeShare();
    const host = filmShareHost(undefined, { shareOf: () => share });
    const answer = await host.links.setRole({ id: 'doc-1', name: 'Film' }, 'view');
    expect(share.createLink).toHaveBeenCalledWith('doc-1', 'Film');
    expect(answer).toEqual({ ok: true, value: { role: 'view', address: FILM_URL } });
    await host.links.switchOff({ id: 'doc-1', name: 'Film' });
    expect(share.revokeLink).toHaveBeenCalledWith({ token: 't-doc-1' });
  });

  it('shows the host refusal words when host.share refuses', async () => {
    const share = { ...fakeShare(), createLink: vi.fn(async () => Promise.reject(new Error('Your plan has no links left.'))) };
    const answer = await filmShareHost(undefined, { shareOf: () => share }).links.setRole({ id: 'doc-2', name: 'Film' }, 'view');
    expect(answer).toEqual({ ok: false, refusal: { kind: 'failed', message: 'Your plan has no links left.' } });
  });

  it('hides the save-first step without a user', async () => {
    installEditorHost({ name: 'share-no-user', share: fakeShare() });
    expect(shareUser()).toBeNull();
    useProjectSharing.setState({ sharing: null, busy: false });
    const seen: boolean[] = [];
    const stop = useProjectSharing.subscribe((state) => seen.push(state.busy));
    await shareAfterSaving('local-1', 'Film');
    stop();
    expect(seen).toEqual([]);
  });

  it('keeps the save-first step with a user and a share', () => {
    installEditorHost({ name: 'share-user', share: fakeShare(), user: fakeUser() });
    expect(shareUser()).not.toBeNull();
  });
});
