import { COMPOSER_DEFAULTS, type ComposerSettings } from './composer-settings';

const VIDEO_KINDS = 'video/*';

export function kindsTaken(settings: Pick<ComposerSettings, 'acceptedKinds'> & Partial<Pick<ComposerSettings, 'allowVideos'>>): readonly string[] {
  const { acceptedKinds, allowVideos } = settings;
  return !allowVideos || acceptedKinds.some((kind) => kind.startsWith('video/')) ? acceptedKinds : [...acceptedKinds, VIDEO_KINDS];
}

export type FileVerdict = { ok: true } | { ok: false; reason: string };

export type FileRules = Pick<ComposerSettings, 'acceptedKinds' | 'acceptedLabel' | 'maxFileBytes'> & Partial<Pick<ComposerSettings, 'wrongKind' | 'tooLarge'>>;

type FileFacts = Pick<File, 'name' | 'type' | 'size'>;

const MEGABYTE = 1024 * 1024;

export function megabytes(bytes: number): string {
  const value = bytes / MEGABYTE;
  return `${Number.isInteger(value) ? value : value.toFixed(1)} MB`;
}

function kindMatches(type: string, pattern: string): boolean {
  return pattern.endsWith('/*') ? type.startsWith(pattern.slice(0, -1)) : type === pattern;
}

export function checkFile(file: FileFacts, settings: FileRules): FileVerdict {
  const { wrongKind, tooLarge } = { ...COMPOSER_DEFAULTS, ...settings };
  if (!settings.acceptedKinds.some((pattern) => kindMatches(file.type, pattern))) {
    return { ok: false, reason: wrongKind(file.name, settings.acceptedLabel) };
  }
  if (file.size > settings.maxFileBytes) {
    return {
      ok: false,
      reason: tooLarge(file.name, megabytes(file.size), megabytes(settings.maxFileBytes)),
    };
  }
  return { ok: true };
}
