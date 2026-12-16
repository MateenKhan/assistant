import { devicePointerKind } from '../ui/pointerKind';

export const PHONE_MEDIA = '(max-width: 767px)';

export function isPhoneViewport(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(PHONE_MEDIA).matches;
}

export function previewsOnThisDevice(): boolean {
  return isPhoneViewport() && devicePointerKind() === 'coarse';
}
