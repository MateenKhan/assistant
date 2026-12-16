import type { ImportResult, PresetReader } from './import-model';
import { PREMIERE_KEYS_READER } from './premiere-kys';
import { PREMIERE_PRESETS_READER } from './premiere-prfpset';

/**
 * Every app this editor can take presets from. To add an app, write one reader (see import-model.ts) and list it here;
 * the import buttons, the report and the apply step need no change.
 */
export const PRESET_READERS: readonly PresetReader[] = [PREMIERE_KEYS_READER, PREMIERE_PRESETS_READER];

/** For a file picker's accept list. */
export const PRESET_FILE_ENDINGS: string = PRESET_READERS.flatMap((reader) => reader.endings).join(',');

const READ_ERROR = 'This file could not be read.';

export type ReadOutcome = { readonly ok: true; readonly result: ImportResult } | { readonly ok: false; readonly problem: string };

function endingOf(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot < 0 ? '' : fileName.slice(dot).toLowerCase();
}

export function supportedApps(): string {
  return PRESET_READERS.map((reader) => `${reader.app} ${reader.what}`).join(', ');
}

/** Picks the reader by the file's ending, or by its contents when the ending is unknown, and reads it. */
export function readPresetFile(fileName: string, text: string): ReadOutcome {
  const ending = endingOf(fileName);
  const reader =
    PRESET_READERS.find((each) => each.endings.includes(ending) && each.recognises(text)) ??
    PRESET_READERS.find((each) => each.recognises(text));
  if (!reader) return { ok: false, problem: `${fileName}: not a preset file this editor knows. It takes ${supportedApps()}.` };
  try {
    return { ok: true, result: reader.read(text) };
  } catch (error) {
    return { ok: false, problem: `${fileName}: ${error instanceof Error ? error.message : READ_ERROR}` };
  }
}
