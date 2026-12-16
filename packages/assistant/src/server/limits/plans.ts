export const UNLIMITED = Number.MAX_SAFE_INTEGER;

export type PlanRow = {
  planId: string;
  messagesPerDay: number;
  monthlyCredits?: number;
};

export function isUnlimited(value: number): boolean {
  return value >= UNLIMITED || !Number.isFinite(value);
}

export function lowestPlan(rows: readonly PlanRow[]): PlanRow {
  const first = rows[0];
  if (!first) throw new Error('createLimits needs at least one plan row');
  return rows.reduce((low, row) => (row.messagesPerDay < low.messagesPerDay ? row : low), first);
}

export function planFor(rows: readonly PlanRow[], planId: string): PlanRow {
  return rows.find((row) => row.planId === planId) ?? lowestPlan(rows);
}
