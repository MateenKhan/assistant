import { create } from 'zustand';
import { restoredTemplates, withoutTemplate, withTemplate, type EventTemplate } from './event-templates';

const STORAGE_PREFIX = 'event-list.templates.';

type TemplatesState = { readonly bySpace: Readonly<Record<string, readonly EventTemplate[]>> };

export const useEventTemplates = create<TemplatesState>(() => ({ bySpace: {} }));

function keyOf(space: string): string {
  return `${STORAGE_PREFIX}${space}`;
}

function readKept(space: string): EventTemplate[] {
  try {
    const raw = globalThis.localStorage?.getItem(keyOf(space));
    return raw ? restoredTemplates(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

function keep(space: string, templates: readonly EventTemplate[]): void {
  useEventTemplates.setState((state) => ({ bySpace: { ...state.bySpace, [space]: templates } }));
  try {
    globalThis.localStorage?.setItem(keyOf(space), JSON.stringify(templates));
  } catch {
    return;
  }
}

export function templatesIn(space: string): readonly EventTemplate[] {
  const held = useEventTemplates.getState().bySpace[space];
  if (held) return held;
  const kept = readKept(space);
  useEventTemplates.setState((state) => ({ bySpace: { ...state.bySpace, [space]: kept } }));
  return kept;
}

export function saveTemplate(space: string, template: EventTemplate): void {
  keep(space, withTemplate(templatesIn(space), template));
}

export function forgetTemplate(space: string, name: string): void {
  keep(space, withoutTemplate(templatesIn(space), name));
}
