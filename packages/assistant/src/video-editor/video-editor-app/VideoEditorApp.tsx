import { VideoEditor } from '../packages/video-editor';
import { ConfirmHost } from '../ui/ConfirmHost';
import { PlanPrompt } from './PlanPrompt';

export function VideoEditorApp(): JSX.Element {
  return (
    <>
      <VideoEditor />
      <PlanPrompt />
      <ConfirmHost />
    </>
  );
}
