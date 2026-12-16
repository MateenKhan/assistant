import { sharedAudioContext } from './audio-unlock';
import {
  audibleTracks,
  BEATS_PER_BAR,
  beatMs,
  COUNT_IN_BEATS,
  type ComposerNote,
  type ComposerTrack,
  DEFAULT_TRACK_VOLUME,
  type FavouriteKit,
  filmHitsInWindow,
  foldedMs,
  hitsInWindow,
  MIN_LOOP_MS,
  MS_PER_SECOND,
  snappedMs,
} from './composer-model';
import { addTrack, freshId, useComposer } from './composer-store';
import { patchComposerUi, useComposerUi } from './composer-ui';
import { FAVOURITES_INSTRUMENT, type PadSource, soundOfPad } from './favourites';
import { noiseBuffer } from './hit-voices';
import { composerHost } from './host-port';
import { heardType } from './instrument-types';
import { bendsPitch, heardAllNotes, heardChords, instrumentRow, showsKeyboard } from './instruments';
import { type MixGraph, mixGraph, playPad, startPad } from './mix-graph';
import { noteFadeCurve, pieceFades } from './piece-fades';
import { loadAllSamples } from './sample-voices';
import type { HeldNote } from './synth-voice';

const LOOKAHEAD_S = 0.2;
const LATE_LIMIT_S = 0.3;
const TAP_AHEAD_S = 0.01;
const TICK_MS = 25;
const START_DELAY_S = 0.08;
const EARLY_TAP_S = 0.15;
const SEEK_JUMP_MS = 180;
const CLICK_HZ = 1650;
const ACCENT_HZ = 2200;
const CLICK_LEVEL = 0.22;
const CLICK_DECAY_S = 0.02;
const BEAT_EDGE_S = 1e-6;
const MOST_PRESS_LAG_MS = 500;
const KEEP_SOURCES_S = 4;
const MOST_SOUNDING = 512;
const BEND_STEP_MS = 30;
const MOST_BEND_VALUES = 400;

type Clock =
  | { readonly kind: 'jam'; readonly anchor: number }
  | {
      readonly kind: 'film';
      readonly anchor: number;
      readonly originMs: number;
      readonly rate: number;
    };

type Take = {
  readonly instrument: string;
  readonly type: string;
  readonly octave: number;
  readonly bpm: number;
  readonly kit?: FavouriteKit;
  readonly allNotes: boolean;
  startAt: number;
  startPerfMs: number;
  clickFrom: number;
  countBeats: number;
  readonly taps: Tap[];
};

type Tap = { readonly pad: number; readonly ms: number; holdMs?: number; readonly chord?: true; bend?: number[] };

type Sounding = {
  readonly at: number;
  readonly sources: AudioScheduledSourceNode[];
};

type Holding = {
  readonly note: HeldNote;
  readonly at: number;
  readonly pressedMs: number;
  readonly tap: Tap | null;
  readonly bends: boolean;
};

let context: AudioContext | null = null;
let graph: MixGraph | null = null;
let clock: Clock | null = null;
let take: Take | null = null;
let scheduledTo = 0;
let timer: ReturnType<typeof setInterval> | null = null;
let sounding: Sounding[] = [];
let lastFilmMs = 0;
const holding = new Map<string, Holding>();
let levelWatches: (() => void)[] = [];
const pressListeners = new Set<(pad: number, perfMs: number, holdKey: string | undefined) => void>();
const liftListeners = new Set<(holdKey: string, perfMs: number) => void>();

export function onPadPress(listener: (pad: number, perfMs: number, holdKey: string | undefined) => void): () => void {
  pressListeners.add(listener);
  return () => pressListeners.delete(listener);
}

export function onPadLift(listener: (holdKey: string, perfMs: number) => void): () => void {
  liftListeners.add(listener);
  return () => liftListeners.delete(listener);
}

