export type VolumePoint = { readonly atMs: number; readonly gain: number };

export type VolumeLine = { readonly gain: number; readonly points: readonly VolumePoint[] };

export const MOST_GAIN = 10;
const UNITY = 1;
const UNITY_SHARE = 0.6;
const ABOVE_UNITY_SHARE = 1 - UNITY_SHARE;
const SNAP_SHARE = 0.035;
const DB_PER_DECADE = 20;
const PERCENT = 100;
const DB_DIGITS = 1;

export const FLAT_LINE: VolumeLine = { gain: UNITY, points: [] };

export function clampGain(gain: number): number {
  return Math.max(0, Math.min(MOST_GAIN, gain));
}

export function lineGainAt(line: VolumeLine | undefined, localMs: number): number {
  if (!line) return UNITY;
  const { points } = line;
  if (points.length === 0) return line.gain;
  if (localMs <= points[0].atMs) return points[0].gain;
  const last = points[points.length - 1];
  if (localMs >= last.atMs) return last.gain;
  let index = 1;
  while (points[index].atMs < localMs) index += 1;
  const before = points[index - 1];
  const after = points[index];
  const span = after.atMs - before.atMs;
  return span <= 0 ? after.gain : before.gain + ((after.gain - before.gain) * (localMs - before.atMs)) / span;
}

export function gainShare(gain: number): number {
  return gain <= UNITY
    ? UNITY_SHARE * Math.max(0, gain)
    : UNITY_SHARE + (ABOVE_UNITY_SHARE * Math.log10(Math.min(MOST_GAIN, gain))) / Math.log10(MOST_GAIN);
}

export function shareGain(share: number): number {
  const clamped = Math.max(0, Math.min(1, share));
  if (Math.abs(clamped - UNITY_SHARE) < SNAP_SHARE) return UNITY;
  return clamped <= UNITY_SHARE ? clamped / UNITY_SHARE : MOST_GAIN ** ((clamped - UNITY_SHARE) / ABOVE_UNITY_SHARE);
}

export function gainWords(gain: number): string {
  const percent = `${Math.round(gain * PERCENT)}%`;
  if (gain <= 0) return `${percent} · silent`;
  const db = DB_PER_DECADE * Math.log10(gain);
  return `${percent} · ${db > 0 ? '+' : ''}${db.toFixed(DB_DIGITS)} dB`;
}

function sorted(points: readonly VolumePoint[]): VolumePoint[] {
  return [...points].sort((a, b) => a.atMs - b.atMs);
}

export function withPointAdded(line: VolumeLine, atMs: number): { readonly line: VolumeLine; readonly index: number } {
  const point = { atMs, gain: lineGainAt(line, atMs) };
  const points = sorted([...line.points, point]);
  return { line: { ...line, points }, index: points.indexOf(point) };
}

export function withPointMoved(line: VolumeLine, index: number, point: VolumePoint, lengthMs: number): VolumeLine {
  const before = index > 0 ? line.points[index - 1].atMs : 0;
  const after = index < line.points.length - 1 ? line.points[index + 1].atMs : lengthMs;
  const atMs = Math.max(before, Math.min(after, point.atMs));
  return { ...line, points: line.points.map((each, at) => (at === index ? { atMs, gain: clampGain(point.gain) } : each)) };
}

export function withPointRemoved(line: VolumeLine, index: number): VolumeLine {
  const removed = line.points[index];
  const points = line.points.filter((_, at) => at !== index);
  return points.length === 0 && removed ? { gain: removed.gain, points } : { ...line, points };
}

export function withLineScaled(line: VolumeLine, fromGain: number, toGain: number): VolumeLine {
  const factor = fromGain > 0 ? toGain / fromGain : 0;
  if (line.points.length === 0 || fromGain <= 0)
    return { ...line, gain: clampGain(toGain), points: line.points.map((each) => ({ ...each, gain: clampGain(toGain) })) };
  return { gain: clampGain(line.gain * factor), points: line.points.map((each) => ({ ...each, gain: clampGain(each.gain * factor) })) };
}

export function isFlatLine(line: VolumeLine | undefined): boolean {
  return !line || (line.points.length === 0 && line.gain === UNITY);
}

export function readVolumeLine(raw: unknown): VolumeLine | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { gain, points } = raw as { gain?: unknown; points?: unknown };
  if (typeof gain !== 'number' || !Number.isFinite(gain) || !Array.isArray(points)) return null;
  const read: VolumePoint[] = [];
  for (const point of points) {
    const { atMs, gain: pointGain } = (point ?? {}) as { atMs?: unknown; gain?: unknown };
    if (typeof atMs !== 'number' || typeof pointGain !== 'number' || !Number.isFinite(atMs) || !Number.isFinite(pointGain) || atMs < 0)
      return null;
    read.push({ atMs, gain: clampGain(pointGain) });
  }
  return { gain: clampGain(gain), points: sorted(read) };
}
