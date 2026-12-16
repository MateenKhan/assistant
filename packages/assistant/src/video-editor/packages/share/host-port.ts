import type { ComponentType } from 'react';

export type ShareRole = 'view' | 'edit';

export type ShareLinkRole = ShareRole | 'preview';

export type LinkPage = 'editor' | 'player';

export type SharedItem = { readonly id: string; readonly name: string };

export type SharedLink = { readonly role: ShareRole; readonly address: string };

declare const SHARE_OFFER: unique symbol;
export type ShareOffer = { readonly [SHARE_OFFER]: true };

export type ShareRefusal =
  | { readonly kind: 'needs-plan'; readonly message: string; readonly offer: ShareOffer }
  | { readonly kind: 'needs-username'; readonly message: string }
  | { readonly kind: 'failed'; readonly message: string };

export type ShareAnswer<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly refusal: ShareRefusal };

export type LinkReading = { readonly link: SharedLink | null; readonly editRefusal: ShareRefusal | null };

export type ShareLinkCalls = {
  readonly read: (item: SharedItem) => Promise<ShareAnswer<LinkReading>>;
  readonly setRole: (item: SharedItem, role: ShareRole) => Promise<ShareAnswer<SharedLink>>;
  readonly switchOff: (item: SharedItem) => Promise<ShareAnswer<true>>;
};

export type ShareLinkRef = { readonly username: string; readonly slug: string; readonly code: string };

export type ShareLinkEntry = { readonly id: string; readonly role: ShareLinkRole; readonly ref: ShareLinkRef };

export type LinkListReading = { readonly links: readonly ShareLinkEntry[]; readonly editRefusal: ShareRefusal | null };

export type ShareLinkListCalls = {
  readonly list: (item: SharedItem) => Promise<ShareAnswer<LinkListReading>>;
  readonly create: (item: SharedItem, role: ShareLinkRole) => Promise<ShareAnswer<ShareLinkEntry>>;
  readonly change: (item: SharedItem, id: string, role: ShareLinkRole) => Promise<ShareAnswer<ShareLinkEntry>>;
  readonly remove: (item: SharedItem, id: string) => Promise<ShareAnswer<true>>;
  readonly address: (ref: ShareLinkRef, page: LinkPage) => string;
};

export type SharePerson = { readonly address: string; readonly name: string; readonly role: ShareRole };

export type SharePeople = {
  readonly list: (item: SharedItem) => Promise<ShareAnswer<readonly SharePerson[]>>;
  readonly invite: (item: SharedItem, address: string, role: ShareRole) => Promise<ShareAnswer<SharePerson>>;
  readonly change: (item: SharedItem, address: string, role: ShareRole) => Promise<ShareAnswer<SharePerson>>;
  readonly remove: (item: SharedItem, address: string) => Promise<ShareAnswer<true>>;
};

declare const SHARE_ICON: unique symbol;
export type ShareIcon = { readonly [SHARE_ICON]: true };

export type ShareButtonProps = {
  readonly icon: ShareIcon;
  readonly label: string;
  readonly testId: string;
  readonly tone?: 'accent';
  readonly disabled?: boolean;
  readonly onClick: () => void;
};

export type SharePickerOption = { readonly value: string; readonly label: string };

export type SharePickerProps = {
  readonly label: string;
  readonly testId: string;
  readonly value: string;
  readonly options: readonly SharePickerOption[];
  readonly disabled?: boolean;
  readonly onChange: (value: string) => void;
};

export type ShareParts = {
  readonly IconButton: ComponentType<ShareButtonProps>;
  readonly Picker: ComponentType<SharePickerProps>;
  readonly icons: {
    readonly close: ShareIcon;
    readonly copy: ShareIcon;
    readonly profile: ShareIcon;
    readonly add?: ShareIcon;
    readonly preview?: ShareIcon;
    readonly remove?: ShareIcon;
    readonly confirm?: ShareIcon;
  };
};

export type LinkKindIcon = keyof ShareParts['icons'];

export type LinkKind = {
  readonly role: ShareLinkRole;
  readonly caption: string;
  readonly icon: LinkKindIcon;
  readonly lets: string;
  readonly page: LinkPage;
};

export type ShareHost = {
  readonly links: ShareLinkCalls;
  readonly linkList?: ShareLinkListCalls;
  readonly linkKinds?: readonly LinkKind[];
  readonly people?: SharePeople;
  readonly copy: (text: string) => Promise<boolean>;
  readonly notice: (message: string) => void;
  readonly openPlan: (offer: ShareOffer) => void;
  readonly usernameSetup: () => (() => void) | null;
  readonly parts: () => ShareParts;
};

let installed: ShareHost | null = null;

export function installShareHost(host: ShareHost): void {
  installed = host;
}

export function shareHostInstalled(): boolean {
  return installed !== null;
}

export function shareHost(): ShareHost {
  if (!installed) throw new Error('The share pop-up has no host: call installShareHost first');
  return installed;
}

export function shareParts(): ShareParts {
  return shareHost().parts();
}

export function hasPeopleSection(host: Pick<ShareHost, 'people'>): boolean {
  return host.people !== undefined;
}
