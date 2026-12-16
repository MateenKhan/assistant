import { devicePointerKind } from '../ui/pointer-kind';

export const PHONE_MEDIA = '(max-width: 767px)';

export function isPhoneViewport(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(PHONE_MEDIA).matches;
}

export function previewsOnThisDevice(): boolean {
  return isPhoneViewport() && devicePointerKind() === 'coarse';
}
