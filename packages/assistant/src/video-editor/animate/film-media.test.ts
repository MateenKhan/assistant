import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../cutting-room/storage/own-server', () => ({}));
vi.mock('../export/capture/download', () => ({}));
vi.mock('../packages/text', () => ({
  loadAnimateText: () => undefined,
  savedAnimateText: () => undefined,
  useAnimateText: { getState: () => ({}), subscribe: () => () => undefined },
}));
import { installEditorHost } from '../cutting-room/host/current';
import { applyMediaFilm, currentMediaFilm, filmNameFrom, isFilmRecord } from './film-media';

const SHOTS = { shotId: 'orbit', byId: { orbit: { amount: 2, seconds: 4.5, secondsTyped: false, curve: [0, 0.5, 1] } }, sequence: [], nextSegmentKey: 3 };
const DESIGN = { kind: 'design', version: 2, objects: [{ id: 'a', w: 600 }] };

afterEach(() => {
  installEditorHost({ name: 'Test' });
});

describe('film file parts', () => {
  it('keeps a part it has no row for byte for byte when saved again', () => {
    installEditorHost({ name: 'Test' });
    const film = { kind: 'film', version: 1, shots: SHOTS, design: DESIGN, speed: 1.25 };
    expect(isFilmRecord(film)).toBe(true);
    applyMediaFilm(film as never, undefined);
    const saved = JSON.parse(JSON.stringify(currentMediaFilm())) as Record<string, unknown>;
    expect(JSON.stringify(saved.shots)).toBe(JSON.stringify(SHOTS));
    expect(JSON.stringify(saved.design)).toBe(JSON.stringify(DESIGN));
    expect(saved.speed).toBe(1.25);
  });

  it('hands a part to the host row that owns it and writes what the row gives', () => {
    let read: unknown = null;
    installEditorHost({
      name: 'Test',
      filmParts: [{ id: 'design', stores: [], kept: () => true, write: () => ({ mine: true }), read: (raw) => (read = raw), hasContent: () => true }],
    });
    applyMediaFilm({ kind: 'film', version: 1, design: DESIGN } as never, undefined);
    expect(read).toEqual(DESIGN);
    expect((currentMediaFilm() as unknown as Record<string, unknown>).design).toEqual({ mine: true });
  });

  it('takes the file kind and extension from the host', () => {
    installEditorHost({ name: 'Test' });
    expect(filmNameFrom('Kitchen')).toBe('Kitchen film.avef');
    expect(currentMediaFilm().kind).toBe('film');
    installEditorHost({ name: 'Shop', fileExtension: '.shop', fileKind: 'reel' });
    expect(filmNameFrom('Kitchen')).toBe('Kitchen film.shop');
    expect(filmNameFrom('')).toBe('Shop film.shop');
    expect(currentMediaFilm().kind).toBe('reel');
    expect(isFilmRecord({ kind: 'film', version: 1 })).toBe(false);
    expect(isFilmRecord({ kind: 'reel', version: 1 })).toBe(true);
  });
});
