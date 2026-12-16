import {
  audibleTracks,
  type ComposerMusic,
  type ComposerTrack,
  DEFAULT_TRACK_VOLUME,
  MS_PER_SECOND,
  NOTE_LEVEL_AS_PLAYED,
} from './composer-model';
import { limitedInto } from './drive-curve';
import { LOADING_STAND_IN } from './hit-recipes';
import { playHit, playRecipe } from './hit-voices';
import { composerHost, type SoundStage } from './host-port';
import { instrumentType, voiceKey } from './instrument-types';
import { bendsPitch, CHORD_VOICE_LEVEL_DB, instrumentRow, midiHz, type PadVoicing, padPitches } from './instruments';
import { playNote } from './note-voices';
import { padLevelDb } from './pad-levels';
import { addPadOvertones } from './pad-overtones';
import type { FadePoint } from './piece-fades';
import { playSample, sampleLoading, sampleOf } from './sample-voices';
import { type HeldNote, oneShot } from './synth-voice';
import { TRACK_INSERTS } from './track-inserts';

const MASTER_LEVEL = 0.8;
const DB_PER_DECADE = 20;
const REVERB_SEND = 0.14;
const REVERB_SECONDS = 2.2;
const REVERB_DECAY = 3.2;
const LIVE_LEVEL = DEFAULT_TRACK_VOLUME;
const COMPRESSOR_THRESHOLD_DB = -14;
const COMPRESSOR_RATIO = 3;
const SINGLE_NOTE: PadVoicing = {};

export type MixGraph = {
  readonly live: AudioNode;
  readonly bus: (trackId: string) => AudioNode;
  readonly setLevels: (tracks: readonly ComposerTrack[]) => void;
};

function reverbImpulse(context: BaseAudioContext): AudioBuffer {
  const length = Math.round(context.sampleRate * REVERB_SECONDS);
  const impulse = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = impulse.getChannelData(channel);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length) ** REVERB_DECAY;
  }
  return impulse;
}

type Bus = {
  readonly input: GainNode;
  readonly shaped: GainNode;
  readonly volume: GainNode;
  stage: SoundStage | null;
  key: string;
  waitingFor: string | null;
};

const FLAT_KEY = 'flat';

function shapeBus(context: BaseAudioContext, trackId: string, bus: Bus, sound: unknown, again: () => void): void {
  const shaper = composerHost().shaper;
  const key = shaper ? shaper.key(context, trackId, sound) : FLAT_KEY;

  if (key === bus.key) return;
  if (shaper && !shaper.ready(context, trackId, sound)) {
    if (bus.waitingFor === key) return;
    bus.waitingFor = key;
    const settle = (): boolean => {
      const waited = bus.waitingFor === key;
      if (waited) bus.waitingFor = null;
      return waited;
    };
    shaper.prepare(context, [{ trackId, sound }]).then(
      () => {
        if (settle() && shaper.ready(context, trackId, sound)) again();
      },
      () => {
        settle();
      },
    );
    return;
  }
  bus.waitingFor = null;
  bus.input.disconnect();
  bus.stage?.release();
  bus.stage = null;
  bus.key = key;
  const stage = shaper && key !== FLAT_KEY ? shaper.stage(context, trackId, sound) : null;
  if (!stage) {
    bus.input.connect(bus.shaped);
    return;
  }
  bus.stage = stage;
  bus.input.connect(stage.input);
  stage.output.connect(bus.shaped);
}

export async function readyForSound(context: BaseAudioContext, tracks: readonly ComposerTrack[]): Promise<void> {
  await composerHost().shaper?.prepare(
    context,
    tracks.map((track) => ({ trackId: track.id, sound: track.equaliser })),
  );
}

