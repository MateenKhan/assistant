import { createElement, lazy, Suspense } from 'react';
import { downloadBlob } from '../export/capture/download';
import {
  type ComposerHost,
  type HostPlayback,
  hidePads,
  setComposerHost,
  type TrackShaper,
  type TrackSoundPanelProps,
} from '../packages/composer';
import { useAnimate } from './animate-store';
import { ensureAccount } from './animate-surface';
import { drumBuffer } from './legacy/cutting-room/drums/drum-voice';
import { needsWorklets, releaseChain } from './legacy/cutting-room/equaliser/eq-chain';
import { type Equaliser, isFlat } from './legacy/cutting-room/equaliser/equaliser';
import { ensureFxWorklets } from './legacy/cutting-room/equaliser/hyperframes/fx-worklet-loader';
import { readEqualiser } from './legacy/cutting-room/equaliser/saved-equaliser';
import { editorHost } from './legacy/cutting-room/host/current';
import { keptStore } from './legacy/cutting-room/storage/take-store';
import toolStyles from './legacy/cutting-room/tools/tool-row-styles';
import { rhythmWhenFound } from './legacy/cutting-room/waves/wave-cache';
import { hasTrackLine, trackLineStage } from './sound/line-stage';
import { heardEqualiser } from './sound/noise';
import { heardChain, plainMark, whenWorkletsArrive } from './sound/sound-chain';
import { useSoundSettings } from './sound/sound-settings';
import { TrackSoundBars } from './sound/TrackSoundBars';
import { showSnapGuide, snappedDeltaMs, snapTargetsMs } from './tracks/snap-targets';
import { COMPOSER_TOOL_ID } from './use-composing';

const FLAT_KEY = 'flat';
const GATE = 'film-music-maker';

const TrackSoundLazy = lazy(() =>
  import('./ComposerTrackSound').then((module) => ({
    default: module.ComposerTrackSound,
  })),
);

function TrackSoundPanel(props: TrackSoundPanelProps): JSX.Element {
  return createElement(Suspense, { fallback: null }, createElement(TrackSoundLazy, props));
}

export function trackEqualiser(trackId: string, sound: unknown): Equaliser | undefined {
  return heardEqualiser(sound as Equaliser | undefined, useSoundSettings.getState().noise[trackId]);
}

const shaperListeners = new Set<() => void>();

function wakeShaper(): void {
  for (const listener of shaperListeners) listener();
}

const shaper: TrackShaper = {
  key: (context, trackId, sound) => {
    const equaliser = trackEqualiser(trackId, sound);
    const base = !equaliser || isFlat(equaliser) ? FLAT_KEY : `${JSON.stringify(equaliser)}${plainMark(context, equaliser)}`;
    return hasTrackLine(trackId) ? `${base}:line` : base;
  },
  ready: () => true,
  prepare: async (context, tracks) => {
    if (tracks.some((one) => needsWorklets(trackEqualiser(one.trackId, one.sound)))) await ensureFxWorklets(context);
  },
  stage: (context, trackId, sound) => {
    const equaliser = trackEqualiser(trackId, sound);
    const line = hasTrackLine(trackId) ? trackLineStage(context, trackId) : null;
    if (!equaliser || isFlat(equaliser)) return line;
    const chain = heardChain(context, equaliser);
    whenWorkletsArrive(context, equaliser, wakeShaper);
    if (line) chain.output.connect(line.input);
    return {
      input: chain.input,
      output: line ? line.output : chain.output,
      release: () => {
        releaseChain(chain);
        line?.release();
      },
    };
  },
  subscribe: (listener) => {
    shaperListeners.add(listener);
    const stop = useSoundSettings.subscribe(listener);
    return () => {
      shaperListeners.delete(listener);
      stop();
    };
  },
};

function playbackOf(state: { playing: boolean; playMs: number; playRate: number }): HostPlayback {
  return { playing: state.playing, playMs: state.playMs, rate: state.playRate };
}

function mayKeepMusic(): boolean {
  ensureAccount();
  return editorHost().account.passGate(GATE);
}

function snapComposerMove(trackId: string, startMs: number, lengthMs: number, deltaMs: number): number {
  const found = snappedDeltaMs(snapTargetsMs(trackId), startMs, lengthMs, deltaMs, 'body');
  showSnapGuide(found.guideMs);
  return found.deltaMs;
}

export const INTERIOR_COMPOSER_HOST: ComposerHost = {
  snapMoveMs: snapComposerMove,
  snapDone: () => showSnapGuide(null),
  files: {
    get: async (id) => (await (await keptStore()).file(id))?.blob ?? null,
    put: async (id, name, blob) => (await keptStore()).putFile({ id, name, blob }),
  },
  download: downloadBlob,
  mayKeepMusic,
  transport: {
    now: () => playbackOf(useAnimate.getState()),
    subscribe: (listener) => useAnimate.subscribe((state, before) => listener(playbackOf(state), playbackOf(before))),
    pause: () => useAnimate.setState({ playing: false }),
  },
  findBeatsMs: async (fileId) => (await rhythmWhenFound({ from: 'file', id: fileId }))?.beatsMs ?? null,
  drumBuffer: (context, name) => drumBuffer(context, name as Parameters<typeof drumBuffer>[1]),
  shaper,
  readTrackSound: (raw) => readEqualiser(raw),
  TrackSoundPanel,
  TrackLaneArt: TrackSoundBars,
  Timeline: null,
  toolGrid: { tools: toolStyles.tools, row: toolStyles.row },
};

export function toolPicked(id: string | null): void {
  if (id !== COMPOSER_TOOL_ID) hidePads();
}

export function installComposerHost(): void {
  setComposerHost(INTERIOR_COMPOSER_HOST);
}
