import type { CallContext, CallGate, CallUsage, LimitDecision, RefusalCode } from '../call-gate';
import { createCostTable, type CostRow } from './cost-table';
import { withDeadline } from './deadline';
import { createMemoryStore } from './memory-store';
import { isUnlimited, lowestPlan, planFor, UNLIMITED, type PlanRow } from './plans';
import { accountId, scopeKeys, type ScopeKey, type ScopeName } from './scopes';
import { NO_EXPIRY, type LimitStore } from './store';
import { allowanceLeft, creditsAvailable, splitCharge, type WalletState } from './wallet';
import {
  DAY_KEY_TTL_SECONDS,
  dayWindow,
  MONTH_KEY_TTL_SECONDS,
  monthWindow,
  nextUtcMidnight,
  nextUtcMonth,
} from './windows';

export type LimitsOptions = {
  plans: readonly PlanRow[];
  store?: LimitStore;
  costs?: readonly CostRow[];
  freePlans?: readonly string[];
  freeScopes?: readonly ScopeName[];
  paidScopes?: readonly ScopeName[];
  credits?: boolean;
  monthlyCap?: number;
  storeTimeoutMs?: number;
  keyPrefix?: string;
  now?: () => Date;
};

export type Balance = {
  allowanceLeft: number;
  bought: number;
};

export type Limits = CallGate & {
  costRank(modelId: string): number;
  addCredits(accountId: string, credits: number): Promise<number>;
  balance(context: CallContext): Promise<Balance>;
};

export const LIMIT_DEFAULTS = {
  costs: [] as readonly CostRow[],
  freePlans: ['free'] as readonly string[],
  freeScopes: ['account', 'device', 'ip'] as readonly ScopeName[],
  paidScopes: ['account'] as readonly ScopeName[],
  credits: false,
  monthlyCap: UNLIMITED,
  storeTimeoutMs: 2000,
  keyPrefix: 'assistant',
};

function refuse(code: RefusalCode, resetsAt?: Date, scope?: string): LimitDecision {
  return { allowed: false, code, ...(resetsAt ? { resetsAt: resetsAt.toISOString() } : {}), ...(scope ? { scope } : {}) };
}

export function createLimits(options: LimitsOptions): Limits {
  const settings = { ...LIMIT_DEFAULTS, ...options };
  const now = options.now ?? (() => new Date());
  const store = options.store ?? createMemoryStore({ now });
  const costs = createCostTable(settings.costs);
  const plans = settings.plans;
  lowestPlan(plans);
  const prefix = settings.keyPrefix;
  const timed = <T>(work: Promise<T>): Promise<T> => withDeadline(work, settings.storeTimeoutMs);

  const keys = {
    daily: (at: Date, key: ScopeKey) => `${prefix}:${dayWindow(at)}:messages:${key.scope}:${key.id}`,
    allowanceUsed: (at: Date, id: string) => `${prefix}:${monthWindow(at)}:credits:account:${id}`,
    bought: (id: string) => `${prefix}:bought:account:${id}`,
    spent: (at: Date) => `${prefix}:${monthWindow(at)}:spent`,
    ownKey: (at: Date, id: string) => `${prefix}:${dayWindow(at)}:own-key:account:${id}`,
  };

  async function readWallet(context: CallContext, plan: PlanRow, at: Date): Promise<WalletState> {
    const id = accountId(context);
    const [allowanceUsed, bought] = await Promise.all([
      store.read(keys.allowanceUsed(at, id)),
      store.read(keys.bought(id)),
    ]);
    return { allowance: plan.monthlyCredits ?? 0, allowanceUsed, bought };
  }

  async function countMessage(context: CallContext, plan: PlanRow, at: Date): Promise<LimitDecision> {
    if (isUnlimited(plan.messagesPerDay)) return { allowed: true, remaining: 'unlimited' };
    const free = settings.freePlans.includes(plan.planId);
    const scoped = scopeKeys(context, free ? settings.freeScopes : settings.paidScopes);
    const counts = await Promise.all(scoped.map((key) => store.increment(keys.daily(at, key), 1, DAY_KEY_TTL_SECONDS)));
    const over = scoped.find((_, index) => (counts[index] ?? 0) > plan.messagesPerDay);
    if (over) {
      await Promise.all(scoped.map((key) => store.increment(keys.daily(at, key), -1, DAY_KEY_TTL_SECONDS)));
      return refuse('daily_limit', nextUtcMidnight(at), over.scope);
    }
    const remaining = Math.min(plan.messagesPerDay, ...counts.map((count) => plan.messagesPerDay - count));
    return { allowed: true, remaining };
  }

  async function decide(context: CallContext): Promise<LimitDecision> {
    const at = now();
    const plan = planFor(plans, context.planId);
    if (!isUnlimited(settings.monthlyCap)) {
      const spent = await store.read(keys.spent(at));
      if (spent >= settings.monthlyCap) return refuse('monthly_cap', nextUtcMonth(at), 'server');
    }
    if (settings.credits && creditsAvailable(await readWallet(context, plan, at)) <= 0) {
      return refuse('no_credits', nextUtcMonth(at), 'account');
    }
    return countMessage(context, plan, at);
  }

  async function charge(context: CallContext, credits: number, at: Date): Promise<void> {
    await store.increment(keys.spent(at), credits, MONTH_KEY_TTL_SECONDS);
    if (!settings.credits) return;
    const id = accountId(context);
    const split = splitCharge(await readWallet(context, planFor(plans, context.planId), at), credits);
    if (split.fromAllowance > 0) await store.increment(keys.allowanceUsed(at, id), split.fromAllowance, MONTH_KEY_TTL_SECONDS);
    if (split.fromBought > 0) await store.increment(keys.bought(id), -split.fromBought, NO_EXPIRY);
  }

  return {
    async beforeCall(context) {
      if (context.ownKey) return { allowed: true, remaining: 'unlimited' };
      try {
        return await timed(decide(context));
      } catch {
        return refuse('limits_unavailable');
      }
    },
    async afterCall(context: CallContext, usage: CallUsage) {
      const at = now();
      if (context.ownKey) {
        await timed(store.increment(keys.ownKey(at, accountId(context)), 1, DAY_KEY_TTL_SECONDS));
        return { credits: 0 };
      }
      const credits = costs.creditsFor(context.model, usage);
      await timed(charge(context, credits, at));
      return { credits };
    },
    costRank: costs.costRank,
    addCredits: (id, credits) => timed(store.increment(keys.bought(id), credits, NO_EXPIRY)),
    async balance(context) {
      const wallet = await timed(readWallet(context, planFor(plans, context.planId), now()));
      return { allowanceLeft: allowanceLeft(wallet), bought: Math.max(0, wallet.bought) };
    },
  };
}
