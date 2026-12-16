import { afterEach, describe, expect, it } from 'vitest';
import type { EditorTrackKind } from '../../cutting-room/host/contract';
import { installEditorHost } from '../../cutting-room/host/current';
import { naturalRows } from './row-order';
import { hostTrackRow } from './host-tracks';
import { BUILT_IN_TRACK_KINDS, restoreTracks, savedTracks, trackKinds, useTracks } from './track-store';

const placed: Record<string, number> = {};

const STAGE_ROW: EditorTrackKind = {
  kind: 'stage',
  label: 'Stage',
  clipIds: () => ['stage-a'],
  span: () => ({ startMs: 0, endMs: 1000 }),
  place: (clipId, startMs) => {
    placed[clipId] = startMs;
  },
  addRow: () => undefined,
};

afterEach(() => {
  installEditorHost({ name: 'Test' });
});

describe('host track kinds', () => {
  it('lists only the built-in kinds without a host row', () => {
    installEditorHost({ name: 'Test' });
    expect(trackKinds()).toEqual(BUILT_IN_TRACK_KINDS);
  });

  it('lists a host track row with its label and rows', () => {
    installEditorHost({ name: 'Test', tracks: [STAGE_ROW] });
    expect(trackKinds()).toContain('stage');
    expect(hostTrackRow('stage')?.label).toBe('Stage');
    expect(hostTrackRow('stage')?.clipIds()).toEqual(['stage-a']);
    expect(naturalRows(useTracks.getState())).toContain('stage-1');
  });

  it('keeps the rows of a kind it does not know when the layout is saved again', () => {
    installEditorHost({ name: 'Test' });
    restoreTracks({ order: { camera: ['camera-1', 'camera-2'], video: ['video-1'] }, assigned: { 'shot-1': 'camera-2' } });
    expect(savedTracks().order.camera).toEqual(['camera-1', 'camera-2']);
    expect(savedTracks().assigned['shot-1']).toBe('camera-2');
  });
});
