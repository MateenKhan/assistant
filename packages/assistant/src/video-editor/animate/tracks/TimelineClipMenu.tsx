import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { clipDragHeld, rowDragHeld, timelineSecondsAt } from '../../packages/timeline';
import { playSeconds } from '../animate-store';
import {
  copySelectedClip,
  cutSelectedClip,
  deleteSelectedClip,
  hasCopiedClip,
  hasSelectedClip,
  isCopiedLabel,
  pasteCopiedClip,
} from './clip-clipboard';
import { EVERY_PASTE_FAMILY, namedFile, type PasteFamily, pastableFiles, pastableWords, pasteFiles, pasteWords } from './paste-files';
import { type MenuPoint, TrackMenu, type TrackMenuItem } from './TrackMenu';
import styles from './tracks.module.css';

const LONG_PRESS_MS = 500;
const LONG_PRESS_SLOP_PX = 8;
const NOTICE_MS = 4000;
const NO_FILE = 'The browser gave no file or text to paste. Copy a video, picture, sound or words first, or press Ctrl+V.';
const FAMILY_WORDS: Readonly<Record<PasteFamily, string>> = { picture: 'a video or picture', sound: 'a sound', words: 'words' };
const NO_ACCESS = 'The browser did not allow reading the clipboard. Press Ctrl+V (Cmd+V on a Mac) instead.';

type Open = { readonly point: MenuPoint; readonly atS: number };

function editingField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

function rememberCopy(label: string | null): void {
  if (label !== null) void navigator.clipboard?.writeText(label).catch(() => undefined);
}

function nothingToPaste(takes: readonly PasteFamily[]): string {
  if (takes === EVERY_PASTE_FAMILY) return NO_FILE;
  const wanted = takes.map((family) => FAMILY_WORDS[family]).join(' or ');
  return `The browser gave nothing this timeline takes. Copy ${wanted} first, or press Ctrl+V.`;
}

async function readClipboard(atS: number, takes: readonly PasteFamily[]): Promise<string | null> {
  let items: ClipboardItems;
  try {
    items = await navigator.clipboard.read();
  } catch {
    return NO_ACCESS;
  }
  const blobs: Blob[] = [];
  let words = '';
  for (const item of items)
    for (const type of item.types) {
      if (type === 'text/plain') words = await (await item.getType(type)).text();
      else if (/^(image|video|audio)\//.test(type)) blobs.push(await item.getType(type));
    }
  const files = pastableFiles(blobs.map(namedFile), takes);
  if (files.length > 0) {
    await pasteFiles(files, atS);
    return null;
  }
  if (isCopiedLabel(words) || (words === '' && hasCopiedClip())) return pasteCopiedClip(atS) ? null : nothingToPaste(takes);
  if (pastableWords(words, takes)) {
    pasteWords(words, atS);
    return null;
  }
  return nothingToPaste(takes);
}

type ClipMenuProps = Readonly<{ rootRef: RefObject<HTMLElement>; takes?: readonly PasteFamily[] }>;

export function TimelineClipMenu({ rootRef, takes = EVERY_PASTE_FAMILY }: ClipMenuProps): JSX.Element | null {
  const [open, setOpen] = useState<Open | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const press = useRef<{ x: number; y: number; timer: number } | null>(null);

  useEffect(() => {
    if (notice === null) return undefined;
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const openAt = (x: number, y: number): void => setOpen({ point: { x, y }, atS: Math.max(0, timelineSecondsAt(x) ?? playSeconds()) });
    const context = (event: MouseEvent): void => {
      event.preventDefault();
      if (clipDragHeld() || rowDragHeld()) return;
      openAt(event.clientX, event.clientY);
    };
    const down = (event: PointerEvent): void => {
      if (event.pointerType !== 'touch' || clipDragHeld() || rowDragHeld()) return;
      const { clientX: x, clientY: y } = event;
      press.current = { x, y, timer: window.setTimeout(() => openAt(x, y), LONG_PRESS_MS) };
    };
    const move = (event: PointerEvent): void => {
      const now = press.current;
      if (now && Math.hypot(event.clientX - now.x, event.clientY - now.y) > LONG_PRESS_SLOP_PX) {
        window.clearTimeout(now.timer);
        press.current = null;
      }
    };
    const up = (): void => {
      if (press.current) window.clearTimeout(press.current.timer);
      press.current = null;
    };
    const keys = (event: KeyboardEvent): void => {
      if (!(event.ctrlKey || event.metaKey) || editingField(event.target)) return;
      if (window.getSelection()?.toString()) return;
      const key = event.key.toLowerCase();
      if (key === 'c') rememberCopy(copySelectedClip());
      if (key === 'x') rememberCopy(cutSelectedClip());
    };
    const paste = (event: ClipboardEvent): void => {
      if (editingField(event.target)) return;
      const data = event.clipboardData;
      const files = pastableFiles([...(data?.files ?? [])], takes);
      const words = data?.getData('text/plain') ?? '';
      const atS = playSeconds();
      if (files.length > 0) void pasteFiles(files, atS);
      else if (isCopiedLabel(words) || (words === '' && hasCopiedClip())) pasteCopiedClip(atS);
      else if (pastableWords(words, takes)) pasteWords(words, atS);
      else {
        setNotice(nothingToPaste(takes));
        return;
      }
      event.preventDefault();
    };
    root.addEventListener('contextmenu', context);
    root.addEventListener('pointerdown', down);
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    document.addEventListener('keydown', keys);
    document.addEventListener('paste', paste);
    return () => {
      root.removeEventListener('contextmenu', context);
      root.removeEventListener('pointerdown', down);
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerup', up);
      root.removeEventListener('pointercancel', up);
      document.removeEventListener('keydown', keys);
      document.removeEventListener('paste', paste);
    };
  }, [rootRef, takes]);

  const items = (atS: number): readonly TrackMenuItem[] => [
    { id: 'paste', label: 'Paste', run: () => void readClipboard(atS, takes).then(setNotice) },
    ...(hasSelectedClip()
      ? [
          { id: 'copy', label: 'Copy', run: () => rememberCopy(copySelectedClip()) },
          { id: 'cut', label: 'Cut', run: () => rememberCopy(cutSelectedClip()) },
          { id: 'delete', label: 'Delete', run: () => void deleteSelectedClip() },
        ]
      : []),
  ];

  return (
    <>
      {open && <TrackMenu anchor={open.point} items={items(open.atS)} testId="animate-timeline-menu" onClose={close} />}
      {notice && (
        <div className={styles.notice} role="status" data-testid="animate-paste-notice">
          {notice}
        </div>
      )}
    </>
  );
}