export function audioReady(): AudioContext {
  if (!context) {
    context = sharedAudioContext();
    graph = mixGraph(context, context.destination);
    graph.setLevels(useComposer.getState().tracks);
    levelWatches = [useComposer.subscribe((state) => graph?.setLevels(state.tracks))];
    const shaperWatch = composerHost().shaper?.subscribe(() => graph?.setLevels(useComposer.getState().tracks));
    if (shaperWatch) levelWatches.push(shaperWatch);
    void loadAllSamples(useComposer.getState());
  }
  sharedAudioContext();
  return context;
}

export function warmAudio(): void {
  noiseBuffer(audioReady());
}

function liveType(instrument: string): string {
  const ui = useComposerUi.getState();
  const picked = useComposer.getState().tracks.find((one) => one.id === ui.selectedTrackId);
  return heardType(instrument, picked, ui.types[instrument]);
}

function liveAllNotes(instrument: string): boolean {
  const ui = useComposerUi.getState();
  const picked = useComposer.getState().tracks.find((one) => one.id === ui.selectedTrackId);
  return heardAllNotes(instrument, picked, ui.allNotes, showsKeyboard(instrument, ui.fullScreen, ui.editing || ui.tutoring));
}

function keep(at: number, sources: AudioScheduledSourceNode[]): void {
  if (sources.length === 0) return;
  if (sounding.length >= MOST_SOUNDING) {
    const now = context?.currentTime ?? 0;
    sounding = sounding.filter((each) => each.at > now - KEEP_SOURCES_S);
  }
  sounding.push({ at, sources });
}

function silenceFuture(): void {
  const now = context?.currentTime ?? 0;
  for (const each of sounding) {
    if (each.at <= now) continue;
    for (const source of each.sources) {
      try {
        source.stop();
      } catch {
        continue;
      }
    }
  }
  sounding = sounding.filter((each) => each.at <= now && each.at > now - KEEP_SOURCES_S);
}

function click(at: number, accent: boolean): void {
  if (!context || !graph) return;
  const oscillator = context.createOscillator();
  oscillator.frequency.value = accent ? ACCENT_HZ : CLICK_HZ;
  const gain = context.createGain();
  gain.gain.setValueAtTime(CLICK_LEVEL, at);
  gain.gain.setTargetAtTime(0, at, CLICK_DECAY_S);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(at);
  oscillator.stop(at + CLICK_DECAY_S * 8);
  keep(at, [oscillator]);
}

function scheduleClicks(from: number, until: number): void {
  if (!take || !useComposerUi.getState().click) return;
  const beatS = beatMs(take.bpm) / MS_PER_SECOND;
  const first = Math.ceil((from - take.clickFrom) / beatS - BEAT_EDGE_S);
  for (let index = Math.max(0, first); ; index += 1) {
    const at = take.clickFrom + index * beatS;
    if (at >= until) break;
    if (at >= from) click(at, (index - take.countBeats) % BEATS_PER_BAR === 0);
  }
}

function scheduleTrack(track: ComposerTrack, from: number, until: number, soonest: number): void {
  if (!context || !graph || !clock) return;
  const music = useComposer.getState();
  const out = graph.bus(track.id);
  if (clock.kind === 'jam') {
    const anchor = clock.anchor;
    for (const hit of hitsInWindow(track, (from - anchor) * MS_PER_SECOND, (until - anchor) * MS_PER_SECOND)) {
      const sound = soundOfPad(track, hit.pad, music.customs, hit.chord === true);
      if (!sound) continue;
      const at = Math.max(soonest, anchor + hit.ms / MS_PER_SECOND);
      const holdS = hit.holdMs === undefined ? undefined : hit.holdMs / MS_PER_SECOND;
      keep(
        at,
        playPad(
          context,
          out,
          music,
          sound.instrument,
          sound.pad,
          sound.octave,
          at,
          sound.type,
          holdS,
          undefined,
          sound,
          hit.bend,
          1,
          hit.level,
        ),
      );
    }
    return;
  }
  const { anchor, originMs, rate } = clock;
  const filmFrom = originMs + (from - anchor) * MS_PER_SECOND * rate;
  const filmTo = originMs + (until - anchor) * MS_PER_SECOND * rate;
  const fades = pieceFades(track);
  const timeOf = (ms: number): number => anchor + (ms - originMs) / MS_PER_SECOND / rate;
  for (const hit of filmHitsInWindow(track, filmFrom, filmTo)) {
    const sound = soundOfPad(track, hit.pad, music.customs, hit.chord === true);
    if (!sound) continue;
    const at = Math.max(soonest, timeOf(hit.ms));
    const holdS = hit.holdMs === undefined ? undefined : hit.holdMs / MS_PER_SECOND / rate;
    const fade = noteFadeCurve(fades, hit.ms, timeOf);
    keep(
      at,
      playPad(
        context,
        out,
        music,
        sound.instrument,
        sound.pad,
        sound.octave,
        at,
        sound.type,
        holdS,
        fade,
        sound,
        hit.bend,
        rate,
        hit.level,
      ),
    );
  }
}

