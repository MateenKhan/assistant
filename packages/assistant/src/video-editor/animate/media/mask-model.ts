import type { VideoClip } from '../video-clips';

export type MaskShape = 'rect' | 'ellipse';

export type MaskBox = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

export type MaskKeyframe = MaskBox & {
  readonly atS: number;
};

export type ClipMask = MaskBox & {
  readonly shape: MaskShape;
  readonly feather: number;
  readonly invert: boolean;
  readonly keyframes?: readonly MaskKeyframe[];
};

const MIN_SIZE = 0.05;
const MAX_FEATHER = 40;
const KEY_TIME_EPSILON = 0.04;

export function defaultMask(shape: MaskShape): ClipMask {
  return {
    shape,
    x: 0.25,
    y: 0.25,
    width: 0.5,
    height: 0.5,
    feather: 4,
    invert: false,
  };
}

export function clampMaskBox(box: MaskBox): MaskBox {
  const width = Math.max(MIN_SIZE, Math.min(1, box.width));
  const height = Math.max(MIN_SIZE, Math.min(1, box.height));
  const x = Math.max(0, Math.min(1 - width, box.x));
  const y = Math.max(0, Math.min(1 - height, box.y));
  return { x, y, width, height };
}

export function clampFeather(feather: number): number {
  return Math.max(0, Math.min(MAX_FEATHER, Math.round(feather)));
}

export function maskBoxAt(mask: ClipMask, localS: number): MaskBox {
  const keys = mask.keyframes;
  if (!keys || keys.length === 0) return { x: mask.x, y: mask.y, width: mask.width, height: mask.height };
  if (localS <= keys[0].atS) return keys[0];
  const last = keys[keys.length - 1];
  if (localS >= last.atS) return last;
  for (let i = 0; i < keys.length - 1; i += 1) {
    const a = keys[i];
    const b = keys[i + 1];
    if (localS >= a.atS && localS <= b.atS) {
      const span = Math.max(0.0001, b.atS - a.atS);
      const t = (localS - a.atS) / span;
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        width: a.width + (b.width - a.width) * t,
        height: a.height + (b.height - a.height) * t,
      };
    }
  }
  return last;
}

export function upsertMaskKeyframe(mask: ClipMask, atS: number, box: MaskBox): ClipMask {
  const clamped = clampMaskBox(box);
  const entry: MaskKeyframe = { atS: Math.max(0, Number(atS.toFixed(3))), ...clamped };
  const existing = mask.keyframes ?? [];
  const filtered = existing.filter((key) => Math.abs(key.atS - entry.atS) > KEY_TIME_EPSILON);
  const keyframes = [...filtered, entry].sort((a, b) => a.atS - b.atS);
  return { ...mask, ...clamped, keyframes };
}

export function maskSvgDataUrl(mask: ClipMask, box: MaskBox): string {
  const feather = clampFeather(mask.feather);
  const pad = feather * 0.6;
  const vb = 100;
  const x = box.x * vb;
  const y = box.y * vb;
  const w = box.width * vb;
  const h = box.height * vb;
  const shape =
    mask.shape === 'ellipse'
      ? `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${mask.invert ? 'black' : 'white'}"${feather > 0 ? ' filter="url(#f)"' : ''}/>`
      : `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${mask.invert ? 'black' : 'white'}"${feather > 0 ? ' filter="url(#f)"' : ''}/>`;
  const filter = feather > 0 ? `<defs><filter id="f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${(pad / 10).toFixed(2)}"/></filter></defs>` : '';
  const bg = `<rect width="100" height="100" fill="${mask.invert ? 'white' : 'black'}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">${filter}${bg}${shape}</svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

export function readClipMask(raw: unknown): ClipMask | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  if (r.shape !== 'rect' && r.shape !== 'ellipse') return undefined;
  const nums = [r.x, r.y, r.width, r.height];
  if (!nums.every((n) => typeof n === 'number' && Number.isFinite(n))) return undefined;
  const box = clampMaskBox({
    x: r.x as number,
    y: r.y as number,
    width: r.width as number,
    height: r.height as number,
  });
  const feather = typeof r.feather === 'number' && Number.isFinite(r.feather) ? clampFeather(r.feather) : 0;
  const invert = r.invert === true;
  const rawKeys = Array.isArray(r.keyframes) ? r.keyframes : undefined;
  const keyframes = rawKeys
    ?.filter((k): k is Record<string, unknown> => typeof k === 'object' && k !== null)
    .filter((k) => [k.atS, k.x, k.y, k.width, k.height].every((n) => typeof n === 'number' && Number.isFinite(n)))
    .map((k) => ({
      atS: Math.max(0, k.atS as number),
      ...clampMaskBox({ x: k.x as number, y: k.y as number, width: k.width as number, height: k.height as number }),
    }))
    .sort((a, b) => a.atS - b.atS);
  return {
    shape: r.shape,
    ...box,
    feather,
    invert,
    ...(keyframes && keyframes.length > 0 ? { keyframes } : {}),
  };
}

export function setClipMask(clip: VideoClip, update: (mask: ClipMask | undefined) => ClipMask | undefined, useStore: (fn: (clips: readonly VideoClip[]) => readonly VideoClip[]) => void): void {
  useStore((clips) =>
    clips.map((item) => {
      if (item.id !== clip.id) return item;
      const next = update(item.mask);
      if (!next) {
        const { mask: _dropped, ...rest } = item;
        return rest;
      }
      return { ...item, mask: next };
    }),
  );
}