export function mixGraph(context: BaseAudioContext, destination: AudioNode): MixGraph {
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = COMPRESSOR_THRESHOLD_DB;
  compressor.ratio.value = COMPRESSOR_RATIO;
  compressor.connect(limitedInto(context, destination));

  const master = context.createGain();
  master.gain.value = MASTER_LEVEL;
  master.connect(compressor);
  const send = context.createGain();
  send.gain.value = REVERB_SEND;
  const reverb = context.createConvolver();
  reverb.buffer = reverbImpulse(context);
  master.connect(send).connect(reverb).connect(compressor);
  const live = context.createGain();
  live.gain.value = LIVE_LEVEL;
  live.connect(master);
  const buses = new Map<string, Bus>();
  const bus = (trackId: string): AudioNode => {
    const kept = buses.get(trackId);
    if (kept) return kept.input;
    const input = context.createGain();
    const shaped = context.createGain();
    const volume = context.createGain();
    input.connect(shaped);
    let tail: AudioNode = shaped;
    for (const insert of TRACK_INSERTS) {
      const stage = insert(context, trackId);
      if (!stage) continue;
      tail.connect(stage.input);
      tail = stage.output;
    }
    tail.connect(volume).connect(master);
    buses.set(trackId, { input, shaped, volume, stage: null, key: FLAT_KEY, waitingFor: null });
    return input;
  };
  let latest: readonly ComposerTrack[] = [];
  const again = (): void => setLevels(latest);
  const setLevels = (tracks: readonly ComposerTrack[]): void => {
    latest = tracks;
    const audible = audibleTracks(tracks);
    for (const track of tracks) {
      bus(track.id);
      const kept = buses.get(track.id);
      if (!kept) continue;
      kept.volume.gain.value = audible.has(track.id) ? track.volume : 0;
      shapeBus(context, track.id, kept, track.equaliser, again);
    }
  };
  return { live, bus, setLevels };
}

function fadedOut(context: BaseAudioContext, out: AudioNode, at: number, fade: readonly FadePoint[] | undefined): AudioNode {
  if (!fade || fade.length === 0) return out;
  const faded = context.createGain();
  const [onset, ...turns] = fade;
  faded.gain.setValueAtTime(onset.gain, at);
  for (const turn of turns) if (turn.at > at) faded.gain.linearRampToValueAtTime(turn.gain, turn.at);
  faded.connect(out);
  return faded;
}

export function startPad(
  context: BaseAudioContext,
  destination: AudioNode,
  music: ComposerMusic,
  instrument: string,
  pad: number,
  octave: number,
  at: number,
  type?: string,
  fade?: readonly FadePoint[],
  voicing: PadVoicing = SINGLE_NOTE,
): HeldNote {
  const out = fadedOut(context, destination, at, fade);
  const sample = sampleOf(music, instrument, pad);
  if (sample) return oneShot(playSample(context, out, sample, at));
  const row = instrumentRow(instrument);
  if (row.kind === 'samples' && !sampleLoading(music, instrument, pad)) return oneShot([]);

  const voice = voiceKey(instrument, instrumentType(instrument, type));
  const trimmed = context.createGain();
  trimmed.gain.value = 10 ** ((row.levelDb + padLevelDb(voice, pad)) / DB_PER_DECADE);
  trimmed.connect(out);
  addPadOvertones(context, trimmed, out, voice, pad);
  if (row.kind === 'samples') return oneShot(playRecipe(context, trimmed, LOADING_STAND_IN, at));
  if (row.kind === 'hits') return oneShot(playHit(context, trimmed, voice, pad, at));
  const { root, minor } = music.key;
  const pitches = padPitches(row, pad, root, minor, octave, voicing.allNotes === true, voicing.chord === true);
  if (pitches.length === 1) return playNote(context, trimmed, voice, midiHz(pitches[0]), at);
  trimmed.gain.value *= 10 ** (CHORD_VOICE_LEVEL_DB / DB_PER_DECADE);
  return heldTogether(pitches.map((midi) => playNote(context, trimmed, voice, midiHz(midi), at)));
}

function heldTogether(notes: readonly HeldNote[]): HeldNote {
  return {
    sources: notes.flatMap((note) => note.sources),
    holds: notes.some((note) => note.holds),
    release: (releaseAt) => {
      for (const note of notes) note.release(releaseAt);
    },
    bend: (cents, at) => {
      for (const note of notes) note.bend(cents, at);
    },
  };
}

function levelled(context: BaseAudioContext, out: AudioNode, level: number): AudioNode {
  if (level === NOTE_LEVEL_AS_PLAYED) return out;
  const gain = context.createGain();
  gain.gain.value = level;
  gain.connect(out);
  return gain;
}

export function playPad(
  context: BaseAudioContext,
  out: AudioNode,
  music: ComposerMusic,
  instrument: string,
  pad: number,
  octave: number,
  at: number,
  type?: string,
  holdS?: number,
  fade?: readonly FadePoint[],
  voicing: PadVoicing = SINGLE_NOTE,
  bend?: readonly number[],
  rate = 1,
  level = NOTE_LEVEL_AS_PLAYED,
): AudioScheduledSourceNode[] {
  const note = startPad(context, levelled(context, out, level), music, instrument, pad, octave, at, type, fade, voicing);
  if (bend && bendsPitch(instrument)) {
    for (let index = 0; index + 1 < bend.length; index += 2) {
      note.bend(bend[index + 1], at + bend[index] / MS_PER_SECOND / rate);
    }
  }
  note.release(holdS === undefined ? undefined : at + holdS);
  return note.sources;
}
