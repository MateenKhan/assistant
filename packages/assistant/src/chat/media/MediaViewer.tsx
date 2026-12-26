import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { useChatWords } from '../../chat-language/use-chat-words';
import { IconButton } from '../../ui/IconButton';
import { useBackCloses } from '../window/use-back-closes';
import type { MediaKind } from './media-kind';
import { VideoPlayer } from './VideoPlayer';
import '../window/window-tokens.css';
import './media.css';

export type MediaItem = { readonly kind: MediaKind; readonly name: string; readonly url: string };

export type MediaViewerProps = {
  items: readonly MediaItem[];
  start: number;
  onClose: () => void;
  'data-testid': string;
};

const STEPS: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1 };

function onPhone(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true;
}

export function MediaViewer({ items, start, onClose, 'data-testid': testId }: MediaViewerProps) {
  const words = useChatWords();
  const dialog = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState(start);
  const item = items[at];
  const gone = item === undefined;
  useBackCloses(onPhone(), onClose);
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return undefined;
    if (typeof element.showModal === 'function') element.showModal();
    else element.setAttribute('open', '');
    element.focus();
    return () => element.close?.();
  }, []);
  useEffect(() => {
    if (gone) onClose();
  }, [gone]);
  if (!item) return null;

  const go = (step: number): void => setAt((at + step + items.length) % items.length);
  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>): void => {
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }
    const step = STEPS[event.key];
    if (step === undefined || items.length < 2 || event.target instanceof HTMLVideoElement) return;
    event.preventDefault();
    go(words.direction === 'rtl' ? -step : step);
  };
  const onPress = (event: MouseEvent<HTMLDialogElement>): void => {
    event.stopPropagation();
    if (event.target instanceof HTMLElement && event.target.dataset.empty !== undefined) onClose();
  };

  return (
    <dialog
      ref={dialog}
      className="assistant-media-view"
      tabIndex={-1}
      aria-label={item.name}
      data-testid={testId}
      onKeyDown={onKeyDown}
      onClick={onPress}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="assistant-media-view-bar">
        <span className="assistant-media-view-name" dir="auto">
          {item.name}
        </span>
        <IconButton icon="close" aria-label={words.say('media.close')} data-testid={`${testId}-close`} onPress={onClose} />
      </div>
      <div className="assistant-media-view-stage" data-empty="">
        {item.kind === 'video' ? (
          <VideoPlayer key={item.url} name={item.name} url={item.url} startsNow data-testid={`${testId}-video`} />
        ) : (
          <img className="assistant-media-view-picture" src={item.url} alt={item.name} decoding="async" referrerPolicy="no-referrer" data-testid={`${testId}-picture`} />
        )}
      </div>
      {items.length > 1 ? (
        <div className="assistant-media-view-steps">
          <span className="assistant-arrow">
            <IconButton icon="back" aria-label={words.say('media.previous')} data-testid={`${testId}-previous`} onPress={() => go(-1)} />
          </span>
          <span className="assistant-media-view-place" role="status" data-testid={`${testId}-place`}>
            {words.say('media.place', { at: String(at + 1), of: String(items.length) })}
          </span>
          <span className="assistant-arrow">
            <IconButton icon="forward" aria-label={words.say('media.next')} data-testid={`${testId}-next`} onPress={() => go(1)} />
          </span>
        </div>
      ) : null}
    </dialog>
  );
}
