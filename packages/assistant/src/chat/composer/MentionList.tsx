import { useChatWords } from '../../chat-language/use-chat-words';
import type { MentionItem } from './composer-settings';

export type MentionListProps = {
  id: string;
  items: readonly MentionItem[];
  active: number;
  onChoose: (item: MentionItem) => void;
  'data-testid': string;
};

export function MentionList({ id, items, active, onChoose, 'data-testid': testId }: MentionListProps) {
  const words = useChatWords();
  return (
    <ul className="assistant-mention-list" id={id} role="listbox" aria-label={words.say('mention.list')} data-testid={testId}>
      {items.map((item, index) => (
        <li
          key={item.id}
          id={`${id}-${index}`}
          role="option"
          aria-selected={index === active}
          className="assistant-mention-option"
          data-testid={`${testId}-${item.id}`}
          onMouseDown={(event) => {
            event.preventDefault();
            onChoose(item);
          }}
        >
          {item.name}
        </li>
      ))}
    </ul>
  );
}
