import type { EditorAccount, EditorGateId, EditorPlan, GateMark, LockedLink } from './contract';

export const FREE_FILM_SECONDS = 600;
export const PAID_FILM_SECONDS = 3600;

export const LOCKED_GATES: readonly EditorGateId[] = ['film-hfr-export', 'film-event-list', 'film-music-maker'];

export const LOCKED_LINK_TARGET = '_blank';
export const LOCKED_LINK_REL = 'noopener noreferrer';

function openInNewTab(url: string): void {
  if (typeof window === 'undefined') return;
  window.open(url, LOCKED_LINK_TARGET, 'noopener,noreferrer');
}

export const DEFAULT_LOCKED_LINK: LockedLink = {
  url: 'https://zelva.jugaaadi.com/app/video-editor/project?from=assistant-library',
  text: "Not in the open-source version. Available in Zelva's online editor.",
  hiddenText: 'Not in the open-source version.',
  show: true,
  open: openInNewTab,
};

export const OPEN_MARK: GateMark = { locked: false, tooltip: null, href: null };

export function lockedMark(link: LockedLink): GateMark {
  return { locked: true, tooltip: link.show ? link.text : link.hiddenText, href: link.show ? link.url : null };
}

export function lockedLinkOf(overrides: Partial<LockedLink> = {}): LockedLink {
  return { ...DEFAULT_LOCKED_LINK, ...overrides };
}

export function planOfAccount(account: EditorAccount, link: LockedLink = DEFAULT_LOCKED_LINK): EditorPlan {
  const locked = lockedMark(link);
  const markOf = (isLocked: boolean): GateMark => (isLocked ? locked : OPEN_MARK);
  const onLocked = (): void => {
    if (locked.href !== null) link.open(locked.href);
  };
  return {
    ...account,
    useMark: (id) => markOf(account.useGateLocked(id)),
    onLocked,
  };
}

const LINK_REBUILDS = new WeakMap<EditorPlan, (link: LockedLink) => EditorPlan>();

function markedPlan(plan: EditorPlan, link: LockedLink): EditorPlan {
  const locked = lockedMark(link);
  return { ...plan, useMark: (id) => (plan.useMark(id).locked ? locked : OPEN_MARK) };
}

export function planWithLink(plan: EditorPlan, link: LockedLink): EditorPlan {
  const rebuild = LINK_REBUILDS.get(plan);
  return rebuild ? rebuild(link) : markedPlan(plan, link);
}

export function fixedPlan(lockedGates: readonly EditorGateId[], seconds: number, link: LockedLink = DEFAULT_LOCKED_LINK): EditorPlan {
  const plan = linkedFixedPlan(lockedGates, seconds, link);
  LINK_REBUILDS.set(plan, (next) => fixedPlan(lockedGates, seconds, next));
  return plan;
}

function linkedFixedPlan(lockedGates: readonly EditorGateId[], seconds: number, link: LockedLink): EditorPlan {
  const locked = new Set(lockedGates);
  const isLocked = (id: EditorGateId): boolean => locked.has(id);
  const plan = planOfAccount(
    {
      passGate: (id) => {
        if (!isLocked(id)) return true;
        plan.onLocked(id);
        return false;
      },
      useGateLocked: isLocked,
      filmSecondsLimit: () => seconds,
      useFilmSecondsLimit: () => seconds,
    },
    link,
  );
  return plan;
}

export function lockedPlan(link: Partial<LockedLink> = {}): EditorPlan {
  return fixedPlan(LOCKED_GATES, FREE_FILM_SECONDS, lockedLinkOf(link));
}

export const LOCKED_PLAN: EditorPlan = lockedPlan();

export const OPEN_PLAN: EditorPlan = fixedPlan([], PAID_FILM_SECONDS);
