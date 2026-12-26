import { Icon } from '../../ui/Icon';
import { IconButton } from '../../ui/IconButton';
import type { Attachment } from './composer-settings';

export type AttachmentPreviewsProps = {
  items: readonly Attachment[];
  removeLabel: (name: string) => string;
  onRemove: (id: string) => void;
  'data-testid': string;
};

export function AttachmentPreviews({ items, removeLabel, onRemove, 'data-testid': testId }: AttachmentPreviewsProps) {
  return (
    <ul className="assistant-composer-previews" data-testid={testId}>
      {items.map((item) => (
        <li key={item.id} className="assistant-composer-preview" data-picture={item.picture || undefined} data-testid={`${testId}-${item.id}`}>
          {item.picture && item.previewUrl ? (
            <img className="assistant-composer-preview-picture" src={item.previewUrl} alt={item.name} decoding="async" />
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
  );
}
