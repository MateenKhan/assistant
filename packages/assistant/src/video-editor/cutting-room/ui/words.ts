import { MS_PER_SECOND } from '../model/frames';

const SECONDS_DECIMALS = 1;

export function secondsWords(ms: number): string {
  return `${(ms / MS_PER_SECOND).toFixed(SECONDS_DECIMALS)} s`;
}