function showCount(counting: Take, now: number): void {
  if (now >= counting.startAt) {
    patchComposerUi({ phase: 'recording', countLeft: 0 });
    return;
  }
  const beatS = beatMs(counting.bpm) / MS_PER_SECOND;
  const left = Math.min(counting.countBeats, Math.ceil((counting.startAt - now) / beatS));
  if (left !== useComposerUi.getState().countLeft) patchComposerUi({ countLeft: left });
}

function tick(): void {
  if (!context) return;
  const now = context.currentTime;
  const from = Math.max(scheduledTo, now - LATE_LIMIT_S);
  const until = now + LOOKAHEAD_S;
  if (until <= from) return;
  if (clock) for (const track of useComposer.getState().tracks) scheduleTrack(track, from, until, now);
  scheduleClicks(from, until);
  scheduledTo = until;
  if (take && useComposerUi.getState().phase === 'count') showCount(take, now);
}

function run(): void {
  if (timer === null) timer = setInterval(tick, TICK_MS);
}

function halt(): void {
  if (timer !== null) clearInterval(timer);
  timer = null;
}

function startClock(next: Clock | null): void {
  silenceFuture();
  clock = next;
  scheduledTo = context?.currentTime ?? 0;
  if (next || take) {
    run();
    tick();
  } else halt();
}

function liveOut(mix: MixGraph, instrument: string): AudioNode {
  if (take) return mix.live;
  const tracks = useComposer.getState().tracks;
  const id = useComposerUi.getState().selectedTrackId;
  const track = tracks.find((one) => one.id === id);
  if (!track || track.instrument !== instrument) return mix.live;
  return audibleTracks(tracks).has(track.id) ? mix.bus(track.id) : mix.live;
}

function pressTime(stampMs: number | undefined): number {
  const now = performance.now();
  return stampMs !== undefined && stampMs <= now && now - stampMs < MOST_PRESS_LAG_MS ? stampMs : now;
}

export function hitPad(pad: number, stampMs?: number, holdKey?: string): void {
  const audio = audioReady();
  if (!graph) return;
  if (holdKey !== undefined) liftPad(holdKey, stampMs);
  const pressedMs = pressTime(stampMs);
  if (pressListeners.size > 0) for (const listener of pressListeners) listener(pad, pressedMs, holdKey);
  const ui = useComposerUi.getState();
  const music = useComposer.getState();
  const at = audio.currentTime + TAP_AHEAD_S;
  const source: PadSource = take ?? {
    instrument: ui.instrument,
    octave: ui.octave,
    type: liveType(ui.instrument),
    kit: music.favourites,
    allNotes: liveAllNotes(ui.instrument),
  };
  const chord = heardChords(source.instrument, ui.chords);
  const sound = soundOfPad(source, pad, music.customs, chord);
  if (!sound) return;
  const out = liveOut(graph, source.instrument);
  const note = startPad(audio, out, music, sound.instrument, sound.pad, sound.octave, at, sound.type, undefined, sound);
  let tap: Tap | null = null;
  if (take && pressedMs >= take.startPerfMs - EARLY_TAP_S * MS_PER_SECOND) {
    tap = chord ? { pad, ms: pressedMs - take.startPerfMs, chord: true } : { pad, ms: pressedMs - take.startPerfMs };
    take.taps.push(tap);
  }
  if (holdKey === undefined || !note.holds) {
    note.release();
    return;
  }
  holding.set(holdKey, { note, at, pressedMs, tap, bends: bendsPitch(sound.instrument) });
}

