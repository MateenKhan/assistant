import type { ImportedShortcut, ImportResult, PresetReader } from './import-model';
import { child, readXml, textOf, type XmlNode } from './xml';

/**
 * Adobe Premiere Pro keyboard layouts (.kys): your own ("[Custom].kys" in Documents\Adobe\Premiere Pro\<version>\Profile-<name>\Win)
 * and the layouts Premiere ships (its defaults, Avid Media Composer, Final Cut Pro 7).
 */

/** Premiere command → this editor's shortcut action. */
export const PREMIERE_COMMANDS: Readonly<Record<string, string>> = {
  'cmd.transport.toggleplay': 'play',
  'cmd.transport.shuttle.left': 'shuttle-left',
  'cmd.transport.shuttle.stop': 'shuttle-stop',
  'cmd.transport.shuttle.right': 'shuttle-right',
  'cmd.transport.step.back': 'frame-back',
  'cmd.transport.step.forward': 'frame-forward',
  'cmd.transport.step.back.five': 'five-back',
  'cmd.transport.step.forward.five': 'five-forward',
  'cmd.tlnav.prev.edit': 'prev-edit',
  'cmd.tlnav.next.edit': 'next-edit',
  'cmd.transport.sequence.start': 'go-start',
  'cmd.transport.sequence.end': 'go-end',
  'cmd.monitor.loop': 'loop',
  'cmd.tools.01pointer': 'select-tool',
  'cmd.tools.06razor': 'razor-tool',
  'cmd.sequence.razorateditline': 'add-edit',
  'cmd.edit.clear': 'delete',
  'cmd.edit.rippledelete': 'delete',
  'cmd.timeline.ripple.delete': 'delete',
  'cmd.edit.undo': 'undo',
  'cmd.edit.redo': 'redo',
  'cmd.edit.deselectall': 'deselect',
  'cmd.sequence.snap': 'snap',
  'cmd.zoom.in': 'zoom-in',
  'cmd.zoom.out': 'zoom-out',
  'cmd.tlnav.zoomto.sequence': 'zoom-fit',
  'cmd.file.save': 'save-film',
  'cmd.file.openproject': 'open-film',
  'cmd.file.export.movie': 'export',
  'cmd.edit.keyboardshortcuts': 'shortcuts',
};

/** Contexts whose keys work in a timeline. Other panels (project, titler, effect controls) have nothing to match here. */
const CONTEXTS: ReadonlySet<string> = new Set(['context.global', 'context.timeline', 'context.program.monitor']);

const CHARACTER_FLAG = 0x80000000;
const CHARACTER_MASK = 0xffff;

/** Layout version 5 and up: Adobe's own codes for keys that are not characters. Read from Premiere's own files. */
const ADOBE_KEYS: ReadonlyMap<number, string> = new Map([
  [0x1, 'Space'],
  [0x2, 'Backspace'],
  [0x3, 'Tab'],
  [0x4, 'Enter'],
  [0x7, 'F1'],
  [0x10, 'F9'],
  [0x11, 'F10'],
  [0x23, 'Delete'],
  [0x24, 'Home'],
  [0x25, 'End'],
  [0x26, 'PageUp'],
  [0x27, 'PageDown'],
  [0x2a, 'Left'],
  [0x2b, 'Right'],
  [0x2c, 'Up'],
  [0x2d, 'Down'],
]);

/** Layout version 4 and below: Windows virtual-key codes. */
const WINDOWS_KEYS: ReadonlyMap<number, string> = new Map([
  [0x08, 'Backspace'],
  [0x09, 'Tab'],
  [0x0d, 'Enter'],
  [0x1b, 'Escape'],
  [0x20, 'Space'],
  [0x21, 'PageUp'],
  [0x22, 'PageDown'],
  [0x23, 'End'],
  [0x24, 'Home'],
  [0x25, 'Left'],
  [0x26, 'Up'],
  [0x27, 'Right'],
  [0x28, 'Down'],
  [0x2e, 'Delete'],
  [0x6a, 'Num*'],
  [0x6b, 'Num+'],
  [0x6d, 'Num-'],
  [0x6f, 'Num/'],
  [0xba, ';'],
  [0xbb, '='],
  [0xbc, ','],
  [0xbd, '-'],
  [0xbe, '.'],
  [0xbf, '/'],
  [0xc0, '`'],
  [0xdb, '['],
  [0xdc, '\\'],
  [0xdd, ']'],
  [0xde, "'"],
]);

