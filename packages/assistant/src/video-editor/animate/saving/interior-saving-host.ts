import { IconButton } from '../../components/IconButton';
import { type Prompt as GatePrompt, useGateStore } from '../../cutting-room/host/account';
import { editorHost } from '../../cutting-room/host/current';
import type { UpgradePlan } from '../../cutting-room/storage/own-server';
import { IconClose, IconDownload, IconRetry } from '../../components/icons';
import { IconCloudSave, IconLocked } from '../../components/panel-icons';
import {
  installSavingHost,
  type OnlineAnswer,
  type SavingHost,
  type SavingOffer,
  savingHostInstalled,
  uploadInParts,
  xhrPartTransport,
} from '../../packages/saving';
import { animateSurface } from '../animate-surface';
import { KEEP_ONLINE_WORDS, useCloud } from '../legacy/cutting-room/cloud/cloud-state';
import { cloudDocIdOf, syncProjects } from '../legacy/cutting-room/cloud/project-sync';
import { currentProjectId } from '../legacy/cutting-room/projects/use-projects';
import { keptTakes } from '../media/media-takes';
import { flushAnimateSave } from '../project/animate-projects';
import { updateVideoClip, useVideoClips } from '../video-clips';
import { type CloudSaveOutcome, type CloudSaveSteps, type FilmSyncOutcome, saveFilmWithClips } from './clip-uploads';
import { type CloudReading, onlineAllowed, outcomeOf } from './cloud-answer';
import { type ClipStorage, clipStorage, type StorageRefusal } from './media-upload-api';
import { IconCrown } from './saving-icons';

const STORAGE_FEATURE = 'storage.file_bytes';
const UNREACHABLE_WORDS = 'Could not reach your account. The film is still saved on this device.';
const NOT_IN_PLAN_TITLE = 'Online saving is not in your plan';
const CANCELLED_WORDS = 'The upload was cancelled';

let noticeListener: (message: string) => void = () => undefined;

export function onSavingNotice(listener: (message: string) => void): () => void {
  noticeListener = listener;
  return () => {
    noticeListener = () => undefined;
  };
}

type Prompt = GatePrompt & {
  readonly message?: string;
  readonly upgradeUrl?: string | null;
  readonly upgradePlan?: UpgradePlan | null;
  readonly title?: string;
};

const PLAN_OPENERS: Readonly<Record<string, (prompt: Prompt) => void>> = {
  'sign-in': (prompt) => useGateStore.getState().show(prompt),
};

const openLocked = (): void => editorHost().plan.onLocked('film-editor');

function openPlan(prompt: Prompt): void {
  (PLAN_OPENERS[prompt.kind] ?? openLocked)(prompt);
}

const offerOf = (prompt: Prompt): SavingOffer => prompt as unknown as SavingOffer;
const promptOf = (offer: SavingOffer): Prompt => offer as unknown as Prompt;

function lockedPrompt(): Prompt {
  const { mode, quota, plansUrl } = useCloud.getState();
  if (mode === 'signed-out') return { kind: 'sign-in', feature: STORAGE_FEATURE };
  if (mode === 'unknown') return { kind: 'wait', feature: STORAGE_FEATURE };
  if (mode === 'unreachable') return { kind: 'unchecked', feature: STORAGE_FEATURE };
  if (quota !== null)
    return { kind: 'quota', feature: STORAGE_FEATURE, message: quota.message, upgradeUrl: quota.upgradeUrl ?? plansUrl, upgradePlan: null };
  return {
    kind: 'quota',
    feature: STORAGE_FEATURE,
    message: KEEP_ONLINE_WORDS,
    upgradeUrl: plansUrl,
    upgradePlan: null,
    title: NOT_IN_PLAN_TITLE,
  };
}

const reading = (): CloudReading => {
  const { mode, quota } = useCloud.getState();
  return { mode, quota };
};

async function saveFilm(): Promise<FilmSyncOutcome> {
  await flushAnimateSave();
  const before = reading();
  await syncProjects();
  return outcomeOf(before, reading());
}

async function documentId(): Promise<string | null> {
  const id = currentProjectId();
  return id === null ? null : cloudDocIdOf(id);
}

function setMediaId(clipIds: readonly string[], mediaId: string): void {
  for (const clipId of clipIds) updateVideoClip(clipId, (clip) => ({ ...clip, mediaId }));
}

const CLOUD_SAVE_STEPS: CloudSaveSteps<ClipStorage> = {
  saveFilm,
  documentId,
  clips: () => useVideoClips.getState().clips,
  takes: keptTakes,
  storage: (id) => clipStorage(id),
  upload: (file, storage, onProgress, signal) =>
    uploadInParts({ blob: file.blob, name: file.name, mime: file.mime, storage, transport: xhrPartTransport, onProgress, signal }),
  setMediaId,
};

function storageOffer(refusal: StorageRefusal): SavingOffer {
  const { message, upgradeUrl, upgradePlan } = refusal;
  return offerOf({ kind: 'quota', feature: STORAGE_FEATURE, message, upgradeUrl: upgradeUrl ?? useCloud.getState().plansUrl, upgradePlan });
}

const failedAnswer = (message: string): OnlineAnswer => ({ ok: false, refusal: { kind: 'failed', message } });

const ANSWERS: { readonly [Kind in CloudSaveOutcome['kind']]: (outcome: Extract<CloudSaveOutcome, { kind: Kind }>) => OnlineAnswer } = {
  saved: () => ({ ok: true }),
  'film-refused': ({ outcome }) =>
    outcome === 'unreachable'
      ? failedAnswer(UNREACHABLE_WORDS)
      : { ok: false, refusal: { kind: 'needs-plan', offer: offerOf(lockedPrompt()) } },
  'needs-plan': ({ refusal }) => ({ ok: false, refusal: { kind: 'needs-plan', offer: storageOffer(refusal) } }),
  failed: ({ message }) => failedAnswer(message),
  cancelled: () => failedAnswer(CANCELLED_WORDS),
};

function answerOf(outcome: CloudSaveOutcome): OnlineAnswer {
  return (ANSWERS[outcome.kind] as (each: CloudSaveOutcome) => OnlineAnswer)(outcome);
}

const INTERIOR_SAVING_HOST: SavingHost = {
  saveToDevice: async () => {
    const film = await animateSurface().film();
    film.saveFile(JSON.stringify(film.current()), film.fileName());
  },
  saveOnline: async (_item, progress, signal) => answerOf(await saveFilmWithClips(CLOUD_SAVE_STEPS, progress, signal)),
  entitlement: () => (onlineAllowed(useCloud.getState().mode) ? { allowed: true } : { allowed: false, offer: offerOf(lockedPrompt()) }),
  watchEntitlement: (listener) => useCloud.subscribe(listener),
  refreshEntitlement: () => {
    if (!onlineAllowed(useCloud.getState().mode)) void syncProjects();
  },
  openPlan: (offer) => openPlan(promptOf(offer)),
  notice: (message) => noticeListener(message),
  parts: () => ({
    IconButton,
    icons: { close: IconClose, crown: IconCrown, lock: IconLocked, cloud: IconCloudSave, device: IconDownload, retry: IconRetry },
  }),
};

export function installInteriorSaving(): void {
  if (!savingHostInstalled()) installSavingHost(INTERIOR_SAVING_HOST);
}
