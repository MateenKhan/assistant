import { create } from 'zustand';
import type { UpgradePlan } from '../storage/own-server';
import type { CloudStorage } from './sync-rules';

export type CloudMode = 'unknown' | 'signed-out' | 'device' | 'online' | 'unreachable';

export type PlanPrompt = { readonly message: string; readonly upgradeUrl: string | null; readonly linkWords?: string };

export const QUOTA_CODE = 'quota_exceeded';

export const SAVING_NEEDS_PLAN = 'saving_needs_plan';

export const PLAN_REFUSALS: ReadonlySet<string | null> = new Set([QUOTA_CODE, SAVING_NEEDS_PLAN]);

type PlanRefusal = { readonly message: string; readonly upgradeUrl: string | null; readonly upgradePlan: UpgradePlan | null };

export function planPromptOf(refusal: PlanRefusal): PlanPrompt {
  const plan = refusal.upgradePlan;
  if (!plan) return { message: refusal.message, upgradeUrl: refusal.upgradeUrl };
  return { message: `Keep this online with ${plan.name} for ${plan.priceLabel}.`, upgradeUrl: plan.checkoutUrl, linkWords: `Get ${plan.name}` };
}

type CloudState = {
  readonly mode: CloudMode;
  readonly storage: CloudStorage | null;
  readonly plansUrl: string | null;
  readonly notice: string | null;
  readonly quota: PlanPrompt | null;
  readonly presetsLocked: PlanPrompt | null;
};

export const useCloud = create<CloudState>(() => ({ mode: 'unknown', storage: null, plansUrl: null, notice: null, quota: null, presetsLocked: null }));

export const DEVICE_ONLY_WORDS = 'Saved on this device';

export const KEEP_ONLINE_WORDS = 'Studio and Video editor keep your projects and presets online, to open them on any device.';

export const PRESETS_DEVICE_WORDS = 'Presets are kept on this device.';

export function replacedWords(name: string): string {
  return `A newer copy of "${name}" from another device replaced the changes made here.`;
}

export function clearCloudNotice(): void {
  useCloud.setState({ notice: null });
}
