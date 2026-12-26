import { COMPOSER_DEFAULTS, type ComposerSettings } from './composer-settings';

const ANY_VIDEO = 'video/*';

export function kindsTaken({ acceptedKinds, allowVideos }: Pick<ComposerSettings, 'acceptedKinds'> & Partial<Pick<ComposerSettings, 'allowVideos'>>): readonly string[] {
  return allowVideos && !acceptedKinds.includes(ANY_VIDEO) ? [...acceptedKinds, ANY_VIDEO] : acceptedKinds;
}

export type FileVerdict = { ok: true } | { ok: false; reason: string };

export type FileRules = Pick<ComposerSettings, 'acceptedKinds' | 'acceptedLabel' | 'maxFileBytes'> & Partial<Pick<ComposerSettings, 'wrongKind' | 'tooLarge' | 'maxVideoBytes' | 'allowVideos'>>;

type FileFacts = Pick<File, 'name' | 'type' | 'size'>;

const MEGABYTE = 1024 * 1024;

const SHOWN_VIDEO_BYTES = 100 * MEGABYTE;

export function megabytes(bytes: number): string {
  const value = bytes / MEGABYTE;
  return `${Number.isInteger(value) ? value : value.toFixed(1)} MB`;
}

function kindMatches(type: string, pattern: string): boolean {
  return pattern.endsWith('/*') ? type.startsWith(pattern.slice(0, -1)) : type === pattern;
}

function isAccepted(type: string, settings: Pick<FileRules, 'acceptedKinds'>): boolean {
  return settings.acceptedKinds.some((pattern) => kindMatches(type, pattern));
}

export function onlyShown(type: string, settings: Pick<FileRules, 'acceptedKinds' | 'allowVideos'>): boolean {
  return settings.allowVideos === true && type.startsWith('video/') && !isAccepted(type, settings);
}

export function mostBytes(type: string, settings: Pick<FileRules, 'acceptedKinds' | 'allowVideos' | 'maxFileBytes' | 'maxVideoBytes'>): number {
  if (!type.startsWith('video/')) return settings.maxFileBytes;
  return settings.maxVideoBytes || (onlyShown(type, settings) ? SHOWN_VIDEO_BYTES : settings.maxFileBytes);
}

export function checkFile(file: FileFacts, settings: FileRules): FileVerdict {
  const { wrongKind, tooLarge } = { ...COMPOSER_DEFAULTS, ...settings };
  if (!isAccepted(file.type, settings) && !onlyShown(file.type, settings)) {
    return { ok: false, reason: wrongKind(file.name, settings.acceptedLabel) };
  }
  const most = mostBytes(file.type, settings);
  if (file.size > most) {
    return {
      ok: false,
      reason: tooLarge(file.name, megabytes(file.size), megabytes(most)),
    };
  }
  return { ok: true };
}
