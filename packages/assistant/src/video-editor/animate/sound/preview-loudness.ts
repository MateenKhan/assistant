import { cameraClip, EMPTY_EDIT } from '../legacy/cutting-room/model/timeline';
import { forgetLoudness, measureLoudness, useFilmLoudness } from '../legacy/cutting-room/plain/film-loudness';
import { audioClipsEndMs, useAnimateAudio } from '../rows/audio-store';
import { heardClips, useSoundSettings } from './sound-settings';

const SETTLE_MS = 600;
const LOUDNESS_PIECE_ID = 'animate-loudness';
const UNCHANGED = 1;

async function measureNow(): Promise<void> {
  const clips = heardClips(useAnimateAudio.getState().clips);
  const edit = {
    ...EMPTY_EDIT,
    clips: [cameraClip(LOUDNESS_PIECE_ID, audioClipsEndMs(clips))],
    audio: clips,
  };
  const { soundTrack } = await import('../legacy/cutting-room/export/prepare-job');
  await measureLoudness(() => soundTrack(edit, new Map()));
}

export function previewLoudnessGain(): number {
  if (!useSoundSettings.getState().evenLoudness) return UNCHANGED;
  const reading = useFilmLoudness.getState();
  return reading.status === 'measured' ? reading.gain : UNCHANGED;
}

export function followPreviewLoudness(): () => void {
  let timer: number | null = null;
  const remeasure = (): void => {
    if (timer !== null) window.clearTimeout(timer);
    timer = null;
    if (!useSoundSettings.getState().evenLoudness) {
      forgetLoudness();
      return;
    }
    timer = window.setTimeout(() => {
      timer = null;
      void measureNow();
    }, SETTLE_MS);
  };
  remeasure();
  const stopAudio = useAnimateAudio.subscribe((state, before) => {
    if (state.clips !== before.clips) remeasure();
  });
  const stopSettings = useSoundSettings.subscribe(remeasure);
  return () => {
    if (timer !== null) window.clearTimeout(timer);
    stopAudio();
    stopSettings();
  };
}
