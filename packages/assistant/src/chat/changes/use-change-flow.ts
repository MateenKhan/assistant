import { useCallback, useReducer, useRef, useState } from 'react';
import type { Change, Proposal } from '../../actions/action-types';
import type { ApplyReport, ApplySession, ChangeStatus } from '../../actions/apply-session';
import type { ChangeFocus, DisplayStatus, FailureNote } from './change-types';

const SESSION_VIEW: Readonly<Record<ChangeStatus, DisplayStatus>> = {
  pending: 'waiting',
  applied: 'applied',
  dismissed: 'dismissed',
  undone: 'undone',
};

export type ChangeFlow = {
  readonly busy: boolean;
  readonly previewing: string | null;
  readonly failure: FailureNote | null;
  status(id: string): DisplayStatus;
  approve(id: string): void;
  dismiss(id: string): void;
  undo(id: string): void;
  keep(): void;
  approveAll(): void;
  undoAll(): void;
};

function noteOf(report: ApplyReport): FailureNote | null {
  if (!report.failed) return null;
  return { failed: report.failed, rolledBack: report.undone.length, rollbackFailed: report.rollbackFailures.length };
}

export function useChangeFlow(proposal: Proposal, session: ApplySession, preview: boolean, onFocus?: ChangeFocus): ChangeFlow {
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<FailureNote | null>(null);
  const previewing = useRef<string | null>(null);
  const queue = useRef<string[]>([]);

  const changeOf = useCallback((id: string): Change | undefined => proposal.changes.find((change) => change.id === id), [proposal]);

  const run = useCallback(
    async (work: () => Promise<ApplyReport> | ApplyReport): Promise<ApplyReport> => {
      setBusy(true);
      try {
        const report = await work();
        if (report.failed) setFailure(noteOf(report));
        return report;
      } finally {
        setBusy(false);
        redraw();
      }
    },
    [],
  );

  const previewNext = useCallback(async (): Promise<void> => {
    while (queue.current.length > 0) {
      const id = queue.current.shift() as string;
      if (session.status(id) !== 'pending') continue;
      const change = changeOf(id);
      if (change) onFocus?.(change);
      setFailure(null);
      const report = await run(() => session.approve(id));
      if (report.failed) {
        queue.current = [];
        return;
      }
      previewing.current = id;
      redraw();
      return;
    }
  }, [changeOf, onFocus, run, session]);

  const approve = useCallback(
    (id: string): void => {
      const change = changeOf(id);
      if (change) onFocus?.(change);
      setFailure(null);
      if (preview) {
        queue.current = [id];
        void previewNext();
        return;
      }
      void run(() => session.approve(id));
    },
    [changeOf, onFocus, preview, previewNext, run, session],
  );

  const approveAll = useCallback((): void => {
    setFailure(null);
    if (preview) {
      queue.current = proposal.changes.map((change) => change.id).filter((id) => session.status(id) === 'pending');
      void previewNext();
      return;
    }
    const first = proposal.changes.find((change) => session.status(change.id) === 'pending');
    if (first) onFocus?.(first);
    void run(() => session.applyAll());
  }, [onFocus, preview, previewNext, proposal, run, session]);

  const keep = useCallback((): void => {
    previewing.current = null;
    redraw();
    void previewNext();
  }, [previewNext]);

  const undo = useCallback(
    (id: string): void => {
      const wasPreview = previewing.current === id;
      if (wasPreview) previewing.current = null;
      void run(() => session.undo(id)).then(() => (wasPreview ? previewNext() : undefined));
    },
    [previewNext, run, session],
  );

  const dismiss = useCallback(
    (id: string): void => {
      void run(() => session.dismiss(id));
    },
    [run, session],
  );

  const undoAll = useCallback((): void => {
    previewing.current = null;
    queue.current = [];
    void run(() => session.undoAll());
  }, [run, session]);

  const status = (id: string): DisplayStatus => {
    if (previewing.current === id) return 'previewing';
    const state = session.status(id) ?? 'pending';
    if (state === 'pending' && failure?.failed.id === id) return 'failed';
    return SESSION_VIEW[state];
  };

  return { busy, previewing: previewing.current, failure, status, approve, dismiss, undo, keep, approveAll, undoAll };
}
