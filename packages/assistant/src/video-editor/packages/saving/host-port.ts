import type { ComponentType } from 'react';

export type SavingItem = { readonly id: string; readonly name: string };

declare const SAVING_OFFER: unique symbol;
export type SavingOffer = { readonly [SAVING_OFFER]: true };

export type SavingRefusal =
  | { readonly kind: 'needs-plan'; readonly offer: SavingOffer }
  | { readonly kind: 'failed'; readonly message: string };

export type OnlineAnswer = { readonly ok: true } | { readonly ok: false; readonly refusal: SavingRefusal };

export type SavingEntitlement = { readonly allowed: true } | { readonly allowed: false; readonly offer: SavingOffer };

export type ByteProgress = (sentBytes: number, totalBytes: number) => void;

export type SavingIconProps = { readonly size?: number };

export type SavingIcon = (props: SavingIconProps) => JSX.Element;

export type SavingButtonProps = {
  readonly icon: SavingIcon;
  readonly label: string;
  readonly testId: string;
  readonly onClick: () => void;
};

export type SavingParts = {
  readonly IconButton: ComponentType<SavingButtonProps>;
  readonly icons: {
    readonly close: SavingIcon;
    readonly crown: SavingIcon;
    readonly lock: SavingIcon;
    readonly cloud: SavingIcon;
    readonly device: SavingIcon;
    readonly retry: SavingIcon;
  };
};

export type SavingHost = {
  readonly saveToDevice: (item: SavingItem) => Promise<void>;
  readonly saveOnline: (item: SavingItem, progress: ByteProgress, signal?: AbortSignal) => Promise<OnlineAnswer>;
  readonly entitlement: () => SavingEntitlement;
  readonly watchEntitlement: (listener: () => void) => () => void;
  readonly refreshEntitlement: () => void;
  readonly openPlan: (offer: SavingOffer) => void;
  readonly notice: (message: string) => void;
  readonly parts: () => SavingParts;
};

let installed: SavingHost | null = null;

export function installSavingHost(host: SavingHost): void {
  installed = host;
}

export function savingHostInstalled(): boolean {
  return installed !== null;
}

export function savingHost(): SavingHost {
  if (!installed) throw new Error('Saving has no host: call installSavingHost first');
  return installed;
}

export function savingParts(): SavingParts {
  return savingHost().parts();
}
