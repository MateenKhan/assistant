import { afterEach, describe, expect, it, vi } from 'vitest';
import { installEditorHost } from '../../cutting-room/host/current';
import { downloadBlob, sharedKindOf } from './download';

vi.mock('./link-download', () => ({ linkDownload: vi.fn() }));

const FILM = new Blob(['x'], { type: 'application/octet-stream' });

afterEach(() => vi.clearAllMocks());

describe('download analytics slot', () => {
  it('reports the shared file kind to the host analytics', () => {
    const fileShared = vi.fn();
    installEditorHost({ name: 'test', analytics: { fileShared } });
    downloadBlob(FILM, 'My Film.MP4');
    expect(fileShared).toHaveBeenCalledWith('mp4');
    expect(fileShared).toHaveBeenCalledTimes(1);
  });

  it('downloads without analytics when the host gives none', () => {
    installEditorHost({ name: 'test' });
    expect(() => downloadBlob(FILM, 'film.avef')).not.toThrow();
  });

  it('names a file without an extension', () => {
    expect(sharedKindOf('film')).toBe('file');
  });
});
