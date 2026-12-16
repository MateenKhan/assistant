export type SaveRoute = 'share' | 'download';

export type SaveDevice = { readonly canShareThisFile: boolean; readonly appleTouch: boolean };

export function chooseSaveRoute(device: SaveDevice): SaveRoute {
  return device.canShareThisFile && device.appleTouch ? 'share' : 'download';
}

const APPLE_TOUCH_PLATFORM = /^(iPhone|iPad|iPod)/;
const IPAD_DESKTOP_PLATFORM = 'MacIntel';

export function isAppleTouch(nav: Pick<Navigator, 'platform' | 'maxTouchPoints'>): boolean {
  if (APPLE_TOUCH_PLATFORM.test(nav.platform)) return true;
  return nav.platform === IPAD_DESKTOP_PLATFORM && nav.maxTouchPoints > 1;
}

export function canShareFile(nav: Navigator, file: File): boolean {
  if (typeof nav.canShare !== 'function' || typeof nav.share !== 'function') return false;
  try {
    return nav.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export function shareMimeType(blobType: string): string {
  return blobType.split(';')[0].trim();
}

export function routeFor(nav: Navigator, file: File): SaveRoute {
  return chooseSaveRoute({ canShareThisFile: canShareFile(nav, file), appleTouch: isAppleTouch(nav) });
}
