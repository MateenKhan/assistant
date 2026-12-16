import type { ComponentType } from 'react';
import type * as Button from './button';
import type * as CurveGraph from './curve-graph';
import type * as Fields from './fields';
import type * as Gestures from './gestures';
import type * as Icons from './icons';
import type * as Keys from './keys';
import type * as Notices from './notices';
import type { DownloadListener } from './takes';

export type EditorGateId = 'film-hfr-export' | 'film-event-list' | 'film-music-maker';

export type EditorKit = typeof Button & typeof CurveGraph & typeof Fields & typeof Gestures & typeof Icons & typeof Keys & typeof Notices;

export type EditorAccount = {
  readonly passGate: (id: EditorGateId) => boolean;
  readonly useGateLocked: (id: EditorGateId) => boolean;
  readonly filmSecondsLimit: () => number;
  readonly useFilmSecondsLimit: () => number;
};

export type AppShot = { readonly id: string; readonly name: string; readonly seconds: number };

export type ShotTake = { readonly blob: Blob; readonly name: string };

export type ShotRecorder = (shotId: string, signal: AbortSignal) => Promise<ShotTake>;

export type EditorShots = {
  readonly list: () => Promise<readonly AppShot[]>;
  readonly record: ShotRecorder;
};

export type EditorTakes = {
  readonly listen: (listener: DownloadListener) => () => void;
};

export type EditorRecording = {
  readonly useBusy: () => boolean;
};

export type CameraToolId = 'shot' | 'speed' | 'keyframe' | 'events';

export type CameraToolProps = { readonly tool: CameraToolId; readonly close: () => void };

export type PictureSize = { readonly width: number; readonly height: number };

export type CameraEventMark = {
  readonly key: string;
  readonly eventId: number;
  readonly turn: number;
  readonly moveMs: number;
  readonly kindId: string;
  readonly label: string;
  readonly icon: (props: Icons.IconProps) => JSX.Element;
};

export type CameraEventAddProps = { readonly close: () => void };

export type CameraEventEditProps = { readonly eventId: number; readonly close: () => void };

export type CameraEvents = {
  readonly marks: () => readonly CameraEventMark[];
  readonly beatsMs: () => readonly number[];
  readonly onChange: (listener: () => void) => () => void;
  readonly shift: (eventId: number, byMs: number) => void;
  readonly canAdd: () => boolean;
  readonly Add: ComponentType<CameraEventAddProps>;
  readonly Edit: ComponentType<CameraEventEditProps>;
};

export type CameraToolIcons = {
  readonly shot: (props: Icons.IconProps) => JSX.Element;
  readonly events: (props: Icons.IconProps) => JSX.Element;
};

export type EditorCamera = {
  readonly start: () => Promise<boolean>;
  readonly stop: () => void;
  readonly lengthMs: () => number;
  readonly onLength: (listener: (lengthMs: number) => void) => () => void;
  readonly seek: (moveMs: number) => void;
  readonly paint: (target: HTMLCanvasElement) => () => void;
  readonly pictureSize: () => PictureSize | null;
  readonly Tools: ComponentType<CameraToolProps>;
  readonly film: (signal: AbortSignal) => Promise<ShotTake>;
  readonly events: CameraEvents;
  readonly icons: CameraToolIcons;
};

export type EditorSceneBridge = {
  readonly exportScene: () => Promise<unknown>;
  readonly importScene: (doc: unknown) => Promise<boolean>;
};

export interface EditorHost {
  readonly name: string;
  readonly account: EditorAccount;
  readonly closable: boolean;
  readonly shots?: EditorShots;
  readonly takes?: EditorTakes;
  readonly recording?: EditorRecording;
  readonly soundKindsFirst?: readonly string[];
  readonly camera?: () => Promise<EditorCamera>;
  readonly scene?: EditorSceneBridge;
}
