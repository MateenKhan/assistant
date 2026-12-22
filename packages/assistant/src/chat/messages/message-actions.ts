import { createContext, useContext } from 'react';

export type MessageActions = {
  readonly onFeedback?: (messageId: string, helpful: boolean | null) => void;
  readonly onAnswerAgain?: (messageId: string) => void;
  readonly onEditQuestion?: (messageId: string, text: string) => void;
};

const NO_ACTIONS: MessageActions = {};

export const MessageActionsContext = createContext<MessageActions>(NO_ACTIONS);

export function useMessageActions(): MessageActions {
  return useContext(MessageActionsContext);
}
