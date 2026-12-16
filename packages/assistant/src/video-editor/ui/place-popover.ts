export const POP_GUTTER = 16;
export const POP_EDGE = 8;
export const POP_GAP = 4;
export const POP_HEIGHT_SHARE = 0.6;
export const COMPACT_POP_HEIGHT_SHARE = 0.4;
export const SHEET_BELOW_WIDTH = 480;
export const POP_MIN_ROOM = 160;
export const SHEET_EDGE = 8;
export const SHEET_MAX_WIDTH = 640;
export const SHEET_MIN_HEIGHT_SHARE = 0.6;
export const SHEET_BELOW_VIEWPORT = 768;

export type Frame = { left: number; top: number; width: number; height: number };

function visibleFrame(): Frame {
  const vv = window.visualViewport;
  if (vv) return { left: vv.offsetLeft, top: vv.offsetTop, width: vv.width, height: vv.height };
  const doc = document.documentElement;
  return { left: 0, top: 0, width: doc.clientWidth, height: window.innerHeight };
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), Math.max(low, high));
}

export function placePopover(anchor: DOMRect, pop: HTMLElement, list: HTMLElement, compact = false): void {
  const frame = visibleFrame();
  const maxWidth = Math.max(0, frame.width - 2 * POP_GUTTER);
  const sheet = !compact && maxWidth < SHEET_BELOW_WIDTH;
  pop.dataset.sheet = sheet ? 'true' : 'false';
  pop.style.setProperty('--sp-anchor-w', `${Math.min(anchor.width, maxWidth)}px`);
  pop.style.maxWidth = `${maxWidth}px`;
  pop.style.width = sheet ? `${maxWidth}px` : '';
  pop.style.right = 'auto';
  pop.style.bottom = 'auto';

  const natural = pop.offsetHeight - list.clientHeight + list.scrollHeight;
  const cap = Math.floor(frame.height * (compact ? COMPACT_POP_HEIGHT_SHARE : POP_HEIGHT_SHARE));
  const frameBottom = frame.top + frame.height;
  const below = frameBottom - POP_EDGE - anchor.bottom - POP_GAP;
  const above = anchor.top - POP_GAP - frame.top - POP_EDGE;
  const side = natural <= below || below >= above ? 'below' : 'above';
  const room = side === 'below' ? below : above;
  const cramped = Math.min(cap, room) < Math.min(cap, natural, POP_MIN_ROOM);
  const maxHeight = cramped ? Math.min(cap, frame.height - 2 * POP_EDGE) : Math.min(cap, room);
  pop.style.maxHeight = `${Math.max(0, Math.floor(maxHeight))}px`;

  const height = pop.offsetHeight;
  const width = pop.offsetWidth;
  let top = side === 'below' ? anchor.bottom + POP_GAP : anchor.top - POP_GAP - height;
  if (cramped) top = clamp(anchor.bottom + POP_GAP, frame.top + POP_EDGE, frameBottom - POP_EDGE - height);
  const frameRight = frame.left + frame.width;
  let left = anchor.left;
  if (left + width > frameRight - POP_GUTTER) left = anchor.right - width;
  left = clamp(left, frame.left + POP_GUTTER, frameRight - POP_GUTTER - width);
  pop.dataset.side = cramped ? 'over' : side;
  pop.style.left = `${Math.round(left)}px`;
  pop.style.top = `${Math.round(top)}px`;
}

export function showOnTopLayer(pop: HTMLElement): void {
  if (typeof pop.showPopover !== 'function') return;
  if (!pop.hasAttribute('popover')) pop.setAttribute('popover', 'manual');
  if (pop.matches(':popover-open')) return;
  try {
    pop.showPopover();
  } catch {
    return;
  }
}

export function wantsSheet(coarse: boolean): boolean {
  return coarse && visibleFrame().width < SHEET_BELOW_VIEWPORT;
}

const BAR_BLOCK_SELECTOR = '[data-testid="chrome-top"]';
const BAR_AT_BOTTOM_SELECTOR = '[data-menus-above="true"]';

function frameAboveTheBottomBar(): Frame {
  const frame = visibleFrame();
  const bar = document.querySelector<HTMLElement>(BAR_AT_BOTTOM_SELECTOR);
  if (!bar) return frame;
  const block = bar.closest<HTMLElement>(BAR_BLOCK_SELECTOR) ?? bar;
  const box = block.getBoundingClientRect();
  if (box.height === 0) return frame;
  const barTop = box.top;
  const height = Math.min(frame.height, Math.max(0, barTop - frame.top));
  return { ...frame, height };
}

export function placeSheet(sheet: HTMLElement): void {
  const frame = frameAboveTheBottomBar();
  const width = Math.max(0, Math.min(frame.width - 2 * SHEET_EDGE, SHEET_MAX_WIDTH));
  const room = Math.max(0, frame.height - 2 * SHEET_EDGE);
  sheet.style.width = `${width}px`;
  sheet.style.maxHeight = `${room}px`;
  sheet.style.minHeight = `${Math.min(room, Math.round(frame.height * SHEET_MIN_HEIGHT_SHARE))}px`;
  sheet.style.left = `${Math.round(frame.left + (frame.width - width) / 2)}px`;
  sheet.style.right = 'auto';
  sheet.style.bottom = 'auto';
  const height = sheet.offsetHeight;
  sheet.style.top = `${Math.round(frame.top + Math.max(SHEET_EDGE, (frame.height - height) / 2))}px`;
}
