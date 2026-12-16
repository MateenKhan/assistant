import { indexLane } from '../lanes/window-math';
import type { Edit } from '../model/timeline';
import { lanesOf } from '../screen/film-lanes';
import { beatTargets } from '../waves/lane-beat-marks';

const NO_NAME = (): string => '';
const NO_PICTURE = (): undefined => undefined;
const EVERY_TAKE_SOUNDS = (): boolean => true;

export function filmBeatsMs(edit: Edit): number[] {
  return beatTargets(lanesOf(edit, NO_NAME, NO_PICTURE, EVERY_TAKE_SOUNDS).map(indexLane), null);
}
