import type { DeviceRow } from './device';

export function SavedKey({ row }: { row: DeviceRow }) {
  const info = row.keyInfo;
  if (!info) return null;
  return (
    <small className="ap-saved-key">
      <bdi>{info.masked}</bdi> · {info.savedAt ? 'Saved here ' + new Date(info.savedAt).toLocaleString() : 'Save date unavailable'}
    </small>
  );
}
