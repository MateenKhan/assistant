import { act, lazy } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnimateToolGrid } from '../animate/desktop/AnimateToolGrid';
import { PhoneToolBar } from '../animate/phone/PhoneToolBar';
import type { AnimateToolRow } from '../animate/tools/animate-tool-row';
import type { VideoEditorHost } from '../cutting-room/host/contract';
import { installEditorHost } from '../cutting-room/host/current';
import { OPEN_PLAN } from '../cutting-room/host/plan';
import { IconClose } from './EditorIcons';
import { lockCardPlace } from './PaidBadge';

const PAID_GATES = ['film-hfr-export', 'film-event-list', 'film-music-maker'] as const;
const ZELVA_LINK = 'https://zelva.jugaaadi.com/app/video-editor/project?from=assistant-library';
const NO_OPTIONS = lazy(async () => ({ default: () => null }));

function rowOf(id: string, gate?: string): AnimateToolRow {
  return { id, icon: IconClose, tone: 'edit', caption: id, label: `Tool ${id}`, options: NO_OPTIONS, gate };
}

const ROWS: readonly AnimateToolRow[] = [rowOf('plain'), ...PAID_GATES.map((gate) => rowOf(gate, gate))];

let host: HTMLDivElement;
let root: Root;

const find = (id: string): HTMLElement | null => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

function must(id: string): HTMLElement {
  const element = find(id);
  if (!element) throw new Error(`No element with data-testid "${id}"`);
  return element;
}

function show(element: JSX.Element): void {
  act(() => root.render(element));
}

function press(element: HTMLElement): void {
  act(() => element.click());
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

function install(overrides: Partial<VideoEditorHost> = {}): void {
  installEditorHost({ name: 'test', ...overrides });
}

describe('paid features on a desktop', () => {
  it('shows the three paid tools locked with the plan tooltip and opens the link on press', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    install();
    const select = vi.fn();
    show(<AnimateToolGrid rows={ROWS} selectedId="" onSelect={select} />);
    for (const gate of PAID_GATES) {
      const button = must(`animate-tool-${gate}`);
      expect(button.getAttribute('aria-disabled')).toBe('true');
      expect(button.getAttribute('aria-label')).toContain("Zelva's online editor");
      expect(must(`animate-tool-${gate}-paid`).dataset.mark).toBe('lock');
      press(button);
    }
    expect(select).not.toHaveBeenCalled();
    expect(open).toHaveBeenCalledTimes(PAID_GATES.length);
    expect(open).toHaveBeenCalledWith(ZELVA_LINK, '_blank', 'noopener,noreferrer');
    expect(find('animate-tool-plain-paid')).toBeNull();
  });

  it('shows no lock and runs every tool with the open plan', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    install({ plan: OPEN_PLAN });
    const select = vi.fn();
    show(<AnimateToolGrid rows={ROWS} selectedId="" onSelect={select} />);
    for (const gate of PAID_GATES) {
      const button = must(`animate-tool-${gate}`);
      expect(button.getAttribute('aria-disabled')).not.toBe('true');
      expect(find(`animate-tool-${gate}-paid`)).toBeNull();
      press(button);
    }
    expect(select).toHaveBeenCalledTimes(PAID_GATES.length);
    expect(open).not.toHaveBeenCalled();
    expect(document.querySelectorAll('[data-mark="lock"]')).toHaveLength(0);
  });
});

describe('paid features on a phone', () => {
  it('opens a card with the text and the link instead of navigating', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    install();
    const toggle = vi.fn();
    show(<PhoneToolBar rows={ROWS} openId={null} label="Tools" onToggle={toggle} />);
    press(must('animate-phone-tool-film-music-maker'));
    expect(open).not.toHaveBeenCalled();
    expect(toggle).not.toHaveBeenCalled();
    const card = must('animate-phone-tool-film-music-maker-card');
    expect(card.textContent).toContain("Zelva's online editor");
    const link = must('animate-phone-tool-film-music-maker-card-link') as HTMLAnchorElement;
    expect(link.href).toBe(ZELVA_LINK);
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
    press(must('animate-phone-tool-film-music-maker-card-close'));
    expect(find('animate-phone-tool-film-music-maker-card')).toBeNull();
  });

  it('shows the text only when the link is hidden', () => {
    install({ lockedLink: { show: false } });
    show(<PhoneToolBar rows={ROWS} openId={null} label="Tools" onToggle={vi.fn()} />);
    press(must('animate-phone-tool-film-event-list'));
    const card = must('animate-phone-tool-film-event-list-card');
    expect(card.textContent).toContain('open-source');
    expect(card.textContent).not.toContain('Zelva');
    expect(card.querySelector('a')).toBeNull();
  });

  it('runs paid tools with the open plan and opens no card', () => {
    install({ plan: OPEN_PLAN });
    const toggle = vi.fn();
    show(<PhoneToolBar rows={ROWS} openId={null} label="Tools" onToggle={toggle} />);
    press(must('animate-phone-tool-film-hfr-export'));
    expect(toggle).toHaveBeenCalledTimes(1);
    expect(find('animate-phone-tool-film-hfr-export-card')).toBeNull();
    expect(document.querySelectorAll('[data-mark="lock"]')).toHaveLength(0);
  });

  it('places the card clear of the press', () => {
    expect(lockCardPlace(700, 760, 800)).toEqual({ bottom: 108 });
    expect(lockCardPlace(20, 80, 800)).toEqual({ top: 88 });
  });
});
