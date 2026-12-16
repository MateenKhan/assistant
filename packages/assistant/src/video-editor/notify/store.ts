import { create } from 'zustand';

export type NoticeTone = 'error' | 'info';

export type StillTrue = () => boolean;

export interface Condition {
  holds: StillTrue;
  reads: () => readonly unknown[];
  settles?: boolean;
  tracksItsOwnSubject?: boolean;
  says?: () => string;
}

export interface Notice {
  key: string;
  tone: NoticeTone;
  text: string;
  at: number;
  condition?: Condition;
  subject?: unknown;
  opens?: true;
}

export interface NoticeSubjects {
  current: () => unknown;
  stands: (subject: unknown) => boolean;
}

let subjects: NoticeSubjects | null = null;

export function provideNoticeSubjects(lookup: NoticeSubjects): void {
  subjects = lookup;
}

function currentSubject(condition: Condition | undefined): unknown {
  if (condition?.tracksItsOwnSubject === true || subjects === null) return undefined;
  try {
    return subjects.current() ?? undefined;
  } catch {
    return undefined;
  }
}

function subjectGone(notice: Notice): boolean {
  if (notice.subject === undefined || subjects === null) return false;
  try {
    return !subjects.stands(notice.subject);
  } catch {
    return false;
  }
}

interface NotifyState {
  notices: Notice[];
  notify: (key: string, tone: NoticeTone, text: string, condition?: Condition, opens?: boolean) => void;
  dismiss: (key: string) => void;
  recheck: () => void;
  settle: () => void;
  clear: () => void;
}

const MAX_NOTICES = 3;
export const NOTICE_SETTLE_MS = 150;

const lastRead = new WeakMap<Notice, readonly unknown[]>();
const waitingOn = new WeakMap<Notice, readonly unknown[]>();
let settleTimer: ReturnType<typeof setTimeout> | null = null;

function readsOf(condition: Condition): readonly unknown[] | null {
  try {
    return condition.reads();
  } catch {
    return null;
  }
}

function same(last: readonly unknown[] | undefined, now: readonly unknown[] | null): boolean {
  if (!last || !now || last.length !== now.length) return false;
  return last.every((value, i) => Object.is(value, now[i]));
}

function holds(condition: Condition): boolean {
  try {
    return condition.holds();
  } catch {
    return true;
  }
}

function scheduleSettle(): void {
  if (settleTimer !== null) clearTimeout(settleTimer);
  settleTimer = setTimeout(() => {
    settleTimer = null;
    useNotify.getState().settle();
  }, NOTICE_SETTLE_MS);
}

function saysNow(notice: Notice, condition: Condition): string {
  if (!condition.says) return notice.text;
  try {
    return condition.says();
  } catch {
    return notice.text;
  }
}

type StandingStep = { notice: Notice | null; changed: boolean; restart: boolean };

const DROPPED: StandingStep = { notice: null, changed: true, restart: false };

function unchanged(notice: Notice): StandingStep {
  return { notice, changed: false, restart: false };
}

function awaitSettle(notice: Notice, now: readonly unknown[] | null): boolean {
  if (same(waitingOn.get(notice), now)) return false;
  if (now) waitingOn.set(notice, now);
  return true;
}

function reworded(notice: Notice, condition: Condition, now: readonly unknown[] | null): StandingStep {
  const text = saysNow(notice, condition);
  if (text === notice.text) return unchanged(notice);
  const next: Notice = { ...notice, text };
  if (now) lastRead.set(next, now);
  return { notice: next, changed: true, restart: false };
}

function standingStep(notice: Notice, settled: boolean): StandingStep {
  if (subjectGone(notice)) return DROPPED;
  const condition = notice.condition;
  const now = condition ? readsOf(condition) : null;
  if (!condition || same(lastRead.get(notice), now)) return unchanged(notice);
  if (condition.settles && !settled) {
    return { notice, changed: false, restart: awaitSettle(notice, now) };
  }
  if (now) lastRead.set(notice, now);
  if (!holds(condition)) return DROPPED;
  return reworded(notice, condition, now);
}

function stillStanding(notices: readonly Notice[], settled: boolean): Notice[] | null {
  let changed = false;
  let restart = false;
  const kept: Notice[] = [];
  for (const notice of notices) {
    const step = standingStep(notice, settled);
    if (step.notice) kept.push(step.notice);
    if (step.changed) changed = true;
    if (step.restart) restart = true;
  }
  if (restart) scheduleSettle();
  return changed ? kept : null;
}

export const useNotify = create<NotifyState>((set, get) => ({
  notices: [],
  notify: (key, tone, text, condition, opens) =>
    set((s) => {
      const subject = currentSubject(condition);
      const standing = s.notices.find((n) => n.key === key);
      const repeated = standing !== undefined && standing.tone === tone && standing.text === text;
      const notice: Notice = {
        key,
        tone,
        text,
        at: repeated ? standing.at : Date.now(),
        ...(condition ? { condition } : {}),
        ...(opens ? { opens: true as const } : {}),
        ...(subject !== undefined ? { subject } : {}),
      };
      const seen = condition ? readsOf(condition) : null;
      if (seen) lastRead.set(notice, seen);
      if (repeated) return { notices: s.notices.map((n) => (n === standing ? notice : n)) };
      const without = s.notices.filter((n) => n.key !== key);
      return { notices: [...without, notice].slice(-MAX_NOTICES) };
    }),
  dismiss: (key) => set((s) => ({ notices: s.notices.filter((n) => n.key !== key) })),
  recheck: () => {
    const before = get().notices;
    if (before.length === 0) return;
    const after = stillStanding(before, false);
    if (after) set({ notices: after });
  },
  settle: () => {
    if (settleTimer !== null) {
      clearTimeout(settleTimer);
      settleTimer = null;
    }
    const before = get().notices;
    if (before.length === 0) return;
    const after = stillStanding(before, true);
    if (after) set({ notices: after });
  },
  clear: () => set({ notices: [] }),
}));

export function recheckNotices(): void {
  useNotify.getState().recheck();
}

export function settleNotices(): void {
  useNotify.getState().settle();
}

export function notifyRefusal(key: string, text: string, condition?: Condition): void {
  try {
    useNotify.getState().notify(key, 'error', text, condition);
  } catch {
  }
}

export function notifyWarning(key: string, text: string, condition?: Condition): void {
  notifyRefusal(key, text, condition);
}

export function notifyOpening(key: string, text: string): void {
  try {
    useNotify.getState().notify(key, 'error', text, undefined, true);
  } catch {
  }
}
