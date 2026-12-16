import type { ComponentType } from 'react';
import type { FilmCodec } from './film-codec';
import type { AnimateDraggable, AnimateToolRow } from './tool-row';

export type VideoEditorHost = {
  readonly title: string;
  readonly rows: readonly AnimateToolRow[];
  readonly Stage: ComponentType;
  readonly Picture: ComponentType;
  readonly PathEditor: ComponentType<{ readonly layout?: 'phone' }> | null;
  readonly Inspector: ComponentType | null;
  readonly close: (() => void) | null;
  readonly scene: boolean;
  readonly linkCamera: () => Promise<void>;
  readonly film: () => Promise<FilmCodec>;
  readonly opensProjectAtStart: boolean;
  readonly retake: (() => void) | null;
  readonly ensureAccount: () => void;
};

export type VideoEditorClasses = {
  readonly screen: string;
  readonly header: string;
  readonly headerTitle: string;
  readonly close: string;
  readonly toolSpace: string;
};

export type VideoEditorParts = {
  readonly classes: VideoEditorClasses;
  readonly usePhone: () => boolean;
  readonly Desktop: ComponentType;
  readonly Phone: ComponentType;
  readonly History: ComponentType;
  readonly Export: ComponentType;
  readonly Keeper: ComponentType;
};

const NO_HOST = 'No video editor host is installed';
const NO_PARTS = 'No video editor parts are installed';

let host: VideoEditorHost | null = null;
let parts: VideoEditorParts | null = null;

export function setVideoEditorHost(next: VideoEditorHost): void {
  host = next;
}

export function videoEditorHost(): VideoEditorHost {
  if (!host) throw new Error(NO_HOST);
  return host;
}

export function clipInspector(): ComponentType | null {
  return host?.Inspector ?? null;
}

export function ensureAccount(): void {
  host?.ensureAccount();
}

export function sceneInFilm(): boolean {
  return host?.scene ?? true;
}

export function setVideoEditorParts(next: VideoEditorParts): void {
  parts = next;
}

export function videoEditorParts(): VideoEditorParts {
  if (!parts) throw new Error(NO_PARTS);
  return parts;
}

export type CameraShotCard = AnimateDraggable & { readonly searchWords: readonly string[] };

export type CameraShots = {
  readonly Hint: ComponentType;
  readonly cards: () => readonly CameraShotCard[];
};

let cameraShotsLoader: (() => Promise<CameraShots>) | null = null;

export function setCameraShots(load: () => Promise<CameraShots>): void {
  cameraShotsLoader = load;
}

export function cameraShotsLoad(): (() => Promise<CameraShots>) | null {
  return cameraShotsLoader;
}
