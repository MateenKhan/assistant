import { isNeutralLook, NEUTRAL_LOOK } from '../look/look';
import { setPieceEffects, setPieceLook } from '../model/dress-pieces';
import { effectsOf, lookOf } from '../model/piece-dressing';
import { NO_EFFECTS } from '../model/piece-effects';
import { findText, setTextContent, setTextPlacement } from '../model/text-items';
import type { TextPiece } from '../model/text-piece';
import type { Clip, Edit } from '../model/timeline';
import { findItem } from '../model/tracks';
import { isStill } from '../text/motion/text-motion';
import { writeMotion, writeStyle } from '../text/saved-motion';
import type { TextItem } from '../text/text-item';
import { withEqualiser, withPictureSpeed } from '../tools/piece-changes';
import type { AnimationBody, EffectBody, Preset, PresetKind, TextStyleBody } from './preset-record';

export type PresetTarget =
  | { readonly kind: 'text'; readonly piece: TextPiece }
  | { readonly kind: 'picture'; readonly clip: Clip }
  | { readonly kind: 'other' };

export const KINDS_FOR_TARGET: Readonly<Record<PresetTarget['kind'], readonly PresetKind[]>> = {
  text: ['text-style', 'animation'],
  picture: ['effect'],
  other: [],
};

export function textStyleOf(piece: TextPiece): TextStyleBody {
  const { content } = piece;
  return {
    fontId: content.fontId,
    colour: content.colour,
    align: content.align,
    scalePercent: piece.placement.scalePercent,
    ...(content.style ? { style: writeStyle(content.style) } : {}),
    ...(content.caption ? { caption: { styleId: content.caption.styleId, highlight: content.caption.highlight } } : {}),
  };
}

export function animationOf(piece: TextPiece): AnimationBody | null {
  return isStill(piece.content.motion) || !piece.content.motion ? null : writeMotion(piece.content.motion);
}

export function effectOf(clip: Clip): EffectBody {
  const look = lookOf(clip);
  const effects = effectsOf(clip);
  const take = clip.kind === 'take' ? clip : null;
  return {
    ...(isNeutralLook(look) ? {} : { look }),
    ...(effects.length > 0 ? { effects: effects.map((each) => ({ ...each })) } : {}),
    ...(take?.equaliser ? { equaliser: take.equaliser } : {}),
    ...(take ? { speed: take.speed } : {}),
  };
}

function styledContent(content: TextItem, body: TextStyleBody): TextItem {
  const { style: _style, ...rest } = content;
  const caption = content.caption && body.caption ? { caption: body.caption } : {};
  return { ...rest, fontId: body.fontId, colour: body.colour, align: body.align, ...(body.style ? { style: body.style } : {}), ...caption };
}

export function withTextStyle(film: Edit, itemId: string, body: TextStyleBody): Edit {
  const place = findText(film, itemId);
  if (!place) return film;
  const piece = place.item;
  return setTextPlacement(setTextContent(film, itemId, styledContent(piece.content, body)), itemId, {
    ...piece.placement,
    scalePercent: body.scalePercent,
  });
}

export function withAnimation(film: Edit, itemId: string, body: AnimationBody): Edit {
  const place = findText(film, itemId);
  if (!place) return film;
  return setTextContent(film, itemId, { ...place.item.content, motion: body });
}

export function withEffect(film: Edit, itemId: string, body: EffectBody): Edit {
  const place = findItem(film, itemId);
  if (place?.kind !== 'video') return film;
  let next = setPieceEffects(setPieceLook(film, itemId, body.look ?? NEUTRAL_LOOK), itemId, body.effects ?? NO_EFFECTS);
  if (place.item.kind === 'take' && body.equaliser) next = withEqualiser(next, itemId, body.equaliser);
  if (place.item.kind === 'take' && body.speed !== undefined) next = withPictureSpeed(next, itemId, body.speed);
  return next;
}

export function withPreset(film: Edit, itemId: string, preset: Preset): Edit {
  if (preset.kind === 'text-style') return withTextStyle(film, itemId, preset.body);
  if (preset.kind === 'animation') return withAnimation(film, itemId, preset.body);
  if (preset.kind === 'text-template' || preset.kind === 'film-template') return film;
  return withEffect(film, itemId, preset.body);
}

export function fitsTarget(preset: Preset, target: PresetTarget): boolean {
  return KINDS_FOR_TARGET[target.kind].includes(preset.kind);
}
