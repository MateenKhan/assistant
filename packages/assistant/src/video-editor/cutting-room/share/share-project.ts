import { create } from 'zustand';
import { useCloud } from '../cloud/cloud-state';
import { cloudDocIdOf, syncProjects } from '../cloud/project-sync';
import { useGateStore, useSessionStore, VIDEO_FEATURE } from '../host/account';
import { showProjects } from '../projects/use-projects';
import { SERVER_UNREACHABLE } from '../storage/own-server';

export type SharedProject = { readonly id: string; readonly title: string };

type SharingState = { readonly sharing: SharedProject | null; readonly busy: boolean };

export const useProjectSharing = create<SharingState>(() => ({ sharing: null, busy: false }));

export const SHARE_EMPTY_WORDS = 'Add something to the project first; an empty project cannot be shared.';

export type ShareFlow = (localId: string, name: string) => Promise<void>;

let shareFlow: ShareFlow | null = null;

export function setShareFlow(next: ShareFlow | null): void {
  shareFlow = next;
}

const SETTLED_MODES = new Set(['signed-out', 'device', 'online']);

function prompt(kind: 'sign-in' | 'upgrade'): void {
  useGateStore.getState().show({ kind, feature: VIDEO_FEATURE });
}

export async function shareProject(localId: string, name: string): Promise<void> {
  if (shareFlow) return shareFlow(localId, name);
  if (useSessionStore.getState().state === 'signed-out') return prompt('sign-in');
  if (!SETTLED_MODES.has(useCloud.getState().mode)) await syncProjects();
  const { mode } = useCloud.getState();
  if (mode === 'signed-out') return prompt('sign-in');
  if (mode === 'device') return prompt('upgrade');
  if (mode !== 'online') {
    useCloud.setState({ notice: SERVER_UNREACHABLE });
    return;
  }
  useProjectSharing.setState({ busy: true });
  const docId = await cloudDocIdOf(localId).catch(() => null);
  useProjectSharing.setState({ busy: false });
  if (docId) {
    useProjectSharing.setState({ sharing: { id: docId, title: name } });
    return;
  }
  if (useCloud.getState().quota) showProjects(true);
  else useCloud.setState({ notice: SHARE_EMPTY_WORDS });
}

export function stopSharing(): void {
  useProjectSharing.setState({ sharing: null });
}
