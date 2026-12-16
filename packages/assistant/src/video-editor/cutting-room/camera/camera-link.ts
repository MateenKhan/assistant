import { create } from 'zustand';
import type { EditorCamera, EditorHost } from '../host/contract';

type CameraLinkState = { readonly camera: EditorCamera | null };

export const useCameraLink = create<CameraLinkState>(() => ({ camera: null }));

let loading: Promise<EditorCamera | null> | null = null;

export function loadCamera(host: EditorHost): Promise<EditorCamera | null> {
  const open = host.camera;
  if (!open) return Promise.resolve(null);
  loading ??= open()
    .then((camera) => {
      useCameraLink.setState({ camera });
      return camera;
    })
    .catch(() => {
      loading = null;
      return null;
    });
  return loading;
}