function recordBend(tap: Tap, ms: number, cents: number): void {
  const pairs = tap.bend ?? [];
  tap.bend = pairs;
  const count = pairs.length;
  if (count >= 2 && (ms - pairs[count - 2] < BEND_STEP_MS || count >= MOST_BEND_VALUES)) {
    pairs[count - 1] = cents;
    return;
  }
  pairs.push(ms, cents);
}

export function bendPad(holdKey: string, cents: number): void {
  const held = holding.get(holdKey);
  if (!held || !held.bends || !context) return;
  held.note.bend(cents, Math.max(held.at, context.currentTime));
  if (held.tap) recordBend(held.tap, Math.round(Math.max(0, performance.now() - held.pressedMs)), cents);
}

export function liftPad(holdKey: string, stampMs?: number): void {
  const liftedMs = pressTime(stampMs);
  if (liftListeners.size > 0) for (const listener of liftListeners) listener(holdKey, liftedMs);
  const held = holding.get(holdKey);
  if (!held) return;
  holding.delete(holdKey);
  const holdMs = Math.max(0, liftedMs - held.pressedMs);
  if (held.tap) held.tap.holdMs = holdMs;
  held.note.release(Math.max(held.at + holdMs / MS_PER_SECOND, context?.currentTime ?? 0));
}

export function liftAllPads(): void {
  for (const holdKey of [...holding.keys()]) liftPad(holdKey);
}

export function toggleJam(): void {
  const audio = audioReady();
  if (take) {
    stopRecording();
    return;
  }
  const jamming = clock?.kind === 'jam';
  pauseHost();
  startClock(jamming ? null : { kind: 'jam', anchor: audio.currentTime + START_DELAY_S });
  patchComposerUi({ jamming: !jamming });
}

export function startRecording(): void {
  const audio = audioReady();
  pauseHost();
  const ui = useComposerUi.getState();
  const bpm = ui.tempo;
  const countBeats = ui.countIn ? COUNT_IN_BEATS : 0;
  const nowS = audio.currentTime;
  const clickFrom = nowS + START_DELAY_S;
  const startAt = clickFrom + (countBeats * beatMs(bpm)) / MS_PER_SECOND;
  const kit = ui.instrument === FAVOURITES_INSTRUMENT ? structuredClone(useComposer.getState().favourites) : undefined;
  take = {
    instrument: ui.instrument,
    type: liveType(ui.instrument),
    allNotes: liveAllNotes(ui.instrument),
    octave: ui.octave,
    bpm,
    ...(kit ? { kit } : {}),
    startAt,
    startPerfMs: performance.now() + (startAt - nowS) * MS_PER_SECOND,
    clickFrom,
    countBeats,
    taps: [],
  };
  patchComposerUi({ phase: countBeats > 0 ? 'count' : 'recording', jamming: true, countLeft: countBeats });
  take = { ...take, allNotes: liveAllNotes(ui.instrument) };
  startClock({ kind: 'jam', anchor: startAt });
}

