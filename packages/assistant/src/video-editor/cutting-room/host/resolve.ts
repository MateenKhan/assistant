import type { EditorHost, EditorPlan, LockedLink, VideoEditorHost } from './contract';
import { lockedLinkOf, lockedPlan, planOfAccount } from './plan';
import { STANDALONE_HOST } from './standalone';

function planOf(host: VideoEditorHost, link: LockedLink): EditorPlan {
  if (host.plan) return host.plan;
  if (host.account) return planOfAccount(host.account, link);
  return lockedPlan(link);
}

export function resolveHost(host: VideoEditorHost): EditorHost {
  const lockedLink = lockedLinkOf(host.lockedLink);
  const plan = planOf(host, lockedLink);
  return {
    ...STANDALONE_HOST,
    ...host,
    plan,
    account: plan,
    lockedLink,
    storage: { ...STANDALONE_HOST.storage, ...host.storage },
  };
}
