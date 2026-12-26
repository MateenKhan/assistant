import { COMPOSER_DEFAULTS, type ComposerSettings } from './composer-settings';

export type FileVerdict = { ok: true } | { ok: false; reason: string };

export type FileRules = Pick<ComposerSettings, 'acceptedKinds' | 'acceptedLabel' | 'maxFileBytes'> & Partial<Pick<ComposerSettings, 'wrongKind' | 'tooLarge' | 'maxVideoBytes'>>;

type FileFacts = Pick<File, 'name' | 'type' | 'size'>;

const MEGABYTE = 1024 * 1024;

export function megabytes(bytes: number): string {
  const value = bytes / MEGABYTE;
  return `${Number.isInteger(value) ? value : value.toFixed(1)} MB`;
}

function kindMatches(type: string, pattern: string): boolean {
  return pattern.endsWith('/*') ? type.startsWith(pattern.slice(0, -1)) : type === pattern;
}

export function mostBytes(type: string, settings: Pick<FileRules, 'maxFileBytes' | 'maxVideoBytes'>): number {
  return type.startsWith('video/') && settings.maxVideoBytes ? settings.maxVideoBytes : settings.maxFileBytes;
}

export function checkFile(file: FileFacts, settings: FileRules): FileVerdict {
  const { wrongKind, tooLarge } = { ...COMPOSER_DEFAULTS, ...settings };
  if (!settings.acceptedKinds.some((pattern) => kindMatches(file.type, pattern))) {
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