function notesOf(taps: readonly Tap[], loopMs: number, bpm: number, snap: boolean, firstId: number): ComposerNote[] {
  const seen = new Set<string>();
  const notes: ComposerNote[] = [];
  for (const tap of taps) {
    const atMs = foldedMs(snap ? snappedMs(Math.max(0, tap.ms), bpm) : Math.max(0, tap.ms), loopMs);
    const key = `${tap.pad}:${Math.round(atMs)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const note: ComposerNote = {
      id: firstId + notes.length,
      pad: tap.pad,
      atMs,
      ...(tap.chord ? { chord: true } : {}),
      ...(tap.bend && tap.bend.length > 0 ? { bend: [...tap.bend] } : {}),
    };
    notes.push(tap.holdMs === undefined ? note : { ...note, holdMs: tap.holdMs });
  }
  return notes;
}

export function stopRecording(): void {
  const done = take;
  if (!done || !context) return;
  liftAllPads();
  take = null;
  const now = context.currentTime;
  const ui = useComposerUi.getState();
  patchComposerUi({ phase: 'idle', jamming: false, countLeft: 0 });
  startClock(null);
  const taps = done.taps.filter((tap) => tap.ms >= -EARLY_TAP_S * MS_PER_SECOND);
  if (now < done.startAt || taps.length === 0 || !composerHost().mayKeepMusic()) return;
  const loopMs = Math.max(MIN_LOOP_MS, (now - done.startAt) * MS_PER_SECOND);
  const row = instrumentRow(done.instrument, useComposer.getState().customs.find((one) => one.id === done.instrument)?.name);
  const count = useComposer.getState().tracks.filter((one) => one.instrument === done.instrument).length + 1;
  const track: ComposerTrack = {
    id: freshId('music'),
    instrument: done.instrument,
    name: `${row.name} ${count}`,
    bpm: done.bpm,
    octave: done.octave,
    loopMs,
    startMs: 0,
    lengthMs: loopMs,
    volume: DEFAULT_TRACK_VOLUME,
    muted: false,
    solo: false,
    notes: notesOf(taps, loopMs, done.bpm, ui.snap, 1),
    ...(done.type ? { type: done.type } : {}),
    ...(done.kit ? { kit: done.kit } : {}),
    ...(done.allNotes ? { allNotes: true } : {}),
  };
  addTrack(track);
  patchComposerUi({ selectedTrackId: track.id });
}

export function toggleRecording(): void {
  if (take) stopRecording();
  else startRecording();
}

export function stopAllMusic(): void {
  liftAllPads();
  take = null;
  patchComposerUi({ phase: 'idle', jamming: false, countLeft: 0 });
  startClock(null);
}

export function releaseComposerEngine(): void {
  if (context) stopAllMusic();
  halt();
  for (const stop of levelWatches) stop();
  levelWatches = [];
  holding.clear();
  sounding = [];
  clock = null;
  take = null;
  scheduledTo = 0;
  graph = null;
  context = null;
}

export function tapClick(): void {
  const audio = audioReady();
  click(audio.currentTime + TAP_AHEAD_S, false);
}

export function previewPadAt(instrument: string, pad: number, octave: number): void {
  const audio = audioReady();
  if (!graph) return;
  const at = audio.currentTime + TAP_AHEAD_S;
  const music = useComposer.getState();
  const source: PadSource = { instrument, octave, type: liveType(instrument), kit: music.favourites, allNotes: liveAllNotes(instrument) };
  const sound = soundOfPad(source, pad, music.customs);
  if (!sound) return;
  playPad(audio, liveOut(graph, instrument), music, sound.instrument, sound.pad, sound.octave, at, sound.type, undefined, undefined, sound);
}

function pauseHost(): void {
  const transport = composerHost().transport;
  if (transport?.now().playing) transport.pause();
}

function followPlay(playing: boolean, playMs: number, rate: number): void {
  if (!playing) {
    if (clock?.kind === 'film') startClock(null);
    return;
  }
  if (useComposer.getState().tracks.length === 0) return;
  const audio = audioReady();
  if (take) stopRecording();
  patchComposerUi({ jamming: false });
  startClock({
    kind: 'film',
    anchor: audio.currentTime + START_DELAY_S,
    originMs: playMs + START_DELAY_S * MS_PER_SECOND * rate,
    rate,
  });
}

export function followFilm(): () => void {
  const transport = composerHost().transport;
  if (!transport) return () => undefined;
  const stop = transport.subscribe((state, before) => {
    if (state.playing !== before.playing || state.rate !== before.rate) {
      lastFilmMs = state.playMs;
      followPlay(state.playing, state.playMs, state.rate);
      return;
    }
    if (!state.playing || clock?.kind !== 'film' || !context) return;
    const expected = clock.originMs + (context.currentTime - clock.anchor) * MS_PER_SECOND * clock.rate;
    if (Math.abs(state.playMs - expected) > SEEK_JUMP_MS && Math.abs(state.playMs - lastFilmMs) > SEEK_JUMP_MS)
      followPlay(true, state.playMs, state.rate);
    lastFilmMs = state.playMs;
  });
  return () => {
    stop();
    if (clock?.kind === 'film') startClock(null);
  };
}
