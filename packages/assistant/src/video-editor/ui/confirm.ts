/* No window.confirm anywhere in the app — his ruling. A leaf module on purpose: zustand and nothing else, because SceneTree and SharePanel reach it and a store that reaches back closes an import cycle. */

import { create } from 'zustand';

export type ConfirmRequest = {
  title: string;
  lines?: readonly string[];
  detail?: readonly string[];
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'normal';
};

type Pending = ConfirmRequest & {
  id: number;
  resolve: (accepted: boolean) => void;
};

type ConfirmStore = {
  pending: Pending | null;
  hosts: number;
  ask: (request: ConfirmRequest) => Promise<boolean>;
  settle: (id: number, accepted: boolean) => void;
  registerHost: () => () => void;
};

let nextId = 1;

export const useConfirmStore = create<ConfirmStore>((set, get) => ({
  pending: null,
  hosts: 0,

  ask: (request) =>
    new Promise<boolean>((resolve) => {
      const previous = get().pending;
      /* A second question while one is open answers the first with NO: nobody agreed to it, and a hanging promise would hold a destructive action for ever. */
      if (previous) previous.resolve(false);
      set({ pending: { ...request, id: nextId++, resolve } });
    }),

  settle: (id, accepted) => {
    const pending = get().pending;
    if (pending?.id !== id) return;
    set({ pending: null });
    pending.resolve(accepted);
  },

  registerHost: () => {
    set((state) => ({ hosts: state.hosts + 1 }));
    return () => set((state) => ({ hosts: state.hosts - 1 }));
  },
}));

export async function askConfirm(request: ConfirmRequest): Promise<boolean> {
  const store = useConfirmStore.getState();
  if (store.hosts === 0) {
    console.error(
      '[confirm] No <ConfirmHost /> is mounted, so this question cannot be shown. ' +
        'Answering "no" rather than hanging. Mount it once at the app root.',
      request.title,
    );
    return false;
  }
  return store.ask(request);
}
