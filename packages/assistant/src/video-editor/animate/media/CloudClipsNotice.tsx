import { usePhoneLayout } from '../../components/tree/coarse-pointer';
import { useVideoClips } from '../video-clips';
import { useCloudClips } from './cloud-clips';
import styles from './cloud-clips-notice.module.css';

const PERCENT = 100;

function absentWords(count: number): string {
  return count === 1 ? '1 clip is not on this device' : `${count} clips are not on this device`;
}

export function CloudClipsNotice(): JSX.Element | null {
  const phone = usePhoneLayout();
  const loading = useCloudClips((state) => state.loading);
  const filesDone = useCloudClips((state) => state.filesDone);
  const filesTotal = useCloudClips((state) => state.filesTotal);
  const share = useCloudClips((state) => (state.bytesTotal > 0 ? Math.round((state.bytesDone / state.bytesTotal) * PERCENT) : 0));
  const absent = useVideoClips((state) => state.clips.filter((clip) => clip.missing === 'absent').length);
  if (!loading && absent === 0) return null;
  const words = loading
    ? `Loading clips from the cloud, ${Math.min(filesDone + 1, filesTotal)} of ${filesTotal}, ${share} %`
    : absentWords(absent);
  return (
    <div className={phone ? styles.phone : styles.desktop}>
      <p className={styles.line} data-testid="animate-cloud-clips" data-state={loading ? 'loading' : 'absent'} role="status">
        {words}
      </p>
    </div>
  );
}
