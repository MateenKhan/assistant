import { createMatrixBuffer, FULL_BRIGHTNESS, fadeBrightness, fadeLengths, scaleMatrixInto } from '../effects/fade';
import { pieceColorMatrix } from '../effects/piece-matrix';
import { vignetteStrength } from '../effects/vignette';
import { type EventLooks, withEventLook } from '../event-kinds/event-look';
import { type ColorMatrix, isIdentityMatrix } from '../look/color-matrix';
import { textImageKey } from '../model/caption-turns';
import { filmLengthMs } from '../model/film-length';
import { type FrameStep, filmSteps, MS_PER_SECOND } from '../model/frames';
import { filmAt, type PictureOnScreen, picture as pictureAt } from '../model/on-screen';
import type { TextTrack } from '../model/text-piece';
import { type Clip, clipDurationMs, EMPTY_EDIT, type VideoTrack } from '../model/timeline';
import { isTrackOff } from '../model/track-switches';
import { MAIN_VIDEO_TRACK_ID } from '../model/tracks';
import type { Transition } from '../model/transition-types';
import { isNeutral, type Placement } from '../placement/placement';
import { type CanvasMatrix, placementMatrix, type Size } from '../placement/placement-geometry';
import { framedPicture } from '../plain/framed-step';
import type { FitMode } from '../plain/framing';
import { type AdjustmentSpan, withAdjustments } from './adjustment-spans';
import type { PixelBox } from './piece-box';

export const IDENTITY_CANVAS_MATRIX: CanvasMatrix = Object.freeze({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });

export type PictureSource =
  | { readonly kind: 'take'; readonly takeId: string; readonly sourceMs: number }
  | { readonly kind: 'image'; readonly imageId: string };

export type PictureStep = {
  readonly kind: 'picture';
  readonly trackId: string;
  readonly pieceKey: string;
  readonly source: PictureSource;
  readonly neutral: boolean;
  readonly matrix: CanvasMatrix;
  readonly colour: ColorMatrix | null;
  readonly vignette: number | null;
  readonly box: PixelBox;
  readonly brightness: number;
  readonly opacity: number;
  readonly fit?: FitMode;
};

export type PieceSizes = Readonly<Record<string, Size>>;

export type TextStep = {
  readonly kind: 'text';
  readonly trackId: string;
  readonly textId: string;
  readonly matrix: CanvasMatrix;
  readonly width: number;
  readonly height: number;
  readonly localMs: number;
  readonly pieceMs: number;
};

export type DrawStep = PictureStep | TextStep;

export type FrameBlend = { readonly kind: string; readonly progress: number };

export type FramePlan = {
  readonly frame: number;
  readonly timeMs: number;
  readonly blank: boolean;
  readonly steps: readonly DrawStep[];
  readonly blend?: FrameBlend;
};

export type PlannedFilm = {
  readonly clips: readonly Clip[];
  readonly videoLayers: readonly VideoTrack[];
  readonly textTracks: readonly TextTrack[];
  readonly lengthMs?: number;
  readonly switchedOff?: readonly string[];
  readonly transitions?: readonly Transition[];
  readonly eventLooks?: EventLooks;
  readonly adjustments?: readonly AdjustmentSpan[];
};

export type TextSizes = Readonly<Record<string, Size>>;

export function pieceKey(trackId: string, clipId: string): string {
  return `${trackId}/${clipId}`;
}

function sourceOf(clip: Clip, sourceMs: number | null): PictureSource {
  if (clip.kind === 'take') return { kind: 'take', takeId: clip.takeId, sourceMs: sourceMs ?? 0 };
  return { kind: 'image', imageId: clip.id };
}

function frameMatrix(placement: Placement, frame: Size): CanvasMatrix {
  return isNeutral(placement) ? IDENTITY_CANVAS_MATRIX : placementMatrix(placement, frame, frame);
}

