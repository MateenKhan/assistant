import { setAnimateSurface } from '../animate/animate-surface';
import { VideoPhonePicture, VideoStage } from './VideoPicture';
import { VIDEO_FILM } from './video-film';
import { VIDEO_TOOL_ROWS } from './video-tool-rows';

const TITLE = 'Video editor';

function accountIsInstalled(): void {}

export function installVideoSurface(): void {
  setAnimateSurface({
    title: TITLE,
    rows: VIDEO_TOOL_ROWS,
    Stage: VideoStage,
    Picture: VideoPhonePicture,
    PathEditor: null,
    Inspector: null,
    close: null,
    scene: false,
    linkCamera: () => Promise.resolve(),
    film: () => Promise.resolve(VIDEO_FILM),
    opensProjectAtStart: true,
    retake: null,
    ensureAccount: accountIsInstalled,
  });
}
