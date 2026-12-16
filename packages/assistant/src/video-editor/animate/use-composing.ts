import { useComposerUi } from '../packages/composer';

export const COMPOSER_TOOL_ID = 'composer';

export function useComposing(toolInUse: boolean): boolean {
  const trackPicked = useComposerUi((state) => state.selectedTrackId !== null);
  const recording = useComposerUi((state) => state.phase !== 'idle');
  return toolInUse || trackPicked || recording;
}
