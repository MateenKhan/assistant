export const VIDEO_EDITOR_ENTRY = '@airtajal/assistant/video-editor' as const;

export { BuildProbe } from './build-probe/BuildProbe';
export {
  BUILD_PROBE_FONT_FAMILY,
  BUILD_PROBE_WORKLET_LEVEL,
  runBuildProbe,
  type BuildProbeResult,
  type ProbeCheck,
} from './build-probe/run-build-probe';
export { mountVideoEditor, VideoEditor, type VideoEditorProps } from './mount/VideoEditor';
export {
  MUSIC_COMPOSER_SETTINGS,
  mountMusicComposer,
  MusicComposer,
  type MusicComposerProps,
  type MusicComposerSettings,
} from './mount/MusicComposer';
export { EDITOR_ROOT_CLASS } from './mount/editor-root';
export { STANDALONE_HOST } from './cutting-room/host/standalone';
export { DEFAULT_LOCKED_LINK, LOCKED_PLAN, OPEN_PLAN } from './cutting-room/host/plan';
export { installFetchCloud, type FetchCloudOptions } from './cutting-room/cloud/fetch-cloud';
export type {
  EditorAccount,
  EditorCloud,
  EditorGateId,
  EditorHost,
  EditorPlan,
  EditorStorage,
  LockedLink,
  VideoEditorHost,
} from './cutting-room/host/contract';
