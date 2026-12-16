import { useEffect } from 'react';
import { useAnimate } from '../animate-store';
import { drivePattern, stopPattern } from '../../cutting-room/beatmaker/live-pattern';
import { contextNow } from '../../cutting-room/drums/live-drums';
import { musicBeatGain, silenceBeatSound } from '../../cutting-room/drums/piece-drive';
import { releaseChain, type SoundChain } from '../../cutting-room/equaliser/eq-chain';
import { type Equaliser, isFlat } from '../../cutting-room/equaliser/equaliser';
import { type AudioClip, audioDurationMs, audioGainAt } from '../../cutting-room/model/timeline';
import { useFilmLoudness } from '../../cutting-room/plain/film-loudness';
import { makeMediaLink } from '../../cutting-room/storage/media-links';
import { keptStore } from '../../cutting-room/storage/take-store';
import { heardClip } from '../sound/noise';
import { followPreviewLoudness, previewLoudnessGain } from '../sound/preview-loudness';
import { heardChain, plainMark, whenWorkletsArrive } from '../sound/sound-chain';
import { useSoundSettings } from '../sound/sound-settings';
import { lineGainAt } from '../sound/volume-line';
import { trackOfClip, useTracks } from '../tracks/track-store';
import { useAnimateAudio } from './audio-store';

const MS_PER_SECOND = 1000;
const DRIFT_LIMIT_MS = 150;
const FLAT_KEY = '';

type Route = {
  readonly source: MediaElementAudioSourceNode;
  readonly gain: GainNode;
  chain: SoundChain | null;
  key: string;
};

type Voice = {
  readonly element: HTMLAudioElement;
  url: string | null;
  route: Route | null;
};

const voices = new Map<string, Voice>();
const urls = new Map<string, Promise<string | null>>();
const patterned = new Set<string>();

function urlOf(fileId: string): Promise<string | null> {
  let url = urls.get(fileId);
  if (!url) {
    url = keptStore()
      .then((store) => store.file(fileId))
      .then((file) => (file ? makeMediaLink(file.blob) : null))
      .catch(() => null);
    urls.set(fileId, url);
  }
  return url;
}

function routeOf(element: HTMLAudioElement): Route | null {
  const context = contextNow();
  if (!context) return null;
  const source = context.createMediaElementSource(element);
  const gain = context.createGain();
  source.connect(gain).connect(context.destination);
  return { source, gain, chain: null, key: FLAT_KEY };
}

let silenced = false;

export function silenceSoundPreview(silent: boolean): void {
  silenced = silent;
  for (const voice of voices.values()) voice.element.muted = silent;
}

function voiceOf(clip: AudioClip): Voice {
  let voice = voices.get(clip.id);
  if (!voice) {
    const made: Voice = { element: new Audio(), url: null, route: null };
    made.element.muted = silenced;
    made.route = routeOf(made.element);
    void urlOf(clip.fileId).then((url) => {
      made.url = url;
      if (url) made.element.src = url;
    });
    voices.set(clip.id, made);
    voice = made;
  }
  return voice;
}

function keyOf(equaliser: Equaliser | undefined): string {
  return !equaliser || isFlat(equaliser) ? FLAT_KEY : JSON.stringify(equaliser);
}

function shape(route: Route, equaliser: Equaliser | undefined, again: () => void): void {
  const context = route.source.context;
  const key = `${keyOf(equaliser)}${plainMark(context, equaliser)}`;
  if (key === route.key) return;
  whenWorkletsArrive(context, equaliser, again);
  route.source.disconnect();
  if (route.chain) releaseChain(route.chain);
  route.chain = null;
  route.key = key;
  if (key === FLAT_KEY || !equaliser) {
    route.source.connect(route.gain);
    return;
  }
  route.chain = heardChain(context, equaliser);

  route.source.connect(route.chain.input);
  route.chain.output.connect(route.gain);
}

function drop(id: string, voice: Voice): void {
  voice.element.pause();
  if (voice.route) {
    voice.route.source.disconnect();
    voice.route.gain.disconnect();
    if (voice.route.chain) releaseChain(voice.route.chain);
  }
  silenceBeatSound(id);
  voices.delete(id);
}

export function forgetAudioLinks(): void {
  for (const [id, voice] of voices) {
    drop(id, voice);
    voice.element.removeAttribute('src');
  }
  urls.clear();
}

function followPattern(clip: AudioClip, playing: boolean, playMs: number): void {
  patterned.add(clip.id);
  drivePattern(clip, playMs, playing, false);
}

function follow(playing: boolean, playMs: number, clips: readonly AudioClip[]): void {
  const live = new Set(clips.map((clip) => clip.id));
  for (const [id, voice] of voices) if (!live.has(id)) drop(id, voice);
  for (const id of patterned) {
    if (live.has(id)) continue;
    stopPattern(id);
    patterned.delete(id);
  }
  const { noise, lines } = useSoundSettings.getState();
  const tracks = useTracks.getState();
  const loudness = previewLoudnessGain();
  const context = contextNow();
  if (playing && context?.state === 'suspended') void context.resume().catch(() => undefined);
  for (const plain of clips) {
    const trackMuted = Boolean(tracks.muted?.[trackOfClip(tracks, 'audio', plain.id)]);
    if (plain.beatmaker) {
      followPattern(plain, playing && !trackMuted, playMs);
      continue;
    }
    const clip = heardClip(plain, noise[plain.id]);
    const voice = voiceOf(clip);
    const local = playMs - clip.startMs;
    const inside = local >= 0 && local < audioDurationMs(clip);
    const beatGain = musicBeatGain(clip, playMs, playing, false);
    if (!playing || !inside || voice.url === null || trackMuted) {
      if (!voice.element.paused) voice.element.pause();
      continue;
    }
    if (voice.route)
      shape(voice.route, clip.equaliser, () =>
        follow(useAnimate.getState().playing, useAnimate.getState().playMs, useAnimateAudio.getState().clips),
      );
    const wantS = (clip.inMs + local) / MS_PER_SECOND;
    if (Math.abs(voice.element.currentTime - wantS) * MS_PER_SECOND > DRIFT_LIMIT_MS) voice.element.currentTime = wantS;
    const level = Math.max(0, audioGainAt(clip, playMs) * beatGain * loudness * lineGainAt(lines?.[plain.id], local));
    if (voice.route) voice.route.gain.gain.value = level;
    else voice.element.volume = Math.min(1, level);
    if (voice.element.paused) void voice.element.play().catch(() => undefined);
  }
}

function followNow(): void {
  const { playing, playMs } = useAnimate.getState();
  follow(playing, playMs, useAnimateAudio.getState().clips);
}

export function useAudioPreview(): void {
  useEffect(() => {
    const stopAnimate = useAnimate.subscribe((state, before) => {
      if (state.playing !== before.playing || state.playMs !== before.playMs) followNow();
    });
    const stopAudio = useAnimateAudio.subscribe(followNow);
    const stopSettings = useSoundSettings.subscribe(followNow);
    const stopLoudness = followPreviewLoudness();
    const stopLevel = useFilmLoudness.subscribe(followNow);
    const stopTracks = useTracks.subscribe(followNow);
    return () => {
      stopAnimate();
      stopAudio();
      stopSettings();
      stopLoudness();
      stopLevel();
      stopTracks();
      follow(false, 0, useAnimateAudio.getState().clips);
    };
  }, []);
}
