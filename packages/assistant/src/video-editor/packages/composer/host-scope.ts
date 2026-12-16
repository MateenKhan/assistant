import { createContext, useContext } from 'react';
import { type ComposerHost, composerHost } from './host-port';

export const ComposerHostContext = createContext<ComposerHost | null>(null);

export function useComposerHost(): ComposerHost {
  return useContext(ComposerHostContext) ?? composerHost();
}
