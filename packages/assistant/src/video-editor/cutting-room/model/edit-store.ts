import { create } from 'zustand';
import { commit, redo, startHistory, undo, type History } from './history';
import { withAwaited } from './awaited-takes';
import { reconcile, type TakeFact } from './reconcile';
import { cameraClip, EMPTY_EDIT, hasTake, type Edit } from './timeline';

export type Tool = 'clip' | 'logo' | 'export' | 'speed' | 'delete' | 'text' | 'music';

export type PickKind = 'media' | 'audio';

export type FilmPick = { readonly files: readonly File[]; readonly at: number };

type EditState = {
  open: boolean;
  pick: FilmPick | null;
  history: History<Edit>;
  selected: string | null;
  tool: Tool;
};

export const useCutting = create<EditState>(() => ({ open: false, pick: null, history: startHistory(EMPTY_EDIT), selected: null, tool: 'clip' }));

export function setCuttingOpen(open: boolean): void {
  useCutting.setState({ open });
}

export function openFilmWith(files: readonly File[]): void {
  useCutting.setState({ open: true, pick: { files, at: Date.now() } });
}

export function pickHandled(): void {
  useCutting.setState({ pick: null });
}

export function currentEdit(takes: readonly TakeFact[]): Edit {
  return reconcile(useCutting.getState().history.present, withAwaited(takes));
}

export function applyEdit(takes: readonly TakeFact[], change: (edit: Edit) => Edit): void {
  useCutting.setState((state) => {
    const base = reconcile(state.history.present, withAwaited(takes));
    return { history: commit(state.history, change(base)) };
  });
}

export function undoEdit(): void {
  useCutting.setState((state) => ({ history: undo(state.history) }));
}

export function redoEdit(): void {
  useCutting.setState((state) => ({ history: redo(state.history) }));
}

export function restoreEdit(edit: Edit): void {
  useCutting.setState({ history: startHistory(edit) });
}

export function openCuttingAt(takeId: string): void {
  useCutting.setState((state) => {
    const clip = state.history.present.clips.find((each) => hasTake(each) && each.takeId === takeId);
    return { open: true, selected: clip?.id ?? takeId, tool: 'clip' };
  });
}

export function selectClip(id: string | null): void {
  useCutting.setState({ selected: id, tool: 'clip' });
}

export function chooseTool(tool: Tool): void {
  useCutting.setState((state) => ({ tool: state.tool === tool ? 'clip' : tool }));
}

export function openFilmWithCamera(newId: string, lengthMs: number): void {
  useCutting.setState((state) => {
    const present = state.history.present;
    const existing = present.clips.find((clip) => clip.kind === 'camera');
    if (existing) return { open: true, selected: existing.id, tool: 'clip' };
    const added: Edit = { ...present, clips: [cameraClip(newId, lengthMs), ...present.clips] };
    return { open: true, selected: newId, tool: 'clip', history: commit(state.history, added) };
  });
}
