import { IconDragCard } from '../../packages/video-editor';
import styles from '../animate-view.module.css';
import { playSeconds } from '../animate-store';
import type { AnimateDraggable } from '../tools/animate-tool-row';
import { useTimelineDrop } from './use-timeline-drop';

export function DragCards({
  items,
  testId = 'animate-drag-cards',
}: Readonly<{ items: readonly AnimateDraggable[]; testId?: string }>): JSX.Element | null {
  const startDrag = useTimelineDrop();
  if (items.length === 0) return null;
  return (
    <div className={styles.dragCards} data-testid={testId}>
      {items.map((item) => {
        const Icon = item.icon ?? IconDragCard;
        return (
          <div
            key={item.id}
            role="button"
            tabIndex={0}
            className={styles.dragCard}
            data-lane={item.lane}
            data-testid={`animate-drag-${item.id}`}
            aria-label={`${item.name}: drag onto the timeline, or press to add at the play line`}
            title={`${item.name}, about ${item.seconds} s`}
            onPointerDown={(event) => startDrag(item, event)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') item.placeAt(playSeconds());
            }}
          >
            <span className={styles.dragCardIcon}>
              <Icon size={18} />
            </span>
            <span className={styles.dragCardName}>{item.name}</span>
          </div>
        );
      })}
    </div>
  );
}
