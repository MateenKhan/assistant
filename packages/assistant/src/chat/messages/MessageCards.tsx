import { useRenderCards } from './message-cards';
import type { MessageBodyProps } from './message-types';

export function MessageCards({ message, streaming }: MessageBodyProps) {
  const render = useRenderCards();
  if (!render || streaming || !message.cards || message.cards.length === 0) return null;
  return (
    <div className="assistant-message-cards" data-testid="message-cards">
      {render(message)}
    </div>
  );
}
