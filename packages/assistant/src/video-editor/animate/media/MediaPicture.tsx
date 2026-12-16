import { type CSSProperties, type RefObject, useEffect, useId, useRef, useState } from 'react';
import { adjustmentAt, useAdjustments } from '../adjust/adjustment-store';
import { useAnimate } from '../animate-store';
import { createMatrixBuffer, fadeBrightness, fadeLengths, scaleMatrixInto } from '../legacy/cutting-room/effects/fade';
import type { PieceEffect } from '../legacy/cutting-room/effects/piece-effects';
import { pieceColorMatrix } from '../legacy/cutting-room/effects/piece-matrix';
import { vignetteStrength } from '../legacy/cutting-room/effects/vignette';
import { vignetteCssBackground } from '../legacy/cutting-room/effects/vignette-overlay';
import type { Look } from '../legacy/cutting-room/look/look';
import { NEUTRAL_LOOK } from '../legacy/cutting-room/look/look';
import type { Placement } from '../legacy/cutting-room/placement/placement';
import { blurredSidesFilter, fitOf } from '../legacy/cutting-room/plain/framing';
import { SafeAreaOverlay } from '../legacy/cutting-room/plain/safe-area-overlay';
import { useSoundSettings } from '../sound/sound-settings';
import { setElementGain } from '../sound/video-gain';
import { lineGainAt } from '../sound/volume-line';
import { useStackedTopFirst } from '../tracks/track-stack';
import { trackOfClip, useTracks } from '../tracks/track-store';
import { clipAt, isPlayable, kindOf, speedOf, useVideoClips, type VideoClip } from '../video-clips';
import { heardVolume, motionOf, sourceSecondsAt } from './clip-piece';
import { useChosenFrame } from './film-frame';
import { cropClipPath, fittedSize } from './fitted-size';
import { maskBoxAt, maskSvgDataUrl } from './mask-model';
import { MaskOverlay } from './MaskOverlay';
import styles from './media.module.css';
import { useAnimateMedia } from './media-store';
import { useScrubCover } from './scrub-cover';
import { TakePreviewSheet } from './TakePreviewSheet';
import { TransformHandles } from './TransformHandles';
import { type BoxSize, useElementSize } from './use-element-size';

const MS_PER_SECOND = 1000;
const DRIFT_SECONDS = 0.25;
const SEEK_SECONDS = 1 / 60;
const PERCENT = 100;
const MS_PER_LINE_SECOND = 1000;
const OBJECT_FIT = { fit: 'contain', fill: 'cover', blur: 'contain' } as const;

export function placementTransform(placement: Placement, unit: number): string {
  return `translate(${placement.x * unit}px, ${placement.y * unit}px) rotate(${placement.rotationDegrees}deg) scale(${placement.scalePercent / PERCENT})`;
}

function useClipTime(videos: readonly RefObject<HTMLVideoElement>[], clip: VideoClip, localS: number, playing: boolean): void {
  const wanted = sourceSecondsAt(clip, localS);
  const runs = playing && !clip.reversed;
  useEffect(() => {
    for (const { current: element } of videos) {
      if (!element) continue;
      const off = Math.abs(element.currentTime - wanted);
      if ((!runs && off > SEEK_SECONDS) || off > DRIFT_SECONDS) element.currentTime = wanted;
    }
  });
  useEffect(() => {
    for (const { current: element } of videos) {
      if (!element) continue;
      element.playbackRate = speedOf(clip);
      if (runs) void element.play().catch(() => undefined);
      else element.pause();
    }
  });
}

/** The clip's effects with any adjustment layer on at this moment stacked on them, as the export does. */
function useAdjustedLook(clip: VideoClip, localS: number): { readonly look: Look; readonly effects: readonly PieceEffect[] } {
  const layers = useAdjustments((state) => state.layers);
  const adjusted = adjustmentAt(layers, clip.startS + localS);
  const own = clip.effects ?? [];
  return adjusted ? { look: adjusted.look, effects: [...own, ...adjusted.effects] } : { look: NEUTRAL_LOOK, effects: own };
}

function useFilterValues(clip: VideoClip, localS: number): string {
  const buffer = useRef(createMatrixBuffer());
  const { look, effects } = useAdjustedLook(clip, localS);
  const matrix = pieceColorMatrix(look, [...effects]);
  // Fades are the clip's own, not the adjustment layer's.
  const brightness = fadeBrightness(localS, clip.seconds, fadeLengths(clip.effects ?? []));
  return scaleMatrixInto(buffer.current, matrix, brightness).join(' ');
}

