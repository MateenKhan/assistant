import { create } from 'zustand';
import { keyOf } from '../../cutting-room/storage/storage-keys';

/** Keyboard shortcuts of the timeline editor: Adobe Premiere Pro's defaults, changeable in the Keyboard shortcuts box. */

export type ShortcutGroup = 'Playback' | 'Editing' | 'Timeline view' | 'Film';

export type ShortcutAction = {
  readonly id: string;
  readonly label: string;
  readonly group: ShortcutGroup;
  /** Premiere Pro's default keys, then this editor's own extras. Empty: no key until you set one. */
  readonly defaults: readonly string[];
  /** Set by the browser (copy, cut, paste): shown, not changeable. */
  readonly fixed?: boolean;
};

export const SHORTCUT_ACTIONS: readonly ShortcutAction[] = [
  { id: 'play', label: 'Play / stop', group: 'Playback', defaults: ['Space'] },
  { id: 'shuttle-left', label: 'Shuttle left (play backwards; again: faster)', group: 'Playback', defaults: ['J'] },
  { id: 'shuttle-stop', label: 'Shuttle stop', group: 'Playback', defaults: ['K'] },
  { id: 'shuttle-right', label: 'Shuttle right (play; again: faster)', group: 'Playback', defaults: ['L'] },
  { id: 'frame-back', label: 'Step back one frame', group: 'Playback', defaults: ['Left'] },
  { id: 'frame-forward', label: 'Step forward one frame', group: 'Playback', defaults: ['Right'] },
  { id: 'five-back', label: 'Step back five frames', group: 'Playback', defaults: ['Shift+Left'] },
  { id: 'five-forward', label: 'Step forward five frames', group: 'Playback', defaults: ['Shift+Right'] },
  { id: 'prev-edit', label: 'Go to previous edit point', group: 'Playback', defaults: ['Up'] },
  { id: 'next-edit', label: 'Go to next edit point', group: 'Playback', defaults: ['Down'] },
  { id: 'go-start', label: 'Go to start of the film', group: 'Playback', defaults: ['Home'] },
  { id: 'go-end', label: 'Go to end of the film', group: 'Playback', defaults: ['End'] },
  { id: 'loop', label: 'Loop on / off', group: 'Playback', defaults: [] },
  { id: 'watch-slower', label: 'Watch slower', group: 'Playback', defaults: [] },
  { id: 'watch-faster', label: 'Watch faster', group: 'Playback', defaults: [] },
  { id: 'select-tool', label: 'Selection tool', group: 'Editing', defaults: ['V'] },
  { id: 'razor-tool', label: 'Razor tool', group: 'Editing', defaults: ['C'] },
  { id: 'add-edit', label: 'Add edit (split at the play line)', group: 'Editing', defaults: ['Ctrl+K', 'Ctrl+B'] },
  { id: 'delete', label: 'Clear / ripple delete the selection', group: 'Editing', defaults: ['Delete', 'Backspace', 'Shift+Delete'] },
  { id: 'duplicate', label: 'Duplicate the shot', group: 'Editing', defaults: ['Ctrl+D'] },
  { id: 'undo', label: 'Undo', group: 'Editing', defaults: ['Ctrl+Z'] },
  { id: 'redo', label: 'Redo', group: 'Editing', defaults: ['Ctrl+Shift+Z', 'Ctrl+Y'] },
  { id: 'copy', label: 'Copy', group: 'Editing', defaults: ['Ctrl+C'], fixed: true },
  { id: 'cut', label: 'Cut', group: 'Editing', defaults: ['Ctrl+X'], fixed: true },
  { id: 'paste', label: 'Paste', group: 'Editing', defaults: ['Ctrl+V'], fixed: true },
  { id: 'deselect', label: 'Deselect all', group: 'Editing', defaults: ['Ctrl+Shift+A'] },
  { id: 'snap', label: 'Snap in timeline on / off', group: 'Editing', defaults: ['S'] },
  { id: 'escape', label: 'Cancel / back', group: 'Editing', defaults: ['Escape'] },
  { id: 'zoom-in', label: 'Zoom in', group: 'Timeline view', defaults: ['=', 'Shift+=', 'Num+'] },
  { id: 'zoom-out', label: 'Zoom out', group: 'Timeline view', defaults: ['-', 'Num-'] },
  { id: 'zoom-fit', label: 'Zoom to the whole film', group: 'Timeline view', defaults: ['\\'] },
  { id: 'save-film', label: 'Save film', group: 'Film', defaults: ['Ctrl+S'] },
  { id: 'open-film', label: 'Open film', group: 'Film', defaults: ['Ctrl+O'] },
  { id: 'export', label: 'Export media', group: 'Film', defaults: ['Ctrl+M'] },
  { id: 'shortcuts', label: 'Keyboard shortcuts', group: 'Film', defaults: ['Ctrl+Alt+K'] },
];

