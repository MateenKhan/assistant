import type { EventLooks } from '../event-kinds/event-look';
import type { TextTrack } from '../model/text-piece';
import type { Clip, Corner, VideoTrack } from '../model/timeline';
import type { Transition } from '../model/transition-types';
import type { OverlayJob } from '../overlays/overlay-piece';
import type { RichText } from '../text/rich-plan';
import type { AccentColours } from '../third-party/hyperframes/webgl';
import type { AdjustmentSpan } from './adjustment-spans';

export type JobTake = { readonly blob: Blob; readonly startMs: number };

export type JobLogo = { readonly image: ImageBitmap; readonly corner: Corner; readonly widthShare: number };

export type JobMusic = { readonly channels: Float32Array[]; readonly sampleRate: number };

export type JobText = {
  readonly image?: ImageBitmap;
  readonly rich?: RichText;
  readonly overlay?: OverlayJob;
  readonly width: number;
  readonly height: number;
};

export type JobFont = { readonly family: string; readonly bytes: ArrayBuffer };

export type FilmJob = {
  readonly clips: readonly Clip[];
  readonly videoLayers: readonly VideoTrack[];
  readonly textTracks: readonly TextTrack[];
  readonly texts: Readonly<Record<string, JobText>>;
  readonly fonts?: readonly JobFont[];
  readonly pieceSizes: Readonly<Record<string, { readonly width: number; readonly height: number }>>;
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  readonly lengthMs: number;
  readonly switchedOff: readonly string[];
  readonly background: string;
  readonly takes: Readonly<Record<string, JobTake>>;
  readonly images: Readonly<Record<string, ImageBitmap>>;
  readonly logo: JobLogo | null;
  readonly music: JobMusic | null;
  readonly transitions?: readonly Transition[];
  readonly eventLooks?: EventLooks;
  readonly adjustments?: readonly AdjustmentSpan[];
  readonly accents: AccentColours;
};

export type FilmFormat = { readonly extension: 'mp4' | 'webm'; readonly mimeType: string; readonly videoCodec: string };

export type Film = { readonly bytes: ArrayBuffer; readonly format: FilmFormat; readonly silent: boolean };

export type WorkerAsk = { readonly type: 'start'; readonly job: FilmJob };

export type WorkerAnswer =
  | { readonly type: 'progress'; readonly share: number }
  | { readonly type: 'done'; readonly film: Film }
  | { readonly type: 'failed'; readonly message: string; readonly unsupported: boolean };

export const FILM_NAME_PREFIX = 'cupboard-film';

export class UnsupportedHere extends Error {}
