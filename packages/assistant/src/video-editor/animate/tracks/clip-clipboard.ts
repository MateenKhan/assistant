import { applyTextFilm, currentTextFilm, newTextId, selectText, type TextPiece, textKit, useAnimateText } from '../../packages/text';
import { selectedPieceWith } from '../sound/selected-piece';
import type { SoundPieceKind } from '../sound/sound-piece-kinds';
import { removeVideoClip, useVideoClips, type VideoClip } from '../video-clips';
import { findPiece, isOverlayPiece, withPieceOnNewTrack } from './text-pieces';
import { assignClip, type TrackKind, trackOfClip, useTracks } from './track-store';

const MS_PER_SECOND = 1000;

type Copied =
  | { readonly lane: 'video'; readonly clip: VideoClip; readonly trackId: string }
  | { readonly lane: 'text'; readonly piece: TextPiece; readonly trackId: string }
  | { readonly lane: 'sound'; readonly kind: SoundPieceKind; readonly id: string; readonly name: string; readonly payload: unknown };

let copied: Copied | null = null;
let copiedLabel: string | null = null;
let pasteNumber = 0;

function freshId(prefix: string): string {
  pasteNumber += 1;
  return `${prefix}-paste-${Date.now().toString(36)}-${pasteNumber}`;
}

function textKind(piece: TextPiece): TrackKind {
  return isOverlayPiece(piece) ? 'overlay' : 'text';
}

function selectedNow(): Copied | null {
  const tracks = useTracks.getState();
  const videos = useVideoClips.getState();
  const video = videos.clips.find((clip) => clip.id === videos.selectedId);
  if (video) return { lane: 'video', clip: video, trackId: trackOfClip(tracks, 'video', video.id) };
  const textId = useAnimateText.getState().selectedId;
  const found = textId ? findPiece(currentTextFilm(), textId) : null;
  const place = found ? { item: found } : null;
  if (place) {
    const kind = textKind(place.item);
    return { lane: 'text', piece: place.item, trackId: trackOfClip(tracks, kind, place.item.id) };
  }
  const sound = selectedPieceWith((features) => features.clipboard !== undefined);
  const payload = sound?.kind.features.clipboard?.copy(sound.facts.id);
  if (!sound || payload === null || payload === undefined) return null;
  return { lane: 'sound', kind: sound.kind, id: sound.facts.id, name: sound.facts.name, payload };
}

function nameOf(item: Copied): string {
  if (item.lane === 'text') return item.piece.content.words;
  if (item.lane === 'sound') return item.name;
  return item.clip.name;
}

export function hasSelectedClip(): boolean {
  return selectedNow() !== null;
}

export function hasCopiedClip(): boolean {
  return copied !== null;
}

export function isCopiedLabel(text: string): boolean {
  return copied !== null && text === copiedLabel;
}

export function copySelectedClip(): string | null {
  const now = selectedNow();
  if (!now) return null;
  copied = now;
  copiedLabel = nameOf(now);
  return copiedLabel;
}

export function deleteSelectedClip(): boolean {
  const now = selectedNow();
  if (!now) return false;
  if (now.lane === 'video') removeVideoClip(now.clip.id);
  if (now.lane === 'text') {
    applyTextFilm(textKit().deleteText(currentTextFilm(), now.piece.id));
    selectText(null);
  }
  if (now.lane === 'sound') now.kind.features.clipboard?.remove(now.id);
  return true;
}

export function cutSelectedClip(): string | null {
  const label = copySelectedClip();
  if (label !== null) deleteSelectedClip();
  return label;
}

export function pasteCopiedClip(atS: number): boolean {
  const item = copied;
  if (!item) return false;
  if (item.lane === 'video') {
    const clip: VideoClip = { ...item.clip, id: freshId('video'), startS: Math.max(0, atS) };
    useVideoClips.setState((state) => ({ clips: [...state.clips, clip], selectedId: clip.id }));
    assignClip(clip.id, item.trackId);
    return true;
  }
  if (item.lane === 'text') {
    const piece: TextPiece = { ...item.piece, id: newTextId(), startMs: Math.max(0, atS) * MS_PER_SECOND };
    const film = currentTextFilm();
    applyTextFilm(withPieceOnNewTrack(film, piece, newTextId()));
    selectText(piece.id);
    assignClip(piece.id, item.trackId);
    return true;
  }
  return item.kind.features.clipboard?.paste(item.payload, Math.max(0, atS) * MS_PER_SECOND) != null;
}
