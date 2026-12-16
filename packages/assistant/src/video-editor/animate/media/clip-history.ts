import { makeMediaLink } from '../../cutting-room/storage/media-links';
import { useTakes } from '../../cutting-room/storage/takes';
import { isPlayable, type VideoClip } from '../video-clips';

type StoredClip = Omit<VideoClip, 'url'>;

const madeAddresses = new Map<string, string>();

function takeAddress(takeId: string | undefined): string | undefined {
  if (!takeId) return undefined;
  const made = madeAddresses.get(takeId);
  if (made) return made;
  const take = useTakes.getState().takes.find((each) => each.id === takeId);
  if (!take) return undefined;
  const address = makeMediaLink(take.blob);
  madeAddresses.set(takeId, address);
  return address;
}

export function forgetTakeAddresses(): void {
  madeAddresses.clear();
}

export function storedClips(value: unknown): readonly StoredClip[] {
  return (value as readonly VideoClip[]).map(({ url: _address, ...rest }) => rest);
}

export function revivedClips(stored: unknown, present: unknown): readonly VideoClip[] | undefined {
  if (!Array.isArray(stored) || !Array.isArray(present)) return undefined;
  const live = new Map<string, string>();
  for (const clip of present as readonly VideoClip[]) {
    if (!isPlayable(clip)) continue;
    live.set(clip.id, clip.url);
    if (clip.takeId) live.set(clip.takeId, clip.url);
  }
  const clips: VideoClip[] = [];
  for (const { missing, ...clip } of stored as readonly StoredClip[]) {
    const address = (clip.takeId ? live.get(clip.takeId) : undefined) ?? live.get(clip.id) ?? takeAddress(clip.takeId);
    if (address) clips.push({ ...clip, url: address });
    else if (missing) clips.push({ ...clip, url: '', missing });
    else return undefined;
  }
  return clips;
}
