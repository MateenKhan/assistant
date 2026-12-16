import type { ComponentType } from 'react';
import type { ComposerTrack } from './composer-model';

export type HostFiles = {
  readonly get: (id: string) => Promise<Blob | null>;
  readonly put: (id: string, name: string, blob: Blob) => Promise<void>;
};

export type HostPlayback = {
  readonly playing: boolean;
  readonly playMs: number;
  readonly rate: number;
};

export type HostTransport = {
  readonly now: () => HostPlayback;
  readonly subscribe: (listener: (now: HostPlayback, before: HostPlayback) => void) => () => void;
  readonly pause: () => void;
};

export type SoundStage = {
  readonly input: AudioNode;
  readonly output: AudioNode;
  readonly release: () => void;
};

export type TrackSoundRef = {
  readonly trackId: string;
  readonly sound: unknown;
};

export type TrackShaper = {
  readonly key: (context: BaseAudioContext, trackId: string, sound: unknown) => string;

  readonly ready: (context: BaseAudioContext, trackId: string, sound: unknown) => boolean;
  readonly prepare: (context: BaseAudioContext, tracks: readonly TrackSoundRef[]) => Promise<void>;
  readonly stage: (context: BaseAudioContext, trackId: string, sound: unknown) => SoundStage | null;
  readonly subscribe: (listener: () => void) => () => void;
};

export type TrackSoundPanelProps = {
  readonly track: ComposerTrack;
};

export type TrackLaneArtProps = {
  readonly track: ComposerTrack;
  readonly widthPx: number;
};

export type ToolGridClasses = {
  readonly tools: string;
  readonly row: string;
};

export type TutorialShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

export type ComposerHost = {
  readonly toolGrid: ToolGridClasses | null;
  readonly files: HostFiles;
  readonly download: (blob: Blob, name: string) => void;
  readonly mayKeepMusic: () => boolean;
  readonly transport: HostTransport | null;
  readonly findBeatsMs: ((fileId: string) => Promise<readonly number[] | null>) | null;
  readonly drumBuffer: ((context: BaseAudioContext, name: string) => AudioBuffer | null) | null;
  readonly shaper: TrackShaper | null;
  readonly readTrackSound: (raw: unknown) => unknown;
  readonly TrackSoundPanel: ComponentType<TrackSoundPanelProps> | null;
  readonly TrackLaneArt?: ComponentType<TrackLaneArtProps> | null;
  readonly Timeline: ComponentType | null;
  readonly FileRowSlot?: ComponentType | null;
  readonly shareTutorial?: (() => Promise<TutorialShareOutcome>) | null;
  readonly togglePlay?: (() => void) | null;
  readonly musicFiles?: boolean;
  readonly snapMoveMs?: (trackId: string, startMs: number, lengthMs: number, deltaMs: number) => number;
  readonly snapDone?: () => void;
};

const memoryFiles = new Map<string, Blob>();

function saveByLink(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export const LOCAL_HOST: ComposerHost = {
  toolGrid: null,
  files: {
    get: (id) => Promise.resolve(memoryFiles.get(id) ?? null),
    put: (id, _name, blob) => {
      memoryFiles.set(id, blob);
      return Promise.resolve();
    },
  },
  download: saveByLink,
  mayKeepMusic: () => true,
  transport: null,
  findBeatsMs: null,
  drumBuffer: null,
  shaper: null,
  readTrackSound: () => undefined,
  TrackSoundPanel: null,
  Timeline: null,
};

let current: ComposerHost = LOCAL_HOST;

export function setComposerHost(host: ComposerHost): void {
  current = host;
}

export function composerHost(): ComposerHost {
  return current;
}
