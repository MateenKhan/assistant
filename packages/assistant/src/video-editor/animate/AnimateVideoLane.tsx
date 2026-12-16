import { IconButton } from '../components/IconButton';
import { type ClipGap, ClipGaps, shiftedLeft } from '../packages/timeline';
import styles from './animate-view.module.css';
import { useAnimate } from './animate-store';
import { PieceFilmstrip } from '../cutting-room/filmstrip/PieceFilmstrip';
import { IconMuted, IconSound } from '../cutting-room/ui/CuttingRoomIcons';
import { pickIntoSlot } from './media/fill-slot';
import media from './media/media.module.css';
import { VideoClipEdges } from './media/VideoClipEdges';
import { VideoSoundBars } from './sound/LaneSoundBars';
import { ScopedTrackHeader } from './tracks/TrackHeader';
import { useTrackRow } from './tracks/track-row';
import { useInTrack, useTrackScope } from './tracks/TrackScope';
import { inMsOf, isPlayable, kindOf, selectVideoClip, speedOf, useVideoClips, type VideoClip } from './video-clips';

const MS_PER_SECOND = 1000;
const SLOT_SECONDS_DIGITS = 1;

function slotLabel(clip: VideoClip): string {
  return `${clip.slot ?? ''}  ${clip.seconds.toFixed(SLOT_SECONDS_DIGITS)} s`;
}

function muteAll(clips: readonly VideoClip[], muted: boolean): void {
  const ids = new Set(clips.map((clip) => clip.id));
  useVideoClips.setState((state) => ({
    clips: state.clips.map((clip) => (ids.has(clip.id) && kindOf(clip) === 'video' ? { ...clip, muted } : clip)),
  }));
}

function closeGap(ids: ReadonlySet<string>, gap: ClipGap): void {
  useVideoClips.setState((state) => ({
    clips: state.clips.map((clip) =>
      ids.has(clip.id) ? { ...clip, startS: shiftedLeft(clip.startS * MS_PER_SECOND, gap) / MS_PER_SECOND } : clip,
    ),
  }));
}

export function AnimateVideoLane(): JSX.Element | null {
  const all = useVideoClips((state) => state.clips);
  const selectedId = useVideoClips((state) => state.selectedId);
  const px = useAnimate((state) => state.pxPerSecond);
  const inTrack = useInTrack('video');
  const row = useTrackRow('video', false);
  const scoped = useTrackScope() !== null;
  const clips = all.filter((clip) => inTrack(clip.id));
  if (all.length === 0 && !scoped) return null;
  const videos = clips.filter((clip) => kindOf(clip) === 'video');
  const allMuted = videos.length > 0 && videos.every((clip) => clip.muted);
  return (
    <div {...row} className={`${styles.row} ${styles.laneRow} ${row.className ?? ''}`} data-testid="animate-lane-video">
      <ScopedTrackHeader label="Video">
        {videos.length > 0 && (
          <IconButton
            icon={allMuted ? IconMuted : IconSound}
            label={allMuted ? 'Turn the videos’ own sound back on' : 'Silence the videos’ own sound'}
            pressed={allMuted}
            testId="animate-video-lane-mute"
            onClick={() => muteAll(clips, !allMuted)}
          />
        )}
      </ScopedTrackHeader>
      <div className={styles.track}>
        {clips.map((clip) => {
          const width = clip.seconds * px;
          return (
            <div
              key={clip.id}
              className={`${styles.block} ${clip.id === selectedId ? media.selected : ''} ${clip.missing === 'slot' ? media.slot : ''}`}
              data-lane="video"
              data-testid={`animate-video-clip-${clip.id}`}
              data-length-ms={String(Math.round(clip.seconds * MS_PER_SECOND))}
              data-selected={String(clip.id === selectedId)}
              data-reversed={String(clip.reversed === true)}
              data-muted={String(clip.muted === true)}
              data-missing={clip.missing ?? 'no'}
              style={{ left: clip.startS * px, width }}
              onPointerDown={() => selectVideoClip(clip.id)}
              onClick={clip.missing === 'slot' ? () => pickIntoSlot(clip.id) : undefined}
            >
              {!isPlayable(clip) ? null : kindOf(clip) === 'video' ? (
                <span className={media.filmstrip}>
                  <PieceFilmstrip
                    pieceId={clip.id}
                    source={{
                      mediaId: clip.url,
                      url: clip.url,
                      inMs: inMsOf(clip),
                      rate: speedOf(clip),
                    }}
                    widthPx={width}
                    pxPerSecond={px}
                  />
                </span>
              ) : (
                <img className={media.filmstrip} src={clip.url} alt="" style={{ objectFit: 'cover', width: '100%', height: '100%' }} />
              )}
              <span className={`${styles.blockText} ${media.clipLabel}`}>
                <span className={styles.blockTitle} data-testid={clip.missing === 'slot' ? `animate-video-slot-${clip.slot}` : undefined}>
                  {clip.missing === 'slot' ? slotLabel(clip) : clip.name}
                </span>
              </span>
              <VideoSoundBars clip={clip} widthPx={width} />
              {clip.muted && <IconMuted size={12} />}
              <VideoClipEdges clip={clip} pixelsPerSecond={px} />
            </div>
          );
        })}
        <ClipGaps
          spans={clips.map((clip) => ({
            startMs: clip.startS * MS_PER_SECOND,
            endMs: (clip.startS + clip.seconds) * MS_PER_SECOND,
          }))}
          pixelsPerSecond={px}
          testId="animate-video"
          onClose={(gap) => closeGap(new Set(clips.map((clip) => clip.id)), gap)}
        />
      </div>
    </div>
  );
}
