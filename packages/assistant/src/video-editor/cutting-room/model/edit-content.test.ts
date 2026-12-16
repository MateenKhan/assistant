import { afterEach, describe, expect, it } from 'vitest';
import { installEditorHost } from '../host/current';
import { filmHasContent } from './edit-content';

const EMPTY = { kind: 'film', version: 1, tracks: { order: {}, assigned: {} } };

afterEach(() => {
  installEditorHost({ name: 'Test' });
});

describe('film content', () => {
  it('has none for an empty film', () => {
    installEditorHost({ name: 'Test' });
    expect(filmHasContent(EMPTY)).toBe(false);
  });

  it('asks each host film part whether its part has content', () => {
    const asked: unknown[] = [];
    const part = (answer: boolean) => ({
      id: 'shots',
      stores: [],
      kept: () => true,
      write: () => null,
      read: () => undefined,
      hasContent: (raw: unknown) => {
        asked.push(raw);
        return answer;
      },
    });
    installEditorHost({ name: 'Test', filmParts: [part(false)] });
    expect(filmHasContent({ ...EMPTY, shots: { shotId: 'x' } })).toBe(false);
    installEditorHost({ name: 'Test', filmParts: [part(true)] });
    expect(filmHasContent({ ...EMPTY, shots: { shotId: 'x' } })).toBe(true);
    expect(asked).toEqual([{ shotId: 'x' }, { shotId: 'x' }]);
  });

  it('counts a part no row knows as content so it is never dropped', () => {
    installEditorHost({ name: 'Test' });
    expect(filmHasContent({ ...EMPTY, design: { objects: [] } })).toBe(true);
  });

  it('counts text, clips and music', () => {
    installEditorHost({ name: 'Test' });
    expect(filmHasContent({ ...EMPTY, text: { textTracks: [{ items: [{}] }] } })).toBe(true);
    expect(filmHasContent({ ...EMPTY, media: { clips: [{}] } })).toBe(true);
    expect(filmHasContent({ ...EMPTY, music: {} })).toBe(true);
  });
});