function windowsKey(code: number): string | null {
  if ((code >= 0x30 && code <= 0x39) || (code >= 0x41 && code <= 0x5a)) return String.fromCharCode(code);
  if (code >= 0x60 && code <= 0x69) return `Num${code - 0x60}`;
  if (code >= 0x70 && code <= 0x87) return `F${code - 0x6f}`;
  return WINDOWS_KEYS.get(code) ?? null;
}

function characterKey(code: number): string | null {
  const character = String.fromCharCode(code & CHARACTER_MASK);
  if (/^[a-z]$/i.test(character)) return character.toUpperCase();
  return /^[0-9=\-\\`[\];',./]$/.test(character) ? character : null;
}

export function keyName(code: number, layoutVersion: number): string | null {
  if (layoutVersion <= 4) return windowsKey(code);
  // Unsigned compare: the flag is the top bit.
  if (code >= CHARACTER_FLAG) return characterKey(code);
  return ADOBE_KEYS.get(code) ?? null;
}

function comboOf(item: XmlNode, layoutVersion: number): string | null {
  const raw = textOf(item, 'virtualkey');
  if (raw === undefined) return null;
  const key = keyName(Number(raw), layoutVersion);
  if (key === null) return null;
  const on = (name: string): boolean => textOf(item, `modifier.${name}`) === 'true';
  return [on('ctrl') ? 'Ctrl' : '', on('alt') ? 'Alt' : '', on('shift') ? 'Shift' : '', key].filter(Boolean).join('+');
}

function editContexts(shortcuts: XmlNode): readonly XmlNode[] {
  const editMode = child(shortcuts, 'mode.Edit');
  return (editMode ?? shortcuts).children.filter((context) => CONTEXTS.has(context.tag));
}

function readKys(text: string): ImportResult {
  const shortcuts = child(child(readXml(text), 'PremiereData'), 'shortcuts');
  if (!shortcuts) throw new Error('This is not a Premiere Pro keyboard layout.');
  const layoutVersion = Number(shortcuts.attrs.Version ?? '6');
  const found: ImportedShortcut[] = [];
  const named = new Set<string>();
  const unread: string[] = [];
  const unreadable = new Set<string>();
  for (const context of editContexts(shortcuts))
    for (const item of context.children) {
      const command = textOf(item, 'commandname') ?? '';
      const actionId = PREMIERE_COMMANDS[command];
      if (!actionId) continue;
      named.add(actionId);
      if (textOf(item, 'virtualkey') === undefined) continue;
      const combo = comboOf(item, layoutVersion);
      if (combo === null) {
        unread.push(`${command}: key code ${textOf(item, 'virtualkey')}`);
        unreadable.add(actionId);
      } else if (!found.some((each) => each.actionId === actionId && each.combo === combo)) found.push({ actionId, combo });
    }
  const bound = new Set(found.map((each) => each.actionId));
  return {
    app: 'Adobe Premiere Pro',
    what: 'keyboard shortcuts',
    shortcuts: found,
    // A key that could not be read leaves its command as it was, rather than empty.
    unboundActions: [...named].filter((id) => !bound.has(id) && !unreadable.has(id)),
    effects: [],
    notes: unread.map((line) => `Key not recognised, left out: ${line}`),
  };
}

export const PREMIERE_KEYS_READER: PresetReader = {
  id: 'premiere-kys',
  app: 'Adobe Premiere Pro',
  what: 'keyboard shortcuts (.kys)',
  endings: ['.kys'],
  recognises: (text) => text.includes('<PremiereData') && text.includes('<shortcuts'),
  read: readKys,
};

export const premiereKeysForTest = { readKys };
