import type { Equaliser } from '../equaliser/equaliser';
import { placeText } from '../model/text-items';
import { textPiece, type TextPiece } from '../model/text-piece';
import { replaceClip, type AudioClip, type Clip, type Edit, type PlacedClip, type Speed } from '../model/timeline';
import { addTextTrack, findItem, withAudioTrack, withVideoLayer } from '../model/tracks';

export function withPicture(film: Edit, itemId: string, change: (clip: Clip) => Clip): Edit {
  const place = findItem(film, itemId);
  if (place?.kind !== 'video') return film;
  if (place.main) return replaceClip(film, change(place.item));
  return withVideoLayer(film, place.trackId, (items) => items.map((each): PlacedClip => (each.id === itemId ? { ...change(each), startMs: each.startMs } : each)));
}

export function withMusic(film: Edit, itemId: string, change: (clip: AudioClip) => AudioClip): Edit {
  const place = findItem(film, itemId);
  if (place?.kind !== 'audio') return film;
  return withAudioTrack(film, place.trackId, (items) => items.map((each) => (each.id === itemId ? change(each) : each)));
}

export function withPictureVolume(film: Edit, itemId: string, volume: number): Edit {
  return withPicture(film, itemId, (clip) => (clip.kind === 'take' ? { ...clip, volume } : clip));
}

export function withEqualiser(film: Edit, itemId: string, equaliser: Equaliser): Edit {
  const place = findItem(film, itemId);
  if (place?.kind === 'audio') return withMusic(film, itemId, (clip) => ({ ...clip, equaliser }));
  return withPicture(film, itemId, (clip) => (clip.kind === 'take' ? { ...clip, equaliser } : clip));
}

export function withPictureSpeed(film: Edit, itemId: string, speed: Speed): Edit {
  return withPicture(film, itemId, (clip) => (clip.kind === 'take' ? { ...clip, speed } : clip));
}

export function withTextAt(film: Edit, playMs: number, textId: string, newTrackId: string): Edit {
  return withTextPiece(film, textPiece(textId, playMs), newTrackId);
}

export function withTextPiece(film: Edit, piece: TextPiece, newTrackId: string): Edit {
  for (const track of film.textTracks) {
    const next = placeText(film, track.id, piece);
    if (next !== film) return next;
  }
  return placeText(addTextTrack(film, newTrackId), newTrackId, piece);
}
