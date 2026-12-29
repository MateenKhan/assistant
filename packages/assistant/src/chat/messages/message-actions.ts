import { createContext, useContext } from 'react';

export type MessageActions = {
  readonly onFeedback?: (messageId: string, helpful: boolean | null, note?: string) => void;
  readonly retryOnDownvote?: boolean;
  readonly feedbackBusy?: boolean;
  readonly feedbackFailedId?: string;
  readonly feedbackReasons?: readonly string[];
  readonly onAnswerAgain?: (messageId: string) => void;
  readonly onEditQuestion?: (messageId: string, text: string) => void;
};

const NO_ACTIONS: MessageActions = {};

export const MessageActionsContext = createContext<MessageActions>(NO_ACTIONS);

export function useMessageActions(): MessageActions {
  return useContext(MessageActionsContext);
}
