import styles from '../rows/audio-rows.module.css';

export function NoClipHint({ testId }: { readonly testId: string }): JSX.Element {
  return (
    <div className={styles.panel} data-testid={testId}>
      <span className={styles.note}>Add a video or photo with Media, then tap it on the Video lane.</span>
    </div>
  );
}
