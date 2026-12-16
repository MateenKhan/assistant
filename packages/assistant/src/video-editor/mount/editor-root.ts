export const EDITOR_ROOT_CLASS = 'airtajal-video-editor';

let target: HTMLElement | null = null;

export function setLayerTarget(element: HTMLElement | null): void {
  target = element;
}

export function layerTarget(): HTMLElement {
  return target ?? document.body;
}