function ClipView({ clip, frame }: { readonly clip: VideoClip; readonly frame: BoxSize }): JSX.Element {
  const playMs = useAnimate((state) => state.playMs);
  const playing = useAnimate((state) => state.playing);
  const localS = playMs / MS_PER_SECOND - clip.startS;
  const main = useRef<HTMLVideoElement>(null);
  const back = useRef<HTMLVideoElement>(null);
  const [natural, setNatural] = useState<BoxSize | null>(null);
  const filterId = `animate-media-filter-${useId().replace(/:/g, '')}`;
  const values = useFilterValues(clip, localS);
  const fit = fitOf(clip);
  const photo = kindOf(clip) === 'photo';
  useClipTime([main, back], clip, localS, playing);
  const line = useSoundSettings((state) => state.lines?.[clip.id]);
  const scrubCanvas = useScrubCover(clip.url, sourceSecondsAt(clip, localS), playing, !photo);
  useEffect(() => {
    const element = main.current;
    if (!element) return;
    const volume = heardVolume(clip) * lineGainAt(line, localS * MS_PER_LINE_SECOND);
    setElementGain(element, volume);
  }, [clip, line, localS]);
  const motion = motionOf(clip, localS);
  const unit = Math.min(frame.width, frame.height);
  const maskUrl = clip.mask ? maskSvgDataUrl(clip.mask, maskBoxAt(clip.mask, localS)) : undefined;
  const layerStyle: CSSProperties = {
    objectFit: OBJECT_FIT[fit],
    transform: placementTransform(motion.placement, unit),
    opacity: motion.opacity,
    filter: `url(#${filterId})`,
    clipPath: cropClipPath(clip.crop, fittedSize(natural, frame, fit), frame),
    ...(maskUrl
      ? {
          maskImage: maskUrl,
          WebkitMaskImage: maskUrl,
          maskSize: '100% 100%',
          WebkitMaskSize: '100% 100%',
          maskRepeat: 'no-repeat',
          WebkitMaskRepeat: 'no-repeat',
        }
      : {}),
  };
  const strength = vignetteStrength([...useAdjustedLook(clip, localS).effects]);
  const media = photo ? (
    <img
      className={styles.layer}
      style={layerStyle}
      src={clip.url}
      alt=""
      onLoad={(event) =>
        setNatural({
          width: event.currentTarget.naturalWidth,
          height: event.currentTarget.naturalHeight,
        })
      }
      data-testid="animate-video-picture"
      data-clip={clip.id}
    />
  ) : (
    <video
      ref={main}
      className={styles.layer}
      style={layerStyle}
      src={clip.url}
      playsInline
      preload="auto"
      onLoadedMetadata={(event) =>
        setNatural({
          width: event.currentTarget.videoWidth,
          height: event.currentTarget.videoHeight,
        })
      }
      data-testid="animate-video-picture"
      data-clip={clip.id}
    />
  );
  const backdropStyle: CSSProperties = {
    filter: `${blurredSidesFilter(frame)} url(#${filterId})`,
  };
  return (
    <>
      <svg className={styles.filters} aria-hidden="true">
        <filter id={filterId} colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values={values} />
        </filter>
      </svg>
      {fit === 'blur' &&
        (photo ? (
          <img className={styles.backdrop} style={backdropStyle} src={clip.url} alt="" aria-hidden="true" />
        ) : (
          <video
            ref={back}
            className={styles.backdrop}
            style={backdropStyle}
            src={clip.url}
            muted
            playsInline
            preload="auto"
            aria-hidden="true"
          />
        ))}
      {media}
      {!photo && (
        <canvas
          ref={scrubCanvas}
          className={`${styles.layer} ${styles.scrubCover}`}
          style={layerStyle}
          data-testid="animate-media-scrub-cover"
        />
      )}
      {strength > 0 && <div className={styles.vignette} style={{ background: vignetteCssBackground(strength) }} />}
      <TransformHandles clip={clip} localS={localS} frame={frame} natural={natural} fit={fit} />
      <MaskOverlay clip={clip} localS={localS} frame={frame} />
    </>
  );
}

const FRAME_GUIDE: CSSProperties = {
  outline: '1px solid rgba(255, 255, 255, 0.75)',
  boxShadow: '0 0 0 100vmax rgba(0, 0, 0, 0.6)',
};

function frameStyle(shapeSize: BoxSize | null, box: BoxSize): CSSProperties | undefined {
  if (!shapeSize || box.width <= 0 || box.height <= 0) return undefined;
  const scale = Math.min(box.width / shapeSize.width, box.height / shapeSize.height);
  return { width: shapeSize.width * scale, height: shapeSize.height * scale };
}

export function MediaPicture(): JSX.Element | null {
  const clips = useStackedTopFirst(
    'video',
    useVideoClips((state) => state.clips),
  );
  const tracks = useTracks();
  const visibleClips = clips.filter((item) => !tracks.hidden?.[trackOfClip(tracks, 'video', item.id)]);
  const previewing = useVideoClips((state) => state.previewId !== null);
  const playMs = useAnimate((state) => state.playMs);
  const shape = useAnimateMedia((state) => state.shape);
  const [outer, box] = useElementSize<HTMLDivElement>();
  const [inner, frame] = useElementSize<HTMLDivElement>();
  const clip = clipAt(visibleClips, playMs / MS_PER_SECOND);
  const size = useChosenFrame();
  if (!clip && !size && !previewing) return <SafeAreaOverlay />;
  return (
    <div
      ref={outer}
      className={styles.frame}
      style={{ background: 'transparent', inset: 0 }}
      data-testid="animate-media-stage"
      data-shape={shape ?? 'original'}
    >
      <div
        ref={inner}
        className={`${styles.frame} ${size ? '' : styles.frameWhole}`}
        style={{
          ...frameStyle(size, box),
          background: clip ? '#000' : 'transparent',
          // The film's frame, as in Premiere's Program Monitor: its edge drawn, everything outside it dimmed.
          ...(size ? FRAME_GUIDE : {}),
        }}
        data-testid="animate-media-frame"
      >
        {clip && isPlayable(clip) && <ClipView key={clip.id} clip={clip} frame={frame} />}
        <SafeAreaOverlay />
      </div>
      {previewing && <TakePreviewSheet />}
    </div>
  );
}
