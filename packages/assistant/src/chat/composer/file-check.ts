import type { ComposerSettings } from './composer-settings';

export type FileVerdict = { ok: true } | { ok: false; reason: string };

type FileFacts = Pick<File, 'name' | 'type' | 'size'>;

const MEGABYTE = 1024 * 1024;

export function megabytes(bytes: number): string {
  const value = bytes / MEGABYTE;
  return `${Number.isInteger(value) ? value : value.toFixed(1)} MB`;
}

function kindMatches(type: string, pattern: string): boolean {
  return pattern.endsWith('/*') ? type.startsWith(pattern.slice(0, -1)) : type === pattern;
}

export function checkFile(file: FileFacts, settings: Pick<ComposerSettings, 'acceptedKinds' | 'acceptedLabel' | 'maxFileBytes'>): FileVerdict {
  if (!settings.acceptedKinds.some((pattern) => kindMatches(file.type, pattern))) {
    return { ok: false, reason: `${file.name} was not added: this box takes ${settings.acceptedLabel} only.` };
  }
  if (file.size > settings.maxFileBytes) {
    return {
      ok: false,
      reason: `${file.name} was not added: it is ${megabytes(file.size)} and the most this box takes is ${megabytes(settings.maxFileBytes)}.`,
    };
  }
  return { ok: true };
}
