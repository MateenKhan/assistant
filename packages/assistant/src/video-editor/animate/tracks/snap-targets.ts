import { useComposer } from '../../packages/composer';
import { useAnimateText } from '../../packages/text';
import { useAnimateAudio } from '../rows/audio-store';
import { useVideoClips } from '../video-clips';

export {
  type PlayLineSnapper,
  playLineSnapper,
  provideSnapGuide,
  type SnapEdge,
  type Snapped,
  showSnapGuide,
  snapOn,
  snappedDeltaMs,
  snapTargetsMs,
} from '../../packages/timeline';

const MS_PER_SECOND = 1000;

export function clipEdgesMs(exceptId: string | null): number[] {
  const edges: number[] = [];
  for (const clip of useVideoClips.getState().clips)
    if (clip.id !== exceptId) edges.push(clip.startS * MS_PER_SECOND, (clip.startS + clip.seconds) * MS_PER_SECOND);
  for (const track of useAnimateText.getState().textTracks)
    for (const piece of track.items) if (piece.id !== exceptId) edges.push(piece.startMs, piece.startMs + piece.lengthMs);
  for (const clip of useAnimateAudio.getState().clips)
    if (clip.id !== exceptId) edges.push(clip.startMs, clip.startMs + (clip.outMs - clip.inMs));
  for (const track of useComposer.getState().tracks) if (track.id !== exceptId) edges.push(track.startMs, track.startMs + track.lengthMs);
  return edges;
}
