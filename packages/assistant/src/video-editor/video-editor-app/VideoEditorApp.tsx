import { ProPrompt } from '../account/ProPrompt';
import { VideoEditor } from '../packages/video-editor';
import { ConfirmHost } from '../ui/ConfirmHost';

export function VideoEditorApp(): JSX.Element {
  return (
    <>
      <VideoEditor />
      <ProPrompt />
      <ConfirmHost />
    </>
  );
}
