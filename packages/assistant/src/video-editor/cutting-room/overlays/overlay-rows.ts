import type { Placement } from '../placement/placement';
import { NEUTRAL_PLACEMENT } from '../placement/placement';
import { beforeAfterState, calloutArrowState, circleHighlightState, cornerFrameState, drawBeforeAfter, drawCalloutArrow, drawCircleHighlight, drawCornerFrame, drawSizeLabel, sizeLabelState } from './marks';
import { bulletListState, countdownState, drawBulletList, drawCountdown, drawFollowButton, drawLocationPin, drawLogoSting, drawPriceTag, drawProgressBar, followButtonState, locationPinState, logoStingState, priceTagState, progressBarState } from './badges';
import type { OverlayBox, OverlayDraw, OverlayState } from './overlay-paint';

export interface OverlayRow {
  readonly id: string;
  readonly name: string;
  readonly box: OverlayBox;
  readonly words: string;
  readonly sampleWords: string;
  readonly placement: Placement;
  readonly draw: OverlayDraw;
  readonly state: OverlayState;
}

const WIDE: OverlayBox = { width: 1600, height: 900 };

const placed = (scalePercent: number, x = 0, y = 0): Placement => ({ ...NEUTRAL_PLACEMENT, scalePercent, x, y });

export const OVERLAY_ROWS: readonly OverlayRow[] = [
  { id: 'callout-arrow', name: 'Callout arrow', box: { width: 1000, height: 500 }, words: 'Soft-close drawer', placement: placed(60), sampleWords: 'Drawer', draw: drawCalloutArrow, state: calloutArrowState },
  { id: 'circle-highlight', name: 'Circle highlight', box: { width: 600, height: 660 }, words: 'Look here', placement: placed(45), sampleWords: 'Here', draw: drawCircleHighlight, state: circleHighlightState },
  { id: 'price-tag', name: 'Price tag', box: { width: 800, height: 300 }, words: 'From 45,000', placement: placed(40, 0, 0.2), sampleWords: '45,000', draw: drawPriceTag, state: priceTagState },
  { id: 'size-label', name: 'Size label', box: { width: 1000, height: 240 }, words: '6 ft 2 in', placement: placed(60), sampleWords: '6 ft 2 in', draw: drawSizeLabel, state: sizeLabelState },
  { id: 'progress-bar', name: 'Progress bar', box: { width: 1000, height: 180 }, words: 'Step 2 of 5', placement: placed(80, 0, 0.35), sampleWords: 'Step 2 of 5', draw: drawProgressBar, state: progressBarState },
  { id: 'countdown', name: 'Countdown', box: { width: 500, height: 500 }, words: '3', placement: placed(40), sampleWords: '3', draw: drawCountdown, state: countdownState },
  { id: 'follow-button', name: 'Follow button', box: { width: 700, height: 220 }, words: 'Follow', placement: placed(45, 0, 0.3), sampleWords: 'Follow', draw: drawFollowButton, state: followButtonState },
  { id: 'location-pin', name: 'Location pin', box: { width: 900, height: 340 }, words: 'Living room', placement: placed(50), sampleWords: 'Hall', draw: drawLocationPin, state: locationPinState },
  { id: 'before-after', name: 'Before and after', box: WIDE, words: 'Before\nAfter', placement: placed(100), sampleWords: 'Old\nNew', draw: drawBeforeAfter, state: beforeAfterState },
  { id: 'logo-sting', name: 'Logo sting', box: { width: 800, height: 420 }, words: 'Your brand', placement: placed(55), sampleWords: 'Your brand', draw: drawLogoSting, state: logoStingState },
  { id: 'bullet-list', name: 'Bullet list', box: { width: 900, height: 600 }, words: 'Solid ply\nSoft-close hinges\nMade to measure', placement: placed(60), sampleWords: 'Solid ply', draw: drawBulletList, state: bulletListState },
  { id: 'corner-frame', name: 'Corner frame', box: WIDE, words: 'Kitchen', placement: placed(100), sampleWords: 'Kitchen', draw: drawCornerFrame, state: cornerFrameState },
];

const ROW_BY_ID = new Map(OVERLAY_ROWS.map((row) => [row.id, row]));

export function overlayRow(id: string): OverlayRow | undefined {
  return ROW_BY_ID.get(id);
}
