import { useSessionStore } from '../../cutting-room/host/account';
import { useGateStore, VIDEO_FEATURE } from '../../cutting-room/host/account';
import { SHARE_EMPTY_WORDS, useProjectSharing } from '../../cutting-room/share/share-project';
import { useNotify } from '../../notify/store';
import { pressCloud, uploadQueue } from '../../packages/saving';
import { useCloud } from '../legacy/cutting-room/cloud/cloud-state';
import { cloudDocIdOf, syncProjects } from '../legacy/cutting-room/cloud/project-sync';
import { installInteriorSaving } from '../saving/interior-saving-host';
import { type ShareStep, shareStep } from './share-step';

const NOTICE_KEY = 'designs-link';
const SAVE_WATCH_MS = 250;
const SETTLED_MODES = new Set(['signed-out', 'device', 'online']);

function savedOutcome(id: string): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setInterval(() => {
      const upload = uploadQueue().uploads.find((each) => each.id === id);
      if (upload && (upload.status === 'waiting' || upload.status === 'sending')) return;
      clearInterval(timer);
      resolve(upload?.status === 'done');
    }, SAVE_WATCH_MS);
  });
}

async function stepNow(localId: string, savedOnce: boolean): Promise<{ readonly step: ShareStep; readonly documentId: string | null }> {
  if (!SETTLED_MODES.has(useCloud.getState().mode)) await syncProjects().catch(() => undefined);
  const documentId = await cloudDocIdOf(localId).catch(() => null);
  const signedIn = useSessionStore.getState().state !== 'signed-out';
  return { step: shareStep({ signedIn, mode: useCloud.getState().mode, documentId, savedOnce }), documentId };
}

function openBox(documentId: string | null, name: string): boolean {
  if (documentId === null) return false;
  useProjectSharing.setState({ sharing: { id: documentId, title: name } });
  return true;
}

async function saveThenShare(localId: string, name: string): Promise<void> {
  installInteriorSaving();
  if (pressCloud({ id: localId, name }) !== 'started') return;
  if (!(await savedOutcome(localId))) return;
  const after = await stepNow(localId, true);
  if (after.step === 'open' && openBox(after.documentId, name)) return;
  if (after.step === 'empty') useNotify.getState().notify(NOTICE_KEY, 'info', SHARE_EMPTY_WORDS);
}

export async function shareAfterSaving(localId: string, name: string): Promise<void> {
  useProjectSharing.setState({ busy: true });
  const before = await stepNow(localId, false).finally(() => useProjectSharing.setState({ busy: false }));
  if (before.step === 'sign-in') return useGateStore.getState().show({ kind: 'sign-in', feature: VIDEO_FEATURE });
  if (before.step === 'open' && openBox(before.documentId, name)) return;
  return saveThenShare(localId, name);
}
