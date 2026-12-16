import type { ImportedAnchor, ImportedEase, ImportedEffect, ImportedKey, ImportedLook, ImportResult, PresetReader } from './import-model';
import { child, readXml, textOf, type XmlNode } from './xml';

/**
 * Adobe Premiere Pro effect presets (.prfpset): "Effect Presets and Custom Items.prfpset" in
 * Documents\Adobe\Premiere Pro\<version>\Profile-<name>, or a file exported with Export Preset.
 */

/** Premiere counts time in ticks: 254,016,000,000 a second. */
export const TICKS_PER_SECOND = 254_016_000_000;
const MS_PER_SECOND = 1000;
const TICKS_PER_MS = TICKS_PER_SECOND / MS_PER_SECOND;
const CENTRE = 0.5;
const PERCENT = 100;
const BEZIER = '5';
const SAME = 1e-6;

/** Premiere preset Type: 0 scales over the clip, 1 counts from its In point, 2 counts back from its Out point. */
const ANCHOR_BY_TYPE: Readonly<Record<string, ImportedAnchor>> = { '0': 'stretch', '1': 'in', '2': 'out' };

const TRANSFORMS: ReadonlySet<string> = new Set(['AE.ADBE Geometry2', 'AE.ADBE Geometry', 'AE.ADBE Motion']);
const OPACITY = 'AE.ADBE Opacity';
const BRIGHTNESS_CONTRAST = new Set(['AE.ADBE Brightness & Contrast 2', 'AE.ADBE Brightness & Contrast']);
const LUMETRI = 'AE.ADBE Lumetri';
/** One stop of Lumetri exposure as brightness steps. */
const EXPOSURE_STEP = 25;

type Key = { readonly atTicks: number; readonly value: readonly number[]; readonly ease: ImportedEase };
type Track = { readonly keys: readonly Key[] };
type Param = { readonly name: string; readonly track: Track };

type Objects = ReadonlyMap<string, XmlNode>;

function numbers(raw: string): number[] | null {
  if (raw === 'true' || raw === 'false') return null;
  const parts = raw.split(':').map(Number);
  return parts.every(Number.isFinite) ? parts : null;
}

function keyOf(raw: string): Key | null {
  const fields = raw.split(',');
  const value = numbers(fields[1] ?? '');
  const atTicks = Number(fields[0]);
  if (value === null || !Number.isFinite(atTicks)) return null;
  return { atTicks, value, ease: fields[2] === BEZIER ? 'smooth' : 'linear' };
}

function trackOf(param: XmlNode): Track | null {
  const keys = (textOf(param, 'Keyframes') ?? '')
    .split(';')
    .filter((each) => each.trim() !== '')
    .map(keyOf)
    .filter((each): each is Key => each !== null);
  if (keys.length > 0) return { keys: keys.sort((a, b) => a.atTicks - b.atTicks) };
  // Not animated: the value lives in StartKeyframe. CurrentValue is often a dummy 0, so it is never read.
  const start = keyOf(textOf(param, 'StartKeyframe') ?? '');
  return start ? { keys: [{ ...start, atTicks: Number.NaN }] } : null;
}

function animated(track: Track): boolean {
  return track.keys.length > 1 || (track.keys.length === 1 && Number.isFinite(track.keys[0].atTicks));
}

function valueAt(track: Track, atTicks: number, index = 0): number {
  const { keys } = track;
  const first = keys[0];
  if (keys.length === 1 || !Number.isFinite(first.atTicks) || atTicks <= first.atTicks) return first.value[index] ?? 0;
  for (let at = 1; at < keys.length; at += 1) {
    const before = keys[at - 1];
    const after = keys[at];
    if (atTicks <= after.atTicks) {
      const share = (atTicks - before.atTicks) / Math.max(SAME, after.atTicks - before.atTicks);
      const from = before.value[index] ?? 0;
      return from + ((after.value[index] ?? 0) - from) * share;
    }
  }
  return keys[keys.length - 1].value[index] ?? 0;
}

function easeAt(tracks: readonly Track[], atTicks: number): ImportedEase {
  for (const track of tracks) {
    const key = track.keys.find((each) => Math.abs(each.atTicks - atTicks) < SAME);
    if (key) return key.ease;
  }
  return 'linear';
}

function paramsOf(component: XmlNode, objects: Objects): Param[] {
  const params = child(child(component, 'Component'), 'Params');
  return (params?.children ?? []).flatMap((ref) => {
    const node = objects.get(ref.attrs.ObjectRef ?? '');
    const track = node ? trackOf(node) : null;
    const name = node ? (textOf(node, 'Name') ?? '').trim() : '';
    return node && track && name !== '' ? [{ name, track }] : [];
  });
}

