import { createElement, useMemo } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconClose, IconPlay, IconPlus, type IconProps, IconTick } from '../../components/EditorIcons';
import { IconDelete, IconLink } from '../../components/PanelIcons';
import type { EditorGateId, EditorShare, ShareLink as HostLink } from '../../cutting-room/host/contract';
import { editorHost, installedHost } from '../../cutting-room/host/current';
import { stopSharing, useProjectSharing } from '../../cutting-room/share/share-project';
import {
  type ShareAnchor,
  type ShareAnswer,
  type ShareButtonProps,
  type SharedItem,
  type SharedLink,
  type ShareHost,
  type ShareIcon,
  type ShareLinkCalls,
  type SharePickerProps,
  SharePop,
  type ShareRefusal,
} from '../../packages/share';
import { SuggestPicker } from '../../ui/SuggestPicker';

type IconComponent = (props: IconProps) => JSX.Element;

export type FilmShareWords = { readonly failed: string; readonly watchOnly: string };

export type FilmShareSettings = {
  readonly shareOf: () => EditorShare | null;
  readonly copy: (text: string) => Promise<boolean>;
  readonly words: FilmShareWords;
  readonly lockedGate: EditorGateId;
  readonly anchorSelector: string;
};

export const FILM_SHARE_WORDS: FilmShareWords = {
  failed: 'The link could not be made. Check the connection and try again.',
  watchOnly: 'People with the link can watch this film.',
};

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export const FILM_SHARE_SETTINGS: FilmShareSettings = {
  shareOf: () => installedHost()?.share ?? null,
  copy: copyText,
  words: FILM_SHARE_WORDS,
  lockedGate: 'film-editor',
  anchorSelector: '[data-testid="editor-share"]',
};

const iconOf = (component: IconComponent): ShareIcon => component as unknown as ShareIcon;
const componentOf = (icon: ShareIcon): IconComponent => icon as unknown as IconComponent;

function HostButton({ icon, ...rest }: ShareButtonProps): JSX.Element {
  return <IconButton icon={componentOf(icon)} {...rest} />;
}

function HostPicker({ options, ...rest }: SharePickerProps): JSX.Element {
  const list = useMemo(() => options.map((option) => ({ ...option })), [options]);
  return <SuggestPicker options={list} {...rest} />;
}

const PARTS = {
  IconButton: HostButton,
  Picker: HostPicker,
  icons: {
    close: iconOf(IconClose),
    copy: iconOf(IconLink),
    profile: iconOf(IconLink),
    add: iconOf(IconPlus),
    preview: iconOf(IconPlay),
    remove: iconOf(IconDelete),
    confirm: iconOf(IconTick),
  },
};

const failedOf = (message: string): ShareAnswer<never> => ({ ok: false, refusal: { kind: 'failed', message } });

const messageOf = (error: unknown, fallback: string): string => (error instanceof Error && error.message !== '' ? error.message : fallback);

async function asked<T>(call: () => Promise<T | null>, fallback: string): Promise<ShareAnswer<T>> {
  try {
    const value = await call();
    return value === null ? failedOf(fallback) : { ok: true, value };
  } catch (error) {
    return failedOf(messageOf(error, fallback));
  }
}

const shownOf = (link: HostLink): SharedLink => ({ role: 'view', address: link.url });

function linkCallsOf(shareOf: () => EditorShare | null, words: FilmShareWords): ShareLinkCalls {
  const made = new Map<string, HostLink>();
  const watchOnly: ShareRefusal = { kind: 'failed', message: words.watchOnly };
  const makeLink = async (item: SharedItem): Promise<SharedLink | null> => {
    const link = (await shareOf()?.createLink(item.id, item.name)) ?? null;
    if (link === null) return null;
    made.set(item.id, link);
    return shownOf(link);
  };
  const dropLink = async (item: SharedItem): Promise<true | null> => {
    const link = made.get(item.id);
    if (link === undefined) return true;
    if (!(await shareOf()?.revokeLink(link.ref))) return null;
    made.delete(item.id);
    return true;
  };
  return {
    read: async (item) => {
      const link = made.get(item.id);
      return { ok: true, value: { link: link ? shownOf(link) : null, editRefusal: watchOnly } };
    },
    setRole: (item) => asked(() => makeLink(item), words.failed),
    switchOff: (item) => asked(() => dropLink(item), words.failed),
  };
}

const noNotice = (): void => undefined;

export function filmShareHost(notice: (message: string) => void = noNotice, settings: Partial<FilmShareSettings> = {}): ShareHost {
  const chosen = { ...FILM_SHARE_SETTINGS, ...settings };
  return {
    links: linkCallsOf(chosen.shareOf, chosen.words),
    copy: chosen.copy,
    notice,
    openPlan: () => editorHost().plan.onLocked(chosen.lockedGate),
    usernameSetup: () => null,
    parts: () => PARTS,
  };
}

function shareButtonAnchor(selector: string): ShareAnchor | null {
  const rect = document.querySelector(selector)?.getBoundingClientRect();
  return rect ? { top: rect.top, bottom: rect.bottom, right: rect.right } : null;
}

export function FilmSharePopMount(): JSX.Element | null {
  const sharing = useProjectSharing((state) => state.sharing);
  const share = installedHost()?.share;
  const item = useMemo(() => (sharing ? { id: sharing.id, name: sharing.title } : null), [sharing]);
  const anchor = useMemo(() => (item ? shareButtonAnchor(FILM_SHARE_SETTINGS.anchorSelector) : null), [item]);
  if (!item || !share) return null;
  if (share.Pop) return createElement(share.Pop, { design: { id: item.id, title: item.name }, onClose: stopSharing });
  return <SharePop item={item} anchor={anchor} onClose={stopSharing} />;
}
