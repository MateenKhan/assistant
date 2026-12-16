import { isUnlimited } from './plans';

export type WalletState = {
  allowance: number;
  allowanceUsed: number;
  bought: number;
};

export type ChargeSplit = {
  fromAllowance: number;
  fromBought: number;
};

export function allowanceLeft(state: WalletState): number {
  if (isUnlimited(state.allowance)) return state.allowance;
  return Math.max(0, state.allowance - state.allowanceUsed);
}

export function creditsAvailable(state: WalletState): number {
  return allowanceLeft(state) + Math.max(0, state.bought);
}

export function splitCharge(state: WalletState, credits: number): ChargeSplit {
  const fromAllowance = Math.min(credits, allowanceLeft(state));
  return { fromAllowance, fromBought: credits - fromAllowance };
}
