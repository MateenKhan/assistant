import type { ImportedMotion } from '../../packages/preset-import/import-model';
import { readImportedMotion } from '../../packages/preset-import/motion-body';
import type { Equaliser } from '../equaliser/equaliser';
import { readEqualiser } from '../equaliser/saved-equaliser';
import { isNeutralLook, LOOK_KEYS, type Look } from '../look/look';
import { readSavedLook } from '../look/saved-look';
import { type PieceEffects, readPieceEffects } from '../model/piece-effects';
import { SPEEDS, type Speed } from '../model/timeline';
import { clampPlacement, NEUTRAL_PLACEMENT } from '../placement/placement';
import type { TextMotion } from '../text/motion/text-motion';
import { readTextItem } from '../text/saved-form';
import { readMotion } from '../text/saved-motion';
import type { CaptionFields, TextAlignment } from '../text/text-item';
import type { TextStyle } from '../text/text-style';
import { type FilmTemplateBody, readFilmTemplateBody } from './film-template';
import { readTextTemplateBody, type TextTemplateBody } from './text-template';

export type PresetKind = 'text-style' | 'animation' | 'effect' | 'text-template' | 'film-template';

export const PRESET_KINDS: readonly PresetKind[] = ['text-style', 'animation', 'effect', 'text-template', 'film-template'];

export const PRESET_VERSION = 1;

export const PRESET_MOST_BYTES = 50_000;

export const PRESET_NAME_MOST_LETTERS = 60;

export type TextStyleBody = {
  readonly fontId: string;
  readonly colour: string;
  readonly align: TextAlignment;
  readonly scalePercent: number;
  readonly style?: TextStyle;
  readonly caption?: CaptionFields;
};

export type AnimationBody = TextMotion;

export type EffectBody = {
  readonly look?: Look;
  readonly effects?: PieceEffects;
  readonly equaliser?: Equaliser;
  readonly speed?: Speed;
  /** Clip motion brought in from another app's preset (Premiere Pro Transform, Motion, Opacity). */
  readonly motion?: ImportedMotion;
  /** The app the preset came from, e.g. "Adobe Premiere Pro". */
  readonly from?: string;
};

type Kept<K extends PresetKind, B> = {
  readonly id: string;
  readonly kind: K;
  readonly name: string;
  readonly version: number;
  readonly body: B;
  readonly savedAt: number;
};

export type TextStylePreset = Kept<'text-style', TextStyleBody>;
export type AnimationPreset = Kept<'animation', AnimationBody>;
export type EffectPreset = Kept<'effect', EffectBody>;
export type TextTemplatePreset = Kept<'text-template', TextTemplateBody>;
export type FilmTemplatePreset = Kept<'film-template', FilmTemplateBody>;
export type Preset = TextStylePreset | AnimationPreset | EffectPreset | TextTemplatePreset | FilmTemplatePreset;

export type BodyOf<K extends PresetKind> = Extract<Preset, { kind: K }>['body'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function readTextStyleBody(saved: unknown): TextStyleBody | null {
  if (!isRecord(saved) || typeof saved.fontId !== 'string' || !finite(saved.scalePercent)) return null;
  const item = readTextItem({ ...saved, words: '' });
  const scalePercent = clampPlacement({ ...NEUTRAL_PLACEMENT, scalePercent: saved.scalePercent }).scalePercent;
  return {
    fontId: item.fontId,
    colour: item.colour,
    align: item.align,
    scalePercent,
    ...(item.style ? { style: item.style } : {}),
    ...(item.caption ? { caption: item.caption } : {}),
  };
}

function readAnimationBody(saved: unknown): AnimationBody | null {
  return readMotion(saved) ?? null;
}

function readLook(saved: unknown): Look | undefined {
  if (!isRecord(saved)) return undefined;
  const look = readSavedLook(LOOK_KEYS.map((key) => saved[key]));
  return isNeutralLook(look) ? undefined : look;
}

function readSpeed(saved: unknown): Speed | undefined {
  return SPEEDS.find((speed) => speed === saved);
}

function readEffectBody(saved: unknown): EffectBody | null {
  if (!isRecord(saved)) return null;
  const look = readLook(saved.look);
  const effects = readPieceEffects(saved.effects);
  const equaliser = readEqualiser(saved.equaliser);
  const speed = readSpeed(saved.speed);
  const motion = readImportedMotion(saved.motion);
  const from =
    typeof saved.from === 'string' && saved.from.trim() !== '' ? saved.from.trim().slice(0, PRESET_NAME_MOST_LETTERS) : undefined;
  return {
    ...(motion ? { motion } : {}),
    ...(from ? { from } : {}),
    ...(look ? { look } : {}),
    ...(effects.length > 0 ? { effects } : {}),
    ...(equaliser ? { equaliser } : {}),
    ...(speed === undefined ? {} : { speed }),
  };
}

const BODY_READERS: { readonly [K in PresetKind]: (saved: unknown) => BodyOf<K> | null } = {
  'text-style': readTextStyleBody,
  animation: readAnimationBody,
  effect: readEffectBody,
  'text-template': readTextTemplateBody,
  'film-template': readFilmTemplateBody,
};

export function presetBytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

export function presetName(saved: unknown): string | null {
  if (typeof saved !== 'string') return null;
  const name = saved.trim().slice(0, PRESET_NAME_MOST_LETTERS);
  return name === '' ? null : name;
}

export function readPreset(saved: unknown): Preset | null {
  if (!isRecord(saved) || typeof saved.id !== 'string' || saved.id === '' || !PRESET_KINDS.includes(saved.kind as PresetKind)) return null;
  if (saved.version !== PRESET_VERSION || !finite(saved.savedAt)) return null;
  const name = presetName(saved.name);
  if (name === null || presetBytes(saved) > PRESET_MOST_BYTES) return null;
  const kind = saved.kind as PresetKind;
  const body = BODY_READERS[kind](saved.body);
  if (body === null) return null;
  return { id: saved.id, kind, name, version: PRESET_VERSION, body, savedAt: saved.savedAt } as Preset;
}

export function readPresets(saved: unknown): Preset[] {
  if (!Array.isArray(saved)) return [];
  const seen = new Set<string>();
  return saved.flatMap((each) => {
    const preset = readPreset(each);
    if (!preset || seen.has(preset.id)) return [];
    seen.add(preset.id);
    return [preset];
  });
}

export function makePreset<K extends PresetKind>(
  kind: K,
  id: string,
  name: string,
  body: BodyOf<K>,
  savedAt: number,
): Extract<Preset, { kind: K }> {
  return { id, kind, name, version: PRESET_VERSION, body, savedAt } as Extract<Preset, { kind: K }>;
}
