export type GrantRule<T> = { id: string; amount: number; when: (context: T) => boolean };
export type Grant = { ref: string; amount: number };

export async function grantOnce<T>(
  rule: GrantRule<T>,
  context: T,
  scope: string,
  insertUnique: (grant: Grant) => Promise<boolean>,
): Promise<boolean> {
  if (!/^[a-z0-9_-]{1,64}$/i.test(rule.id) || !scope.trim()) throw new Error('Missing grant identity');
  if (!Number.isFinite(rule.amount) || rule.amount < 0) throw new RangeError('Invalid grant amount');
  if (rule.amount === 0 || rule.when(context) !== true) return false;
  return insertUnique({ ref: rule.id + ':' + scope, amount: rule.amount });
}
