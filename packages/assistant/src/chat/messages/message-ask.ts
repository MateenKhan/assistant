import { createContext, useContext } from 'react';

export type AskQuestion = (question: string) => void;

export const MessageAskContext = createContext<AskQuestion | null>(null);

export function useAskQuestion(): AskQuestion | null {
  return useContext(MessageAskContext);
}
