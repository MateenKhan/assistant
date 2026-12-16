import { CornerCluster } from '../../components/CornerCluster';
import { IconButton } from '../../components/IconButton';
import { IconChevronLeft } from '../../components/EditorIcons';
import { ComposerRecordButton } from './ComposerRecordButton';
import { useComposerUi } from './composer-ui';
import { leaveFullScreen, toggleClusterFold } from './full-screen-pads';

export function ComposerCornerCluster(): JSX.Element {
  const folded = useComposerUi((state) => state.fullScreenFolded);
  return (
    <CornerCluster testIdPrefix="composer-full" folded={folded} onFold={toggleClusterFold}>
      <IconButton
        icon={IconChevronLeft}
        label="Back to the normal screen"
        testId="composer-full-back"
        onClick={() => void leaveFullScreen()}
      />
      <ComposerRecordButton />
    </CornerCluster>
  );
}
