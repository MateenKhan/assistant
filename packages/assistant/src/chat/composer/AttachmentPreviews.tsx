import { useState } from 'react';
import { useChatWords } from '../../chat-language/use-chat-words';
import { Icon } from '../../ui/Icon';
import { IconButton } from '../../ui/IconButton';
import { MediaViewer, type MediaItem } from '../media/MediaViewer';
import { VideoStill } from '../media/VideoStill';
import type { Attachment } from './composer-settings';

export type AttachmentPreviewsProps = {
  items: readonly Attachment[];
  removeLabel: (name: string) => string;
  onRemove: (id: string) => void;
  'data-testid': string;
};

type Seen = MediaItem & { id: string };

function seenOf(items: readonly Attachment[]): Seen[] {
  return items.flatMap((item) => (item.previewUrl ? [{ id: item.id, kind: item.video ? 'video' : 'picture', name: item.name, url: item.previewUrl }] : []));
}

export function AttachmentPreviews({ items, removeLabel, onRemove, 'data-testid': testId }: AttachmentPreviewsProps) {
  const words = useChatWords();
  const [open, setOpen] = useState<number | null>(null);
  const seen = seenOf(items);
  return (
    <>
      <ul className="assistant-composer-previews" data-testid={testId}>
        {items.map((item) => (
          <li key={item.id} className="assistant-composer-preview" data-picture={item.picture || item.video || undefined} data-testid={`${testId}-${item.id}`}>
            {item.previewUrl ? (
              <button
                type="button"
                className="assistant-media-open"
                aria-label={words.say('media.open', { name: item.name })}
                data-testid={`${testId}-${item.id}-open`}
                onClick={() => setOpen(seen.findIndex((one) => one.id === item.id))}
              >
                {item.video ? (
                  <VideoStill url={item.previewUrl} className="assistant-composer-preview-picture" />
                ) : (
                  <img className="assistant-composer-preview-picture" src={item.previewUrl} alt="" decoding="async" />
                )}
              </button>
            ) : (
              <span className="assistant-composer-preview-file">
                <Icon name={item.video ? 'video' : 'file'} size={16} />
                <span className="assistant-composer-preview-name">{item.name}</span>
              </span>
            )}
            <span className="assistant-composer-preview-remove">
              <IconButton icon="close" size="small" aria-label={removeLabel(item.name)} data-testid={`${testId}-${item.id}-remove`} onPress={() => onRemove(item.id)} />
            </span>
          </li>
        ))}
      </ul>
      {open === null ? null : <MediaViewer items={seen} start={open} onClose={() => setOpen(null)} data-testid={`${testId}-view`} />}
    </>
  );
}
