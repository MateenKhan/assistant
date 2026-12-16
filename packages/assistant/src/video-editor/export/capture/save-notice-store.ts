import { create } from 'zustand';

export type PendingSave = { readonly blob: Blob; readonly name: string };

type SaveNoticeState = {
  hosts: number;
  pending: PendingSave | null;
  fellBack: boolean;
  mountHost: () => () => void;
  offer: (save: PendingSave) => void;
  clear: () => void;
  markFellBack: () => void;
};

export const useSaveNotice = create<SaveNoticeState>((set, get) => ({
  hosts: 0,
  pending: null,
  fellBack: false,
  mountHost: () => {
    set({ hosts: get().hosts + 1 });
    return () => set({ hosts: get().hosts - 1, pending: get().hosts <= 1 ? null : get().pending });
  },
  offer: (save) => set({ pending: save, fellBack: false }),
  clear: () => set({ pending: null, fellBack: false }),
  markFellBack: () => set({ pending: null, fellBack: true }),
}));

export function hasNoticeHost(): boolean {
  return useSaveNotice.getState().hosts > 0;
}
