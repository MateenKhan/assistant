import type { Proposal } from './action-types';

export type ApprovalMode = 'ask' | 'auto' | 'full' | 'custom';
export type ApprovalRule = { readonly id: string; readonly label: string; readonly level: 'auto' | 'full' | 'always' };
export type ActionApprovals = {
  readonly rules: readonly ApprovalRule[];
  readonly resolve: (proposal: Proposal, request: string) => { id: string; confirm: (signal: AbortSignal) => unknown } | null;
};
export type ApprovalTicket = (proposal: Proposal, request: string, signal: AbortSignal) => Promise<void>;

export function createApprovalSession(config: ActionApprovals) {
  const rules = config.rules.map(rule => ({ ...rule }));
  const ids = new Set(rules.map(rule => rule.id));
  if (ids.size !== rules.length || ids.has('')) throw new Error('Approval rules need unique action IDs.');
  let chosen: { mode: ApprovalMode; ids: readonly string[] } = { mode: 'ask', ids: [] };
  const listeners = new Set<() => void>();
  let revision = 0;

  function choose(mode: ApprovalMode, custom: readonly string[] = []) {
    const selected = rules.filter(rule => {
      if (rule.level !== 'auto' && rule.level !== 'full') return false;
      return mode === 'full' || (mode === 'auto' && rule.level === 'auto') || (mode === 'custom' && custom.includes(rule.id));
    });
    revision++;
    chosen = { mode, ids: selected.map(rule => rule.id) };
    for (const listener of listeners) listener();
  }

  function ticket(): ApprovalTicket | undefined {
    if (!chosen.ids.length) return;
    const issued = revision;
    let used = false;
    return async (proposal, request, signal) => {
      if (used) return;
      used = true;
      if (issued !== revision || signal.aborted || proposal.changes.length !== 1 || proposal.assumptions.length || proposal.openQuestions.length) return;
      const target = config.resolve(proposal, request);
      if (!target || issued !== revision || signal.aborted || !chosen.ids.includes(target.id)) return;
      await target.confirm(signal);
    };
  }

  return {
    rules, choose, ticket,
    current: () => chosen,
    invalidate: () => { revision++; },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
export type ApprovalSession = ReturnType<typeof createApprovalSession>;
