import { type PickedMedia, slotFill } from '../../cutting-room/presets/film-template';
import { mediaKindOf } from '../../cutting-room/storage/import-media';
import { makeMediaLink } from '../../cutting-room/storage/media-links';
import { elementFacts } from '../../cutting-room/storage/probe-take';
import { useVideoClips, type VideoClip } from '../video-clips';
import { setMediaProblem } from './media-store';
import { keepMedia } from './media-takes';

const NORMAL_SPEED = 1;
const PICK_ACCEPT = 'video/*,image/*';

export type PickedClip = PickedMedia & { readonly url: string; readonly name: string; readonly takeId?: string };

export function filledSlot(slot: VideoClip, picked: PickedClip): VideoClip {
  const { missing: _missing, slot: _slot, ...rest } = slot;
  return {
    ...rest,
    url: picked.url,
    name: picked.name,
    kind: picked.kind,
    ...(picked.takeId ? { takeId: picked.takeId } : {}),
    ...slotFill(slot.seconds, slot.speed ?? NORMAL_SPEED, picked),
  };
}

function plainName(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

async function fillFrom(clipId: string, file: File): Promise<void> {
  const kind = mediaKindOf(file.type, file.name);
  if (kind !== 'video' && kind !== 'photo') {
    setMediaProblem(`"${file.name}" is not a video or a photo.`);
    return;
  }
  try {
    const durationMs = kind === 'photo' ? 0 : (await elementFacts(file)).durationMs;
    const takeId = await keepMedia(file, plainName(file.name), kind);
    const picked: PickedClip = {
      kind,
      durationMs,
      url: makeMediaLink(file),
      name: plainName(file.name),
      ...(takeId ? { takeId } : {}),
    };
    useVideoClips.setState((state) => ({
      clips: state.clips.map((clip) => (clip.id === clipId && clip.missing === 'slot' ? filledSlot(clip, picked) : clip)),
    }));
  } catch (error) {
    setMediaProblem(`"${file.name}" could not be read: ${(error as Error).message}`);
  }
}

export function pickIntoSlot(clipId: string): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = PICK_ACCEPT;
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (file) void fillFrom(clipId, file);
  });
  input.click();
}
