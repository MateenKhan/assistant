export type CallContext = {
  userId: string | null;
  planId: string;
  deviceId?: string;
  ipPrefix?: string;
  ownKey: boolean;
  provider: string;
  model: string;
};

export type CallUsage = {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
  cached?: boolean;
};

export type RefusalCode = 'daily_limit' | 'monthly_cap' | 'no_credits' | 'limits_unavailable';

export type LimitDecision =
  | { allowed: true; remaining: number | 'unlimited' }
  | { allowed: false; code: RefusalCode; resetsAt?: string; scope?: string };

export type CallCharge = {
  credits: number;
};

export interface CallGate {
  beforeCall(context: CallContext): Promise<LimitDecision>;
  afterCall(context: CallContext, usage: CallUsage): Promise<CallCharge>;
}

export const OPEN_GATE: CallGate = {
  beforeCall: async () => ({ allowed: true, remaining: 'unlimited' }),
  afterCall: async () => ({ credits: 0 }),
};
