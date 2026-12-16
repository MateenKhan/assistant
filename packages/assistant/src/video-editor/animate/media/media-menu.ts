import { rankSearch } from '../../packages/search';

export type MediaSource = 'app' | 'device' | 'existing';

export type MediaMenuView = 'pills' | MediaSource;

export type MediaPill = { readonly source: MediaSource; readonly caption: string; readonly label: string };

const APP_PILL: MediaPill = { source: 'app', caption: 'App', label: 'Camera shots of this design' };
const DEVICE_PILL: MediaPill = { source: 'device', caption: 'Device', label: 'Videos and photos from this device' };
const EXISTING_PILL: MediaPill = { source: 'existing', caption: 'Existing', label: 'Your saved projects' };

const MEDIA_CRUMB = 'Media';
const ALL_PILLS: readonly MediaPill[] = [APP_PILL, DEVICE_PILL, EXISTING_PILL];

export const BREADCRUMB_SEPARATOR = '›';

export function breadcrumb(source: MediaSource): readonly string[] {
  return [MEDIA_CRUMB, ALL_PILLS.find((pill) => pill.source === source)?.caption ?? source];
}

export const MEDIA_MENU_START: MediaMenuView = 'pills';

export function mediaPills(hasAppShots: boolean): readonly MediaPill[] {
  return hasAppShots ? [APP_PILL, DEVICE_PILL, EXISTING_PILL] : [DEVICE_PILL, EXISTING_PILL];
}

export function startView(pills: readonly MediaPill[], requested: MediaSource | null): MediaMenuView {
  return requested !== null && pills.some((pill) => pill.source === requested) ? requested : MEDIA_MENU_START;
}

export function openSource(source: MediaSource): MediaMenuView {
  return source;
}

export function stepBack(view: MediaMenuView): MediaMenuView | null {
  return view === 'pills' ? null : 'pills';
}

export type SearchableShot = { readonly name: string; readonly searchWords: readonly string[] };

const SHOT_FUZZY_FROM_LETTERS = 3;

export function matchingShots<T extends SearchableShot>(shots: readonly T[], text: string): readonly T[] {
  return rankSearch(shots, text, (shot) => [shot.name, ...shot.searchWords], { fuzzyFromLetters: SHOT_FUZZY_FROM_LETTERS }).map(
    (hit) => hit.item,
  );
}
