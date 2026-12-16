export const EDITOR_ROOT_CLASS = 'airtajal-video-editor';

const claimed: HTMLElement[] = [];

export function claimLayerTarget(element: HTMLElement): () => void {
  claimed.push(element);
  return () => {
    const at = claimed.lastIndexOf(element);
    if (at >= 0) claimed.splice(at, 1);
  };
}

export function layerTarget(): HTMLElement {
  return claimed.at(-1) ?? document.body;
}
