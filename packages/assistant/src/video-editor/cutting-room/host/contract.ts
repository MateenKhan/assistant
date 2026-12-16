import type { ComponentType } from 'react';
import type * as Button from './button';
import type * as CurveGraph from './curve-graph';
import type * as Fields from './fields';
import type * as Gestures from './gestures';
import type * as Icons from './icons';
import type * as Keys from './keys';
import type * as Notices from './notices';
import type { DownloadListener } from './takes';

export type EditorGateId = 'film-hfr-export' | 'film-event-list' | 'film-music-maker' | 'film-editor' | 'film-export';

export type EditorKit = typeof Button & typeof CurveGraph & typeof Fields & typeof Gestures & typeof Icons & typeof Keys & typeof Notices;

export type EditorAccount = {
  readonly passGate: (id: EditorGateId) => boolean;
  readonly useGateLocked: (id: EditorGateId) => boolean;
  readonly filmSecondsLimit: () => number;
  readonly useFilmSecondsLimit: () => number;
};

export type GateMark = { readonly locked: boolean; readonly tooltip: string | null; readonly href: string | null };

export type PlanPromptProps = { readonly gate: EditorGateId | null; readonly close: () => void };

export type EditorPlan = EditorAccount & {
  readonly useMark: (id: EditorGateId) => GateMark;
  readonly onLocked: (id: EditorGateId) => void;
  readonly Prompt?: ComponentType<PlanPromptProps>;
};

export type LockedLink = {
  readonly url: string;
  readonly text: string;
  readonly hiddenText: string;
  readonly show: boolean;
  readonly open: (url: string) => void;
};

export type EditorUser = {
  readonly useSignedIn: () => boolean;
  readonly signedIn: () => boolean;
  readonly signIn: () => void;
};

export type CloudEntry = { readonly id: string; readonly name: string; readonly updatedMs: number };

export type CloudShelf = {
  readonly list: () => Promise<readonly CloudEntry[]>;
  readonly read: (id: string) => Promise<unknown>;
  readonly write: (id: string, doc: unknown) => Promise<void>;
  readonly remove: (id: string) => Promise<void>;
};

export type SharedRef = { readonly token: string } | { readonly username: string; readonly slug: string; readonly code: string };

export type CloudMedia = {
  readonly upload: (blob: Blob, name: string) => Promise<string>;
  readonly read: (id: string) => Promise<Blob | null>;
  readonly sharedRead: (ref: SharedRef, id: string) => Promise<Blob | null>;
};

export type EditorCloud = { readonly projects?: CloudShelf; readonly presets?: CloudShelf; readonly media?: CloudMedia };

export type EditorStorage = { readonly databaseName: string; readonly keyPrefix: string; readonly cloud?: EditorCloud };

export type ShareLink = { readonly ref: SharedRef; readonly title: string; readonly url: string };

export type SharePopProps = {
  readonly shared?: { readonly ref: SharedRef; readonly title: string };
  readonly design?: { readonly id: string; readonly title: string };
  readonly onClose: () => void;
  readonly copiedLine?: boolean;
};

export type EditorShare = {
  readonly createLink: (filmId: string, title: string) => Promise<ShareLink | null>;
  readonly readLink: (ref: SharedRef) => Promise<unknown>;
  readonly revokeLink: (ref: SharedRef) => Promise<boolean>;
  readonly listLinks: () => Promise<readonly ShareLink[]>;
  readonly pageFor: (filmRef: SharedRef) => string;
  readonly refOf?: (search: string) => SharedRef | null;
  readonly editorPath?: string;
  readonly Pop?: ComponentType<SharePopProps>;
};

export type EditorSongs = {
  readonly save: (name: string, music: unknown) => Promise<string | null>;
  readonly list: () => Promise<readonly CloudEntry[]>;
  readonly share: (songId: string) => Promise<string | null>;
  readonly listen: (search: string) => Promise<unknown>;
  readonly Buttons?: ComponentType;
};

export type ClipSpan = { readonly startMs: number; readonly endMs: number };

export type EditorTrackKind = {
  readonly kind: string;
  readonly label: string;
  readonly clipIds: () => readonly string[];
  readonly span: (clipId: string) => ClipSpan | null;
  readonly place: (clipId: string, startMs: number) => void;
  readonly addRow: () => void;
};

export type EditorFilmPart = {
  readonly id: string;
  readonly stores: readonly string[];
  readonly kept: () => boolean;
  readonly write: () => unknown;
  readonly read: (raw: unknown) => void;
  readonly hasContent: (raw: unknown) => boolean;
};

export type EditorFontEntry = { readonly family: string; readonly file: string };

export type EditorFonts = {
  readonly list: () => readonly EditorFontEntry[];
  readonly resolveUrl: (entry: EditorFontEntry) => string;
};

export type EditorTheme = { readonly className: string; readonly tokens: Readonly<Record<string, string>> };

export type EditorAnalytics = { readonly fileShared: (kind: string) => void };

export type ColourPickerProps = { readonly value: string; readonly onChange: (value: string) => void };

export type GlossaryProps = { readonly term: string };

export type EditorHelp = { readonly Glossary: ComponentType<GlossaryProps> };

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
  readonly account: EditorPlan;
  readonly plan: EditorPlan;
  readonly lockedLink: LockedLink;
  readonly closable: boolean;
  readonly storage: EditorStorage;
  readonly fileExtension: string;
  readonly fileKind: string;
  readonly user?: EditorUser;
  readonly share?: EditorShare;
  readonly songs?: EditorSongs;
  readonly tracks?: readonly EditorTrackKind[];
  readonly filmParts?: readonly EditorFilmPart[];
  readonly soundLibraryUrl?: string;
  readonly fonts?: EditorFonts;
  readonly theme?: EditorTheme;
  readonly analytics?: EditorAnalytics;
  readonly colourPicker?: ComponentType<ColourPickerProps>;
  readonly help?: EditorHelp;
  readonly shots?: EditorShots;
  readonly takes?: EditorTakes;
  readonly recording?: EditorRecording;
  readonly soundKindsFirst?: readonly string[];
  readonly camera?: () => Promise<EditorCamera>;
  readonly scene?: EditorSceneBridge;
  readonly reportError?: (error: unknown) => void;
}

export interface VideoEditorHost extends Partial<Omit<EditorHost, 'name' | 'account' | 'plan' | 'lockedLink' | 'storage'>> {
  readonly name: string;
  readonly plan?: EditorPlan;
  readonly account?: EditorAccount;
  readonly lockedLink?: Partial<LockedLink>;
  readonly storage?: Partial<EditorStorage>;
}
