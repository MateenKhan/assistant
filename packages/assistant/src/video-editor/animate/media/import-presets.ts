import type { ImportedEffect, ImportResult } from '../../packages/preset-import/import-model';
import { readPresetFile } from '../../packages/preset-import/readers';
import { takeLayout } from '../../packages/timeline/shortcut-map';
import { NEUTRAL_LOOK } from '../legacy/cutting-room/look/look';
import type { EffectBody } from '../legacy/cutting-room/presets/preset-record';
import { loadPresets, savePreset, usePresets } from '../legacy/cutting-room/presets/use-presets';

/** Brings presets from other apps into the editor: effect presets become this editor's presets, keyboard layouts its keys. */

export type ImportReport = {
  readonly lines: readonly string[];
  readonly added: number;
};

function bodyOf(effect: ImportedEffect, app: string): EffectBody {
  return {
    from: app,
    ...(effect.motion ? { motion: effect.motion } : {}),
    ...(effect.look ? { look: { ...NEUTRAL_LOOK, ...effect.look } } : {}),
  };
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function takeEffects(result: ImportResult, lines: string[]): number {
  const names = new Set(usePresets.getState().presets.map((preset) => preset.name));
  let added = 0;
  const partial: string[] = [];
  let already = 0;
  for (const effect of result.effects) {
    if (names.has(effect.name)) {
      already += 1;
      continue;
    }
    if (!savePreset('effect', bodyOf(effect, result.app), effect.name)) {
      lines.push(`${effect.name}: too many keyframes to keep as one preset.`);
      continue;
    }
    names.add(effect.name);
    added += 1;
    if (effect.skipped.length > 0) partial.push(`${effect.name} (without ${effect.skipped.join(', ')})`);
  }
  lines.push(`${plural(added, 'effect preset')} added from ${result.app}.`);
  if (already > 0) lines.push(`${plural(already, 'preset')} already here by the same name, left as they were.`);
  if (partial.length > 0) lines.push(`Brought in without the parts this editor cannot do: ${partial.join('; ')}.`);
  return added;
}

function takeShortcuts(result: ImportResult, lines: string[]): number {
  const shortcuts = result.shortcuts ?? [];
  const changed = takeLayout(shortcuts, result.unboundActions);
  lines.push(`${plural(shortcuts.length, 'key')} for ${plural(changed, 'command')} taken from the ${result.app} layout.`);
  return changed;
}

export async function importPresetFiles(files: readonly File[]): Promise<ImportReport> {
  if (!usePresets.getState().loaded) await loadPresets();
  const lines: string[] = [];
  let added = 0;
  for (const file of files) {
    const outcome = readPresetFile(file.name, await file.text());
    if (!outcome.ok) {
      lines.push(outcome.problem);
      continue;
    }
    const { result } = outcome;
    if (result.shortcuts) added += takeShortcuts(result, lines);
    if (result.effects.length > 0 || result.shortcuts === null) added += takeEffects(result, lines);
    for (const note of result.notes) lines.push(note);
  }
  return { lines, added };
}
