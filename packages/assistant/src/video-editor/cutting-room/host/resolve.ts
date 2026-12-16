import type { EditorHost, EditorPlan, LockedLink, VideoEditorHost } from './contract';
import { DEFAULT_LOCKED_LINK, lockedLinkOf, lockedPlan, planOfAccount, planWithLink } from './plan';
import { STANDALONE_HOST } from './standalone';

function setsOwnLink(host: VideoEditorHost): boolean {
  return host.lockedLink !== undefined && host.lockedLink !== DEFAULT_LOCKED_LINK;
}

function planOf(host: VideoEditorHost, link: LockedLink): EditorPlan {
  if (host.plan) return setsOwnLink(host) ? planWithLink(host.plan, link) : host.plan;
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
