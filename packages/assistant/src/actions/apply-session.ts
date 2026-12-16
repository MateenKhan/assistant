import type { Change, Proposal } from './action-types';

export type UndoToken = unknown;

export interface ActionHost {
  apply(change: Change): Promise<UndoToken>;
  undo(token: UndoToken): Promise<void>;
}

export type ChangeStatus = 'pending' | 'applied' | 'dismissed' | 'undone';

export type StepFailure = { id: string; action: string; label: string; reason: string };

export type ApplyReport = {
  ok: boolean;
  applied: string[];
  undone: string[];
  failed: StepFailure | null;
  refused: string | null;
  rollbackFailures: StepFailure[];
};

export type ApplySession = {
  status(id: string): ChangeStatus | undefined;
  statuses(): Record<string, ChangeStatus>;
  applyAll(): Promise<ApplyReport>;
  approve(id: string): Promise<ApplyReport>;
  dismiss(id: string): ApplyReport;
  undo(id: string): Promise<ApplyReport>;
  undoAll(): Promise<ApplyReport>;
};

function report(fields: Partial<ApplyReport>): ApplyReport {
  const base: ApplyReport = { ok: true, applied: [], undone: [], failed: null, refused: null, rollbackFailures: [] };
  const merged = { ...base, ...fields };
  return { ...merged, ok: merged.failed === null && merged.refused === null && merged.rollbackFailures.length === 0 };
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function failureOf(change: Change, error: unknown): StepFailure {
  return { id: change.id, action: change.action, label: change.label, reason: reasonOf(error) };
}

export function createApplySession(proposal: Proposal, host: ActionHost): ApplySession {
  const changes = new Map(proposal.changes.map((change) => [change.id, change]));
  const states = new Map<string, ChangeStatus>(proposal.changes.map((change) => [change.id, 'pending']));
  const tokens = new Map<string, UndoToken>();
  const appliedOrder: string[] = [];

  function refuse(id: string, wanted: ChangeStatus): string | null {
    const state = states.get(id);
    if (state === undefined) return `There is no change "${id}" in this proposal.`;
    return state === wanted ? null : `Change "${id}" is ${state}, not ${wanted}.`;
  }

  async function applyOne(change: Change): Promise<void> {
    const token = await host.apply(change);
    tokens.set(change.id, token);
    states.set(change.id, 'applied');
    appliedOrder.push(change.id);
  }

  async function undoIds(ids: readonly string[], after: ChangeStatus): Promise<{ undone: string[]; failures: StepFailure[] }> {
    const undone: string[] = [];
    const failures: StepFailure[] = [];
    for (const id of [...ids].reverse()) {
      const change = changes.get(id) as Change;
      try {
        await host.undo(tokens.get(id));
        tokens.delete(id);
        states.set(id, after);
        appliedOrder.splice(appliedOrder.indexOf(id), 1);
        undone.push(id);
      } catch (error) {
        failures.push(failureOf(change, error));
      }
    }
    return { undone, failures };
  }

  async function applyInOrder(batch: readonly Change[]): Promise<ApplyReport> {
    const applied: string[] = [];
    for (const change of batch) {
      try {
        await applyOne(change);
        applied.push(change.id);
      } catch (error) {
        const rollback = await undoIds(applied, 'pending');
        return report({ failed: failureOf(change, error), undone: rollback.undone, rollbackFailures: rollback.failures });
      }
    }
    return report({ applied });
  }

  return {
    status: (id) => states.get(id),
    statuses: () => Object.fromEntries(states),
    applyAll: () => applyInOrder(proposal.changes.filter((change) => states.get(change.id) === 'pending')),
    approve: async (id) => {
      const refused = refuse(id, 'pending');
      return refused ? report({ refused }) : applyInOrder([changes.get(id) as Change]);
    },
    dismiss: (id) => {
      const refused = refuse(id, 'pending');
      if (refused) return report({ refused });
      states.set(id, 'dismissed');
      return report({});
    },
    undo: async (id) => {
      const refused = refuse(id, 'applied');
      if (refused) return report({ refused });
      const result = await undoIds([id], 'undone');
      return report({ undone: result.undone, rollbackFailures: result.failures });
    },
    undoAll: async () => {
      const result = await undoIds(appliedOrder, 'undone');
      return report({ undone: result.undone, rollbackFailures: result.failures });
    },
  };
}