function trackNamed(params: readonly Param[], ...names: string[]): Track | null {
  for (const name of names) {
    const found = params.find((each) => each.name === name);
    if (found) return found.track;
  }
  return null;
}

type MotionTracks = {
  scale: Track | null;
  position: Track | null;
  /** The picture's own point that sits at Position, and that it scales about. */
  anchor: Track | null;
  rotation: Track | null;
  opacity: Track | null;
};

type Piece = {
  readonly type: string;
  readonly inTicks: number;
  readonly outTicks: number;
  readonly matchName: string;
  readonly displayName: string;
  readonly params: readonly Param[];
};

function piecesOf(item: XmlNode, objects: Objects): Piece[] {
  const data = objects.get(child(child(item, 'TreeItemBase'), 'Data')?.attrs.ObjectRef ?? '');
  const presets = child(data, 'FilterPresets');
  return (presets?.children ?? []).flatMap((ref) => {
    const preset = objects.get(ref.attrs.ObjectRef ?? '');
    const component = objects.get(child(preset, 'Component')?.attrs.ObjectRef ?? '');
    if (!preset || !component) return [];
    const matchName = textOf(component, 'MatchName') ?? textOf(preset, 'FilterMatchName') ?? '';
    return [
      {
        type: textOf(preset, 'Type') ?? '1',
        inTicks: Number(textOf(preset, 'AnchorInPoint') ?? '0'),
        outTicks: Number(textOf(preset, 'AnchorOutPoint') ?? '0'),
        matchName,
        displayName: textOf(child(component, 'Component'), 'DisplayName') || matchName.replace(/^(AE|PR)\./, ''),
        params: component.tag === 'VideoFilterComponent' ? paramsOf(component, objects) : [],
      },
    ];
  });
}

function addTransform(tracks: MotionTracks, piece: Piece, notes: string[]): void {
  const { params } = piece;
  tracks.scale ??= trackNamed(params, 'Scale Height', 'Scale');
  tracks.position ??= trackNamed(params, 'Position');
  tracks.anchor ??= trackNamed(params, 'Anchor Point');
  tracks.rotation ??= trackNamed(params, 'Rotation');
  if (piece.matchName !== 'AE.ADBE Motion') tracks.opacity ??= trackNamed(params, 'Opacity');
  const width = trackNamed(params, 'Scale Width');
  const uniform = params.find((each) => each.name === '' || each.name === 'Uniform Scale');
  if (width && animated(width) && !uniform) notes.push(`${piece.displayName}: width and height scaled apart, kept as one scale`);
}

function lookFrom(pieces: readonly Piece[]): ImportedLook | null {
  const look: { brightness?: number; contrast?: number; saturation?: number; warmth?: number } = {};
  for (const piece of pieces) {
    const at = (name: string): number | null => {
      const track = trackNamed(piece.params, name);
      return track ? valueAt(track, track.keys[0].atTicks) : null;
    };
    if (BRIGHTNESS_CONTRAST.has(piece.matchName)) {
      look.brightness = at('Brightness') ?? look.brightness;
      look.contrast = at('Contrast') ?? look.contrast;
    }
    if (piece.matchName === LUMETRI) {
      const exposure = at('Exposure');
      if (exposure) look.brightness = exposure * EXPOSURE_STEP;
      look.contrast = at('Contrast') || look.contrast;
      const saturation = at('Saturation');
      if (saturation !== null && saturation !== 0 && saturation !== PERCENT) look.saturation = saturation - PERCENT;
      look.warmth = at('Temperature') || look.warmth;
    }
  }
  const kept = Object.entries(look).filter(([, value]) => value !== undefined && Math.abs(value) > SAME);
  return kept.length > 0 ? (Object.fromEntries(kept) as ImportedLook) : null;
}

/**
 * Where the picture's centre lands, as a share of the frame from its centre. Premiere puts the anchor point at Position
 * and scales about it, so the centre sits at position + (centre - anchor) x scale.
 */
function centreShares(tracks: MotionTracks, atTicks: number): { xShare: number; yShare: number } | null {
  if (!tracks.position && !tracks.anchor) return null;
  const scale = (tracks.scale ? valueAt(tracks.scale, atTicks) : PERCENT) / PERCENT;
  const at = (track: Track | null, index: number): number => (track ? valueAt(track, atTicks, index) : CENTRE);
  return {
    xShare: at(tracks.position, 0) - CENTRE + (CENTRE - at(tracks.anchor, 0)) * scale,
    yShare: at(tracks.position, 1) - CENTRE + (CENTRE - at(tracks.anchor, 1)) * scale,
  };
}

