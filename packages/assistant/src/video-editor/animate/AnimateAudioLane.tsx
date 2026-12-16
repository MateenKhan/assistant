import { type PointerEvent, useEffect, useRef } from 'react';
import { type ClipGap, ClipGaps, shiftedLeft, timelineHost, timelineSecondsAt } from '../packages/timeline';
import styles from './Animate.module.css';
import { type AudioClip, audioDurationMs, type Edge } from './legacy/cutting-room/model/timeline';
import { useSoundBeats } from './legacy/cutting-room/waves/use-sound-beats';
import lane from './rows/audio-lane.module.css';
import { useAudioPreview } from './rows/audio-playback';
import { selectAudioClip, useAnimateAudio } from './rows/audio-store';
import { clipBeatsMs, soundSourceOf, useAnimateBeats } from './rows/beats-store';
import { followLookPreview } from './rows/colour-store';
import { AUDIO_KIND } from './sound/kinds/audio-kind';
import { MusicSoundBars } from './sound/LaneSoundBars';
import type { TrimGrip } from './sound/sound-piece-kinds';
import { useSoundSettings } from './sound/sound-settings';
import { VolumeLineEditor, VolumePencil } from './sound/VolumeLineEditor';
import { showSnapGuide, snappedDeltaMs, snapTargetsMs } from './tracks/snap-targets';
import { useInTrack } from './tracks/track-scope';

const MS_PER_SECOND = 1000;

type Drag = {
  readonly edge: Edge;
  readonly x: number;
  readonly grip: TrimGrip;
  readonly targets: readonly number[];
};

function trimTo(drag: Drag, deltaMs: number): void {
  const { grip, edge, targets } = drag;
  const found = snappedDeltaMs(targets, grip.startMs, grip.lengthMs, deltaMs, edge);
  showSnapGuide(found.guideMs);
  grip.trimBy(found.deltaMs);
}

function gripFor(id: string, edge: Edge): TrimGrip | null {
  const { features } = AUDIO_KIND;
  const begin = edge === 'start' ? features.trimStart : features.trimEnd;
  return begin ? begin(id) : null;
}

function AudioBlock({
  clip,
  pixelsPerSecond,
  picked,
}: Readonly<{
  clip: AudioClip;
  pixelsPerSecond: number;
  picked: boolean;
}>): JSX.Element {
  const drag = useRef<Drag | null>(null);
  const shown = useAnimateBeats((state) => state.shown);
  const rhythm = useSoundBeats(soundSourceOf(clip));
  const beats = shown && rhythm ? clipBeatsMs(clip, rhythm.beatsMs) : [];
  const pick = (event: PointerEvent<HTMLElement>): void => {
    event.stopPropagation();
    selectAudioClip(clip.id);
    if (timelineHost().view.get().toolMode !== 'razor') return;
    const seconds = timelineSecondsAt(event.clientX);
    if (seconds !== null) AUDIO_KIND.features.split?.(clip.id, seconds * MS_PER_SECOND);
  };
  const begin = (edge: Edge) => (event: PointerEvent<HTMLElement>) => {
    pick(event);
    const grip = gripFor(clip.id, edge);
    if (!grip) return;
    const targets = snapTargetsMs(clip.id);
    drag.current = { edge, x: event.clientX, grip, targets };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLElement>): void => {
    const now = drag.current;
    if (!now) return;
    const deltaMs = ((event.clientX - now.x) / pixelsPerSecond) * MS_PER_SECOND;
    trimTo(now, deltaMs);
  };
  const end = (): void => {
    if (drag.current) showSnapGuide(null);
    drag.current = null;
  };
  const lengthMs = audioDurationMs(clip);
  const line = useSoundSettings((state) => state.lines?.[clip.id]);
  const editing = useSoundSettings((state) => state.editingLineId === clip.id);
  const toPx = (ms: number): number => (ms / MS_PER_SECOND) * pixelsPerSecond;
  return (
    <div
      className={`${styles.block} ${lane.audioBlock}`}
      data-lane="audio"
      data-testid={`animate-audio-clip-${clip.id}`}
      data-start-ms={String(Math.round(clip.startMs))}
      data-length-ms={String(Math.round(lengthMs))}
      data-picked={picked ? 'true' : 'false'}
      data-beats={String(beats.length)}
      style={{ left: toPx(clip.startMs), width: toPx(lengthMs) }}
      onPointerDown={pick}
    >
      {!clip.beatmaker && (
        <MusicSoundBars
          source={soundSourceOf(clip)}
          inMs={clip.inMs}
          lengthMs={lengthMs}
          widthPx={toPx(lengthMs)}
          level={{ volume: clip.volume, fadeInMs: clip.fadeInMs, fadeOutMs: clip.fadeOutMs, line }}
        />
      )}
      {editing && <VolumeLineEditor clipId={clip.id} lengthMs={lengthMs} pixelsPerSecond={pixelsPerSecond} />}
      {picked && <VolumePencil clipId={clip.id} />}
      {clip.fadeInMs > 0 && <span className={`${lane.fade} ${lane.fadeIn}`} style={{ width: toPx(clip.fadeInMs) }} />}
      {clip.fadeOutMs > 0 && <span className={`${lane.fade} ${lane.fadeOut}`} style={{ width: toPx(clip.fadeOutMs) }} />}
      {beats.map((beat) => (
        <span key={beat} className={lane.beat} style={{ left: toPx(beat - clip.startMs) }} />
      ))}
      <span className={styles.blockText}>
        <span className={styles.blockTitle}>{clip.name}</span>
      </span>
      <span
        className={`${lane.edge} ${lane.edgeStart}`}
        data-edge="start"
        data-testid={`animate-audio-clip-${clip.id}-start`}
        onPointerDown={begin('start')}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      />
      <span
        className={`${lane.edge} ${lane.edgeEnd}`}
        data-edge="end"
        data-testid={`animate-audio-clip-${clip.id}-end`}
        onPointerDown={begin('end')}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      />
    </div>
  );
}

export function AnimateAudioLane({ pixelsPerSecond }: Readonly<{ pixelsPerSecond: number }>): JSX.Element {
  useAudioPreview();
  useEffect(followLookPreview, []);
  return <AudioClipsTrack pixelsPerSecond={pixelsPerSecond} />;
}

function closeAudioGap(ids: ReadonlySet<string>, gap: ClipGap): void {
  useAnimateAudio.setState((state) => ({
    clips: state.clips.map((clip) => (ids.has(clip.id) ? { ...clip, startMs: shiftedLeft(clip.startMs, gap) } : clip)),
  }));
}

export function AudioClipsTrack({ pixelsPerSecond }: Readonly<{ pixelsPerSecond: number }>): JSX.Element {
  const all = useAnimateAudio((state) => state.clips);
  const selectedId = useAnimateAudio((state) => state.selectedId);
  const inTrack = useInTrack('audio');
  const clips = all.filter((clip) => inTrack(clip.id));
  return (
    <div className={`${styles.track} ${lane.tallLane}`} data-testid="animate-lane-audio" data-clips={String(clips.length)}>
      {clips.map((clip) => (
        <AudioBlock key={clip.id} clip={clip} pixelsPerSecond={pixelsPerSecond} picked={clip.id === selectedId} />
      ))}
      <ClipGaps
        spans={clips.map((clip) => ({ startMs: clip.startMs, endMs: clip.startMs + audioDurationMs(clip) }))}
        pixelsPerSecond={pixelsPerSecond}
        testId="animate-audio"
        onClose={(gap) => closeAudioGap(new Set(clips.map((clip) => clip.id)), gap)}
      />
    </div>
  );
}
