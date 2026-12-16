import {
  audibleTracks,
  type ComposerMusic,
  type ComposerTrack,
  loadComposerRender,
  MS_PER_SECOND,
  useComposer,
} from '../packages/composer';
import { trackEqualiser } from './composer-host';
import { type AudioClip, audioClip } from './legacy/cutting-room/model/timeline';
import { keptStore } from './legacy/cutting-room/storage/take-store';
import { useSoundSettings } from './sound/sound-settings';
import { shapedByLine } from './sound/volume-bake';

async function trackClip(music: ComposerMusic, track: ComposerTrack, stamp: string): Promise<AudioClip | null> {
  const { renderTrackDry, wavBlob } = await loadComposerRender();
  const buffer = await renderTrackDry(music, track);
  if (!buffer) return null;
  const fileId = `composer-${track.id}-${stamp}`;
  await (await keptStore()).putFile({
    id: fileId,
    name: track.name,
    blob: wavBlob(shapedByLine(buffer, track.startMs, useSoundSettings.getState().lines?.[track.id])),
  });
  const clip = audioClip(`composer-clip-${fileId}`, fileId, track.name, Math.round(buffer.duration * MS_PER_SECOND), 0);
  const equaliser = trackEqualiser(track.id, track.equaliser);
  return equaliser ? { ...clip, equaliser } : clip;
}

export async function composerExportClips(): Promise<AudioClip[]> {
  const music = useComposer.getState();
  const audible = audibleTracks(music.tracks);
  const stamp = Date.now().toString(36);
  const clips = await Promise.all(music.tracks.filter((track) => audible.has(track.id)).map((track) => trackClip(music, track, stamp)));
  return clips.filter((clip): clip is AudioClip => clip !== null);
}