function colourOf(picture: PictureOnScreen, brightness: number): ColorMatrix | null {
  const matrix = pieceColorMatrix(picture.look, picture.effects);
  const scaled = brightness === FULL_BRIGHTNESS ? matrix : scaleMatrixInto(createMatrixBuffer(), matrix, brightness);
  return isIdentityMatrix(scaled) ? null : scaled;
}

export function pictureStep(picture: PictureOnScreen, frame: Size, pieceSizes: PieceSizes): PictureStep {
  const effects = picture.effects;
  const brightness = fadeBrightness(picture.localMs / MS_PER_SECOND, clipDurationMs(picture.clip) / MS_PER_SECOND, fadeLengths(effects));
  const vignette = vignetteStrength(effects);
  const framed = framedPicture(picture, frame, pieceSizes[picture.clip.id]);
  return {
    kind: 'picture',
    trackId: picture.trackId,
    pieceKey: pieceKey(picture.trackId, picture.clip.id),
    source: sourceOf(picture.clip, picture.sourceMs),
    neutral: isNeutral(framed.placement),
    matrix: frameMatrix(framed.placement, frame),
    colour: colourOf(picture, brightness),
    vignette: vignette > 0 ? vignette : null,
    box: framed.box,
    brightness,
    opacity: picture.opacity,
    ...(framed.fit === 'fit' ? {} : { fit: framed.fit }),
  };
}

function textStep(
  trackId: string,
  textId: string,
  placement: Placement,
  size: Size | undefined,
  frame: Size,
  clock: { readonly localMs: number; readonly pieceMs: number },
): TextStep[] {
  if (!size || size.width <= 0 || size.height <= 0) return [];
  return [
    {
      kind: 'text',
      trackId,
      textId,
      matrix: placementMatrix(placement, size, frame),
      width: size.width,
      height: size.height,
      localMs: clock.localMs,
      pieceMs: clock.pieceMs,
    },
  ];
}

function mainPicture(clip: Clip, localMs: number, sourceMs: number | null): PictureOnScreen {
  return pictureAt(MAIN_VIDEO_TRACK_ID, clip, localMs, sourceMs);
}

function mainPictures(film: PlannedFilm, main: FrameStep | null): PictureOnScreen[] {
  return main ? [mainPicture(film.clips[main.clipIndex], main.localMs, main.sourceMs)] : [];
}

export function framePlans(film: PlannedFilm, fps: number, frame: Size, textSizes: TextSizes, pieceSizes: PieceSizes): FramePlan[] {
  const edit = {
    ...EMPTY_EDIT,
    clips: film.clips,
    videoLayers: film.videoLayers,
    textTracks: film.textTracks,
    switchedOff: film.switchedOff,
    transitions: film.transitions,
    eventLooks: film.eventLooks,
  };
  return filmSteps(film.clips, fps, film.lengthMs ?? filmLengthMs(edit)).map((step) => {
    const onScreen = filmAt(edit, step.timeMs);
    const layered = onScreen.pictures.filter((picture) => picture.trackId !== MAIN_VIDEO_TRACK_ID);
    const { blend } = onScreen;
    const main = blend
      ? onScreen.pictures.filter((picture) => picture.trackId === MAIN_VIDEO_TRACK_ID)
      : isTrackOff(edit, MAIN_VIDEO_TRACK_ID)
        ? []
        : mainPictures(film, step.main);
    const looked = withEventLook([...main, ...layered], film.eventLooks, step.timeMs);
    const steps: DrawStep[] = withAdjustments(looked, film.adjustments, step.timeMs).map((picture) =>
      pictureStep(picture, frame, pieceSizes),
    );
    for (const text of onScreen.texts)
      steps.push(
        ...textStep(text.trackId, textImageKey(text.item, text.localMs), text.placement, textSizes[text.item.id], frame, {
          localMs: text.localMs,
          pieceMs: text.item.lengthMs,
        }),
      );
    const plan = { frame: step.frame, timeMs: step.timeMs, blank: main.length === 0, steps };
    return blend ? { ...plan, blend: { kind: blend.kind, progress: blend.progress } } : plan;
  });
}