function motionKeys(tracks: MotionTracks, startTicks: number): ImportedKey[] {
  const all = [tracks.scale, tracks.position, tracks.anchor, tracks.rotation, tracks.opacity].filter(
    (each): each is Track => each !== null,
  );
  const times = [...new Set(all.filter(animated).flatMap((track) => track.keys.map((key) => key.atTicks)))].sort((a, b) => a - b);
  const moments = times.length > 0 ? times : [startTicks];
  return moments.map((atTicks) => ({
    // Keys before the anchor are kept: they set where the motion comes from.
    atMs: (atTicks - startTicks) / TICKS_PER_MS,
    ...(tracks.scale ? { scalePercent: valueAt(tracks.scale, atTicks) } : {}),
    ...(centreShares(tracks, atTicks) ?? {}),
    ...(tracks.rotation ? { rotationDegrees: valueAt(tracks.rotation, atTicks) } : {}),
    ...(tracks.opacity ? { opacity: valueAt(tracks.opacity, atTicks) / PERCENT } : {}),
    ease: easeAt(all, atTicks),
  }));
}

function neutral(key: ImportedKey): boolean {
  return (
    Math.abs((key.scalePercent ?? PERCENT) - PERCENT) < SAME &&
    Math.abs(key.xShare ?? 0) < SAME &&
    Math.abs(key.yShare ?? 0) < SAME &&
    Math.abs(key.rotationDegrees ?? 0) < SAME &&
    Math.abs((key.opacity ?? 1) - 1) < SAME
  );
}

function effectOf(item: XmlNode, objects: Objects): ImportedEffect | null {
  const name = (textOf(child(item, 'TreeItemBase'), 'Name') ?? '').trim();
  const pieces = piecesOf(item, objects);
  if (name === '' || pieces.length === 0) return null;
  const tracks: MotionTracks = { scale: null, position: null, anchor: null, rotation: null, opacity: null };
  const notes: string[] = [];
  const skipped = new Set<string>();
  let timing: Piece | null = null;
  for (const piece of pieces) {
    if (TRANSFORMS.has(piece.matchName)) addTransform(tracks, piece, notes);
    else if (piece.matchName === OPACITY) tracks.opacity ??= trackNamed(piece.params, 'Opacity');
    else if (!BRIGHTNESS_CONTRAST.has(piece.matchName) && piece.matchName !== LUMETRI) {
      skipped.add(piece.displayName);
      continue;
    }
    timing ??= piece;
  }
  const look = lookFrom(pieces);
  const keys = timing ? motionKeys(tracks, timing.inTicks) : [];
  const moves = keys.some((key) => !neutral(key));
  const motion =
    timing && moves
      ? {
          anchor: ANCHOR_BY_TYPE[timing.type] ?? 'in',
          spanMs: Math.max(0, (timing.outTicks - timing.inTicks) / TICKS_PER_MS),
          keys,
        }
      : null;
  return { name, description: descriptionOf(item, objects), motion, look, skipped: [...skipped, ...notes] };
}

function descriptionOf(item: XmlNode, objects: Objects): string {
  const data = objects.get(child(child(item, 'TreeItemBase'), 'Data')?.attrs.ObjectRef ?? '');
  const first = objects.get(child(data, 'FilterPresets')?.children[0]?.attrs.ObjectRef ?? '');
  return (textOf(first, 'Description') ?? '').replace(/\s+/g, ' ').trim();
}

function readPrfpset(text: string): ImportResult {
  const document = child(readXml(text), 'PremiereData');
  if (!document) throw new Error('This is not a Premiere Pro preset file.');
  const objects = new Map<string, XmlNode>();
  for (const node of document.children) if (node.attrs.ObjectID) objects.set(node.attrs.ObjectID, node);
  const effects: ImportedEffect[] = [];
  const notes: string[] = [];
  for (const node of document.children) {
    if (node.tag !== 'TreeItem') continue;
    const effect = effectOf(node, objects);
    if (!effect) continue;
    if (effect.motion || effect.look) effects.push(effect);
    else notes.push(`${effect.name}: nothing this editor can do (${effect.skipped.join(', ') || 'no settings'})`);
  }
  return { app: 'Adobe Premiere Pro', what: 'effect presets', shortcuts: null, unboundActions: [], effects, notes };
}

export const PREMIERE_PRESETS_READER: PresetReader = {
  id: 'premiere-prfpset',
  app: 'Adobe Premiere Pro',
  what: 'effect presets (.prfpset)',
  endings: ['.prfpset'],
  recognises: (text) => text.includes('<PremiereData') && (text.includes('<FilterPreset') || text.includes('<BinTreeItem')),
  read: readPrfpset,
};
