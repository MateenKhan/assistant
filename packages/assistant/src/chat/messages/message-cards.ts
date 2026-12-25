import { createContext, useContext, type ReactNode } from 'react';
import type { ChatMessage } from './message-types';

export type RenderCards = (message: ChatMessage) => ReactNode;

export const MessageCardsContext = createContext<RenderCards | null>(null);

export function useRenderCards(): RenderCards | null {
  return useContext(MessageCardsContext);
}
