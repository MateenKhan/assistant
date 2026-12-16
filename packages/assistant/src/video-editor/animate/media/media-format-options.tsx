import { useEffect } from 'react';
import { ToggleChip, ToggleRow } from '../../components/ToggleChip';
import { FILM_RATES } from '../legacy/cutting-room/export/film-size';
import { FILM_SHAPES, shapeOf } from '../legacy/cutting-room/plain/film-shapes';
import { showSafeArea } from '../legacy/cutting-room/plain/safe-preview';
import styles from '../rows/audio-rows.module.css';
import fx from './effect-controls.module.css';
import { filmFrameSize } from './film-frame';
import { setCustomFrame, setFilmFps, setFilmShape, useAnimateMedia } from './media-store';
import { ScrubNumber } from './ScrubNumber';

/** Common frame sizes, as in Premiere's sequence presets. */
const SIZES: readonly { readonly name: string; readonly width: number; readonly height: number }[] = [
  { name: 'HD 1280 × 720', width: 1280, height: 720 },
  { name: 'Full HD 1920 × 1080', width: 1920, height: 1080 },
  { name: '4K 3840 × 2160', width: 3840, height: 2160 },
  { name: 'Vertical 1080 × 1920', width: 1080, height: 1920 },
  { name: 'Square 1080 × 1080', width: 1080, height: 1080 },
  { name: 'Portrait 1080 × 1350', width: 1080, height: 1350 },
];

const ORIGINAL_ID = 'original';

export default function MediaFormatOptions(): JSX.Element {
  const shape = useAnimateMedia((state) => state.shape);
  const custom = useAnimateMedia((state) => state.custom);
  const fps = useAnimateMedia((state) => state.fps);
  const chosen = shapeOf(shape);
  useEffect(() => {
    showSafeArea(custom ? null : chosen.safe);
  }, [chosen, custom]);
  useEffect(() => () => showSafeArea(null), []);
  return (
    <div className={styles.panel} data-testid="animate-format-options" data-shape={custom ? 'custom' : chosen.id}>
      <span className={styles.heading}>Shape for the platform</span>
      <ToggleRow testId="animate-format-shapes">
        {FILM_SHAPES.map((row) => (
          <ToggleChip
            key={row.id}
            label={row.id === ORIGINAL_ID ? 'Original (first clip)' : row.name}
            pressed={!custom && chosen.id === row.id}
            testId={`animate-format-${row.id}`}
            onClick={() => setFilmShape(row.id)}
          />
        ))}
        <ToggleChip
          label="Custom size"
          pressed={custom !== undefined}
          testId="animate-format-custom"
          onClick={() => {
            const now = filmFrameSize();
            setCustomFrame(now.width, now.height);
          }}
        />
      </ToggleRow>
      {custom && (
        <>
          <span className={styles.heading}>Frame size (pixels)</span>
          <div className={fx.row} data-testid="animate-format-size">
            <span className={fx.label}>Size</span>
            <span className={fx.fields}>
              <ScrubNumber
                label="Frame width in pixels"
                testId="animate-format-width"
                value={custom.width}
                step={2}
                digits={0}
                min={16}
                max={8192}
                onChange={(width) => setCustomFrame(width, custom.height)}
              />
              ×
              <ScrubNumber
                label="Frame height in pixels"
                testId="animate-format-height"
                value={custom.height}
                step={2}
                digits={0}
                min={16}
                max={8192}
                onChange={(height) => setCustomFrame(custom.width, height)}
              />
            </span>
            <button
              type="button"
              className={fx.reset}
              aria-label="Swap width and height"
              title="Swap width and height"
              data-testid="animate-format-swap"
              onClick={() => setCustomFrame(custom.height, custom.width)}
            >
              ⇄
            </button>
          </div>
          <ToggleRow testId="animate-format-sizes">
            {SIZES.map((size) => (
              <ToggleChip
                key={size.name}
                label={size.name}
                pressed={custom.width === size.width && custom.height === size.height}
                testId={`animate-format-size-${size.width}x${size.height}`}
                onClick={() => setCustomFrame(size.width, size.height)}
              />
            ))}
          </ToggleRow>
        </>
      )}
      <span className={styles.heading}>Frame rate</span>
      <ToggleRow testId="animate-format-fps">
        <ToggleChip
          label="Choose at export"
          pressed={fps === undefined}
          testId="animate-format-fps-auto"
          onClick={() => setFilmFps(undefined)}
        />
        {FILM_RATES.map((rate) => (
          <ToggleChip
            key={rate}
            label={`${rate} fps`}
            pressed={fps === rate}
            testId={`animate-format-fps-${rate}`}
            onClick={() => setFilmFps(rate)}
          />
        ))}
      </ToggleRow>
      <span className={styles.note}>
        {custom
          ? 'The film is cut to this frame: the outline on the picture is its edge, and anything outside it is left out of the video.'
          : chosen.safe
            ? 'The shaded edges are where the platform puts its own buttons and captions; keep words inside the clear area.'
            : 'Original: the film takes the shape of your first clip, or of the 3D view. Pick a size to fix the frame.'}
      </span>
    </div>
  );
}