export const SHORTCUT_GROUPS: readonly ShortcutGroup[] = ['Playback', 'Editing', 'Timeline view', 'Film'];

const SAVE_KEY = 'timeline-shortcuts';
const MODIFIER_KEYS: ReadonlySet<string> = new Set(['Control', 'Shift', 'Alt', 'Meta', 'AltGraph', 'CapsLock', 'OS']);

const CODE_NAMES: Readonly<Record<string, string>> = {
  Space: 'Space',
  Equal: '=',
  Minus: '-',
  Backslash: '\\',
  Backquote: '`',
  BracketLeft: '[',
  BracketRight: ']',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  NumpadAdd: 'Num+',
  NumpadSubtract: 'Num-',
  NumpadMultiply: 'Num*',
  NumpadDivide: 'Num/',
  NumpadEnter: 'Enter',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
};

type KeyLike = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>;

function keyName(event: KeyLike): string | null {
  if (MODIFIER_KEYS.has(event.key)) return null;
  const { code } = event;
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad\d$/.test(code)) return `Num${code.slice(6)}`;
  if (CODE_NAMES[code]) return CODE_NAMES[code];
  if (event.key === ' ') return 'Space';
  if (event.key.length === 1) return event.key.toUpperCase();
  return event.key.startsWith('Arrow') ? event.key.slice(5) : event.key;
}

/** The pressed keys as one name, e.g. "Ctrl+Shift+Z". Command on a Mac counts as Ctrl. Null for a modifier on its own. */
export function comboOf(event: KeyLike): string | null {
  const key = keyName(event);
  if (key === null) return null;
  const parts: string[] = [];
  if (event.ctrlKey || event.metaKey) parts.push('Ctrl');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');
  parts.push(key);
  return parts.join('+');
}

export type ShortcutKeys = Readonly<Record<string, readonly string[]>>;

function defaultKeys(): ShortcutKeys {
  return Object.fromEntries(SHORTCUT_ACTIONS.map((action) => [action.id, action.defaults]));
}

function savedKeys(): ShortcutKeys {
  const keys: Record<string, readonly string[]> = { ...defaultKeys() };
  try {
    const raw = window.localStorage.getItem(keyOf(SAVE_KEY));
    const saved: unknown = raw ? JSON.parse(raw) : null;
    if (saved && typeof saved === 'object')
      for (const action of SHORTCUT_ACTIONS) {
        const value = (saved as Record<string, unknown>)[action.id];
        if (!action.fixed && Array.isArray(value) && value.every((item) => typeof item === 'string')) keys[action.id] = value;
      }
  } catch {
    // Storage blocked or damaged: Premiere's defaults stand.
  }
  return keys;
}

function changedOnly(keys: ShortcutKeys): Record<string, readonly string[]> {
  const out: Record<string, readonly string[]> = {};
  for (const action of SHORTCUT_ACTIONS) {
    const mine = keys[action.id] ?? [];
    if (mine.join('|') !== action.defaults.join('|')) out[action.id] = mine;
  }
  return out;
}

function store(keys: ShortcutKeys): void {
  try {
    const changed = changedOnly(keys);
    if (Object.keys(changed).length === 0) window.localStorage.removeItem(keyOf(SAVE_KEY));
    else window.localStorage.setItem(keyOf(SAVE_KEY), JSON.stringify(changed));
  } catch {
    // Not saved this time; the keys still work until the page reloads.
  }
}

