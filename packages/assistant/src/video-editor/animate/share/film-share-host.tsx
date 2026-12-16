import { useMemo } from 'react';
import { useSessionStore, visit } from '../../account/session-store';
import { IconButton } from '../../components/IconButton';
import { IconClose, IconPlay, IconPlus, type IconProps, IconTick } from '../../components/icons';
import { IconDelete, IconLink } from '../../components/panel-icons';
import { stopSharing, useProjectSharing } from '../../cutting-room/share/share-project';
import { sharedAnimatePage, sharedPlayPage } from '../../designs/film-link';
import { showRefusal } from '../../designs/refusal';
import type { Answer, Refusal } from '../../designs/request';
import { sharedLinkOf } from '../../designs/share-address';
import { readShareLink, revokeShareLink, type ShareLink, setShareLink } from '../../designs/share-link-api';
import {
  type LinkPage,
  type ShareAnchor,
  type ShareAnswer,
  type ShareButtonProps,
  type SharedLink,
  type ShareHost,
  type ShareIcon,
  type ShareLinkCalls,
  type ShareLinkEntry,
  type ShareLinkListCalls,
  type ShareLinkRef,
  type ShareOffer,
  type SharePickerProps,
  SharePop,
  type ShareRefusal,
} from '../../packages/share';
import { SuggestPicker } from '../../ui/SuggestPicker';
import { changeFilmLink, createFilmLink, type FilmLink, listFilmLinks, removeFilmLink } from './film-links-api';

type IconComponent = (props: IconProps) => JSX.Element;

const SHARE_BUTTON_SELECTOR = '[data-testid="editor-share"]';
const EDIT_NEEDS_PLAN_WORDS = 'Letting people edit needs a plan.';
const EDIT_NEEDS_PLAN: Refusal = { ok: false, kind: 'private-needs-plan', message: EDIT_NEEDS_PLAN_WORDS, upgradeUrl: null };

const PAGE_MAKERS: { readonly [P in LinkPage]: (ref: ShareLinkRef) => string } = { editor: sharedAnimatePage, player: sharedPlayPage };

const iconOf = (component: IconComponent): ShareIcon => component as unknown as ShareIcon;
const componentOf = (icon: ShareIcon): IconComponent => icon as unknown as IconComponent;
const offerOf = (refusal: Refusal): ShareOffer => refusal as unknown as ShareOffer;

function refusalOf(refusal: Refusal): ShareRefusal {
  if (refusal.kind === 'quota' || refusal.kind === 'private-needs-plan') {
    return { kind: 'needs-plan', message: refusal.message, offer: offerOf(refusal) };
  }
  if (refusal.kind === 'username-needed') return { kind: 'needs-username', message: refusal.message };
  return { kind: 'failed', message: refusal.message };
}

function shareAnswer<T, U>(answer: Answer<T>, map: (value: T) => U): ShareAnswer<U> {
  return answer.ok ? { ok: true, value: map(answer.value) } : { ok: false, refusal: refusalOf(answer) };
}

const shownOf = (link: ShareLink): SharedLink => ({ role: link.role, address: sharedLinkOf(link) });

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

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

const editRefusalOf = (mayEdit: boolean): ShareRefusal | null =>
  mayEdit ? null : { kind: 'needs-plan', message: EDIT_NEEDS_PLAN_WORDS, offer: offerOf(EDIT_NEEDS_PLAN) };

const entryOf = (link: FilmLink): ShareLinkEntry => ({
  id: link.id,
  role: link.role,
  ref: { username: link.username, slug: link.slug, code: link.code },
});

const linkListCalls: ShareLinkListCalls = {
  list: async (item) =>
    shareAnswer(await listFilmLinks(item.id), (value) => ({ links: value.links.map(entryOf), editRefusal: editRefusalOf(value.mayEdit) })),
  create: async (item, role) => shareAnswer(await createFilmLink(item.id, role), entryOf),
  change: async (item, id, role) => shareAnswer(await changeFilmLink(item.id, id, role), entryOf),
  remove: async (item, id) => shareAnswer(await removeFilmLink(item.id, id), () => true as const),
  address: (ref, page) => `${window.location.origin}${PAGE_MAKERS[page](ref)}`,
};

const linkCalls: ShareLinkCalls = {
  read: async (item) =>
    shareAnswer(await readShareLink(item.id), (value) => ({
      link: value.link ? shownOf(value.link) : null,
      editRefusal: value.mayEdit ? null : { kind: 'needs-plan', message: EDIT_NEEDS_PLAN_WORDS, offer: offerOf(EDIT_NEEDS_PLAN) },
    })),
  setRole: async (item, role) => shareAnswer(await setShareLink(item.id, role), shownOf),
  switchOff: async (item) => shareAnswer(await revokeShareLink(item.id), () => true as const),
};

export function filmShareHost(notice: (message: string) => void): ShareHost {
  return {
    links: linkCalls,
    linkList: linkListCalls,
    copy: copyText,
    notice,
    openPlan: (offer) => showRefusal(offer as unknown as Refusal),
    usernameSetup: () => {
      const profileUrl = useSessionStore.getState().account?.links.profileUrl ?? null;
      return profileUrl ? () => visit(profileUrl) : null;
    },
    parts: () => PARTS,
  };
}

function shareButtonAnchor(): ShareAnchor | null {
  const rect = document.querySelector(SHARE_BUTTON_SELECTOR)?.getBoundingClientRect();
  return rect ? { top: rect.top, bottom: rect.bottom, right: rect.right } : null;
}

export function FilmSharePopMount(): JSX.Element | null {
  const sharing = useProjectSharing((state) => state.sharing);
  const item = useMemo(() => (sharing ? { id: sharing.id, name: sharing.title } : null), [sharing]);
  const anchor = useMemo(() => (item ? shareButtonAnchor() : null), [item]);
  if (!item) return null;
  return <SharePop item={item} anchor={anchor} onClose={stopSharing} />;
}
