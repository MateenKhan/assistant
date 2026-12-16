type ClearBand = readonly [top: number, bottom: number, left: number, right: number];
type SafeArea = { readonly width: number; readonly height: number; readonly clearBandsTopToBottom: readonly ClearBand[] };
type EdgeShares = { readonly top: number; readonly bottom: number; readonly left: number; readonly right: number };

const PERCENT = 100;
const ACTION_SAFE_PERCENT = 90;
const BOTH_EDGES = 2;

const REELS: SafeArea = { width: 100, height: 100, clearBandsTopToBottom: [[14, 65, 6, 94]] };
const SHORTS: SafeArea = { width: 1080, height: 1920, clearBandsTopToBottom: [[288, 1248, 48, 888]] };

function edgeShares(area: SafeArea): EdgeShares {
  const bands = area.clearBandsTopToBottom;
  const top = Math.min(...bands.map((band) => band[0]));
  const bottom = Math.max(...bands.map((band) => band[1]));
  const left = Math.max(...bands.map((band) => band[2]));
  const right = Math.min(...bands.map((band) => band[3]));
  return { top: top / area.height, bottom: 1 - bottom / area.height, left: left / area.width, right: 1 - right / area.width };
}

export const REELS_SAFE_SHARES = edgeShares(REELS);
export const SHORTS_SAFE_SHARES = edgeShares(SHORTS);
export const ACTION_SAFE_EDGE_SHARE = (PERCENT - ACTION_SAFE_PERCENT) / BOTH_EDGES / PERCENT;