type ShortcutState = {
  readonly keys: ShortcutKeys;
  readonly open: boolean;
  readonly listening: string | null;
};

export const useShortcuts = create<ShortcutState>(() => ({ keys: savedKeys(), open: false, listening: null }));

function setKeys(keys: ShortcutKeys): void {
  useShortcuts.setState({ keys });
  store(keys);
}

export function actionOf(id: string): ShortcutAction | undefined {
  return SHORTCUT_ACTIONS.find((action) => action.id === id);
}

/** The action a combo runs, or null. */
export function actionFor(combo: string): string | null {
  const { keys } = useShortcuts.getState();
  for (const action of SHORTCUT_ACTIONS) if ((keys[action.id] ?? []).includes(combo)) return action.id;
  return null;
}

export function boundTo(event: KeyLike, id: string): boolean {
  const combo = comboOf(event);
  return combo !== null && (useShortcuts.getState().keys[id] ?? []).includes(combo);
}

/** Puts a combo on an action. Returns the label of the action it was taken from, if any. */
export function assignKey(id: string, combo: string): string | null {
  const { keys } = useShortcuts.getState();
  let takenFrom: string | null = null;
  const next: Record<string, readonly string[]> = {};
  for (const action of SHORTCUT_ACTIONS) {
    const mine = keys[action.id] ?? [];
    if (action.id !== id && !action.fixed && mine.includes(combo)) {
      takenFrom = action.label;
      next[action.id] = mine.filter((item) => item !== combo);
    } else next[action.id] = mine;
  }
  if (!next[id].includes(combo)) next[id] = [...next[id], combo];
  setKeys(next);
  return takenFrom;
}

export function fixedOwner(combo: string): string | null {
  return SHORTCUT_ACTIONS.find((action) => action.fixed && action.defaults.includes(combo))?.label ?? null;
}

export function removeKey(id: string, combo: string): void {
  const { keys } = useShortcuts.getState();
  setKeys({ ...keys, [id]: (keys[id] ?? []).filter((item) => item !== combo) });
}

export function resetAction(id: string): void {
  const action = actionOf(id);
  if (!action) return;
  const combos = action.defaults;
  const { keys } = useShortcuts.getState();
  const next: Record<string, readonly string[]> = {};
  for (const other of SHORTCUT_ACTIONS)
    next[other.id] = other.id === id ? combos : (keys[other.id] ?? []).filter((item) => !combos.includes(item));
  setKeys(next);
}

/**
 * Takes keys from another app's layout. Each action the layout names gets exactly its keys (none if it has none there);
 * actions it does not name keep theirs, minus any key the layout now uses. Returns how many actions changed.
 */
export function takeLayout(
  shortcuts: readonly { readonly actionId: string; readonly combo: string }[],
  unbound: readonly string[],
): number {
  const { keys } = useShortcuts.getState();
  const incoming = new Map<string, string[]>();
  for (const id of unbound) if (actionOf(id) && !actionOf(id)?.fixed) incoming.set(id, []);
  for (const { actionId, combo } of shortcuts) {
    const action = actionOf(actionId);
    if (!action || action.fixed || fixedOwner(combo)) continue;
    const list = incoming.get(actionId) ?? [];
    if (!list.includes(combo)) list.push(combo);
    incoming.set(actionId, list);
  }
  const taken = new Set([...incoming.values()].flat());
  const next: Record<string, readonly string[]> = {};
  for (const action of SHORTCUT_ACTIONS) {
    const mine = keys[action.id] ?? [];
    next[action.id] = incoming.get(action.id) ?? (action.fixed ? mine : mine.filter((combo) => !taken.has(combo)));
  }
  setKeys(next);
  return incoming.size;
}

export function resetAllShortcuts(): void {
  setKeys(defaultKeys());
}

export function openShortcuts(open: boolean): void {
  useShortcuts.setState({ open, listening: null });
}

export function listenFor(id: string | null): void {
  useShortcuts.setState({ listening: id });
}

/** How a combo reads on this computer: Cmd instead of Ctrl on a Mac. */
export function shownCombo(combo: string): string {
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
  return mac ? combo.replace(/^Ctrl\+/, 'Cmd+') : combo;
}
