import { audioDurationMs } from '../../cutting-room/model/timeline';
import { movePiece, pieceSpan } from '../../packages/composer';
import { useAnimateText } from '../../packages/text';
import type { ClipDragHost, ClipLanding, DraggedClip } from '../../packages/timeline';
import { useAnimateAudio } from '../rows/audio-store';
import { useVideoClips } from '../video-clips';
import { hostTrackRow } from './host-tracks';
import { composedRowOf } from './sound-rows';
import { addTrackAbove, addTrackBelow, assignClip, type TrackKind, trackOfClip, useTracks } from './track-store';

const MS_PER_SECOND = 1000;

const LANDS_ON: Readonly<Record<string, readonly TrackKind[]>> = {
  video: ['video'],
  text: ['text'],
  overlay: ['overlay'],
  audio: ['audio'],
  composer: ['audio'],
};

type ClipKindRow = {
  readonly home: TrackKind;
  readonly span: (clipId: string) => { startMs: number; lengthMs: number } | null;
  readonly moveTo?: (clipId: string, startMs: number) => void;
  readonly clipIdOf?: (block: HTMLElement) => string | null;
  readonly place?: (clipId: string, trackId: string, startMs: number) => void;
  readonly trackIdOf?: (clipId: string) => string;
};

const COMPOSED_REGION_TEST_ID = 'composer-region-';

function composedIdOf(block: HTMLElement): string | null {
  const testId = block.dataset.testid ?? '';
  return testId.startsWith(COMPOSED_REGION_TEST_ID) ? testId.slice(COMPOSED_REGION_TEST_ID.length) : null;
}

function rowOfComposedPiece(clipId: string): string {
  return composedRowOf(useTracks.getState().order.audio, pieceSpan(clipId)?.rowId);
}

function hostClipKind(kind: string): ClipKindRow | undefined {
  const row = hostTrackRow(kind);
  if (!row) return undefined;
  return {
    home: kind,
    span: (clipId) => {
      const span = row.span(clipId);
      return span ? { startMs: span.startMs, lengthMs: span.endMs - span.startMs } : null;
    },
    moveTo: row.place,
  };
}

function clipKindOf(kind: string): ClipKindRow | undefined {
  return CLIP_KINDS[kind] ?? hostClipKind(kind);
}

function landsOn(clipKind: string): readonly TrackKind[] {
  return LANDS_ON[clipKind] ?? (hostTrackRow(clipKind) ? [clipKind] : []);
}

function textSpan(clipId: string): { startMs: number; lengthMs: number } | null {
  for (const track of useAnimateText.getState().textTracks)
    for (const piece of track.items) if (piece.id === clipId) return { startMs: piece.startMs, lengthMs: piece.lengthMs };
  return null;
}

function moveText(clipId: string, startMs: number): void {
  useAnimateText.setState((state) => ({
    textTracks: state.textTracks.map((track) => ({
      ...track,
      items: track.items.map((piece) => (piece.id === clipId ? { ...piece, startMs } : piece)),
    })),
  }));
}

const TEXT_ROW = { span: textSpan, moveTo: moveText };

const CLIP_KINDS: Readonly<Record<string, ClipKindRow>> = {
  video: {
    home: 'video',
    span: (clipId) => {
      const clip = useVideoClips.getState().clips.find((one) => one.id === clipId);
      return clip ? { startMs: clip.startS * MS_PER_SECOND, lengthMs: clip.seconds * MS_PER_SECOND } : null;
    },
    moveTo: (clipId, startMs) =>
      useVideoClips.setState((state) => ({
        clips: state.clips.map((clip) => (clip.id === clipId ? { ...clip, startS: startMs / MS_PER_SECOND } : clip)),
      })),
  },
  audio: {
    home: 'audio',
    span: (clipId) => {
      const clip = useAnimateAudio.getState().clips.find((one) => one.id === clipId);
      return clip ? { startMs: clip.startMs, lengthMs: audioDurationMs(clip) } : null;
    },
    moveTo: (clipId, startMs) =>
      useAnimateAudio.setState((state) => ({
        clips: state.clips.map((clip) => (clip.id === clipId ? { ...clip, startMs } : clip)),
      })),
  },
  composer: { home: 'audio', span: pieceSpan, clipIdOf: composedIdOf, trackIdOf: rowOfComposedPiece, place: movePiece },
  text: { home: 'text', ...TEXT_ROW },
  overlay: { home: 'overlay', ...TEXT_ROW },
};

function find(block: HTMLElement): DraggedClip | null {
  const kind = block.dataset.lane ?? '';
  const row = clipKindOf(kind);
  const testId = block.dataset.testid ?? '';
  const prefix = `animate-${kind}-clip-`;
  if (!row || (!row.clipIdOf && !testId.startsWith(prefix))) return null;
  const clipId = row.clipIdOf ? row.clipIdOf(block) : testId.slice(prefix.length);
  if (clipId === null) return null;
  const span = row.span(clipId);
  if (!span) return null;
  const trackId = row.trackIdOf ? row.trackIdOf(clipId) : trackOfClip(useTracks.getState(), row.home, clipId);
  return { kind, clipId, trackId, startMs: span.startMs, lengthMs: span.lengthMs };
}

function land(clip: DraggedClip, landing: ClipLanding): void {
  const row = clipKindOf(clip.kind);
  if (!row) return;
  const addTrack = landing.above ? addTrackAbove : addTrackBelow;
  const trackId = landing.trackId ?? addTrack(landing.trackKind as TrackKind, landing.besideTrackId);
  if (row.place) {
    row.place(clip.clipId, trackId, landing.startMs);
    return;
  }
  if (trackId !== clip.trackId) assignClip(clip.clipId, trackId);
  if (landing.startMs !== clip.startMs) row.moveTo?.(clip.clipId, landing.startMs);
}

export const ANIMATE_CLIP_DRAG: ClipDragHost = {
  find,
  accepts: (clipKind, trackKind) => landsOn(clipKind).some((kind) => kind === trackKind),
  land,
};
