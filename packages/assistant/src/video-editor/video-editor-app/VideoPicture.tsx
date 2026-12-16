import type { CSSProperties } from 'react';
import animateStyles from '../animate/animate-view.module.css';
import { AnimateVideoPicture } from '../animate/AnimateVideoPicture';
import { useAnimate } from '../animate/animate-store';
import { useAnimateMedia } from '../animate/media/media-store';
import phoneStyles from '../animate/phone/animate-phone.module.css';
import { usePlayClock } from '../composer-app/play-clock';
import { shapeOf } from '../cutting-room/plain/film-shapes';
import { ComposerStageSlot } from '../packages/composer';
import { TextPictureSlot } from '../packages/text';

const WIDE_RATIO = 16 / 9;

function useFrameLook(): CSSProperties {
  const shape = useAnimateMedia((state) => state.shape);
  const size = shapeOf(shape).size;
  const ratio = size ? size.width / size.height : WIDE_RATIO;
  return { aspectRatio: String(ratio), '--frame-ratio': ratio } as CSSProperties;
}

function ThirdsGrid(): JSX.Element | null {
  const thirds = useAnimate((state) => state.thirds);
  if (!thirds) return null;
  return (
    <svg className={animateStyles.thirdsGrid} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <line x1="33.33" y1="0" x2="33.33" y2="100" />
      <line x1="66.67" y1="0" x2="66.67" y2="100" />
      <line x1="0" y1="33.33" x2="100" y2="33.33" />
      <line x1="0" y1="66.67" x2="100" y2="66.67" />
    </svg>
  );
}

function FilmPicture({ stageClass }: Readonly<{ stageClass: string }>): JSX.Element {
  usePlayClock();
  const look = useFrameLook();
  return (
    <div className={stageClass} data-testid="animate-stage">
      <div className={animateStyles.pictureFrame} style={look}>
        <AnimateVideoPicture />
        <TextPictureSlot />
        <ThirdsGrid />
      </div>
      <ComposerStageSlot />
    </div>
  );
}

export function VideoStage(): JSX.Element {
  return <FilmPicture stageClass={animateStyles.stage} />;
}

export function VideoPhonePicture(): JSX.Element {
  return <FilmPicture stageClass={phoneStyles.stage} />;
}
