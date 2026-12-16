import { savingParts } from './host-port';
import { ProgressRing } from './ProgressRing';
import styles from './saving.module.css';
import { batchFinished, failedUploads, keepPageOpen } from './upload-queue';
import { retryUpload, useUploads } from './uploads';

const KEEP_OPEN_WORDS = 'Uploading. Keep this page open until it finishes.';

export function UploadCorner(): JSX.Element | null {
  const queue = useUploads();
  if (queue.uploads.length === 0 || batchFinished(queue)) return null;
  const failed = failedUploads(queue);
  const { IconButton, icons } = savingParts();
  return (
    <span className={styles.corner} data-testid="saving-upload">
      {failed.length > 0 ? (
        <IconButton
          icon={icons.retry}
          label={`Upload failed: ${failed[0].message ?? ''} Try again`}
          testId="saving-upload-retry"
          onClick={() => failed.forEach((each) => retryUpload(each.id))}
        />
      ) : (
        <ProgressRing percent={queue.percent} label="Uploading" testId="saving-upload-ring" />
      )}
      {keepPageOpen(queue) && (
        <span className={styles.keepOpen} role="status" data-testid="saving-keep-open">
          {KEEP_OPEN_WORDS}
        </span>
      )}
    </span>
  );
}
