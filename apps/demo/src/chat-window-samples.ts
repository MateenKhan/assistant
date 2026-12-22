import type { ChatMessage } from '../../../packages/assistant/src/chat/messages/message-types';
import type { ChatEntry } from '../../../packages/assistant/src/chat/window/chat-entry';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = Date.now();

export const SAMPLE_CHATS: readonly ChatEntry[] = [
  { id: 'walkway', name: 'Kitchen walkway', title: 'How wide a walkway between two counters should be', lastUsedAt: NOW - 60_000 },
  { id: 'shelves', name: 'Shelf boards', title: 'Plywood or MDF for long shelves, and how thick', pinned: true, lastUsedAt: NOW - 2 * HOUR },
  { id: 'mirror', name: 'Heavy mirror', title: 'Fixings for a 20 kg mirror on a brick wall', lastUsedAt: NOW - 5 * HOUR },
  { id: 'paint', name: 'Repaint plan', title: 'One room in a weekend: order of work and drying times', lastUsedAt: NOW - DAY - HOUR },
  { id: 'lights', name: 'Desk lighting', title: 'How bright a desk lamp should be for reading', lastUsedAt: NOW - DAY - 6 * HOUR },
  { id: 'doors', name: 'Door sizes', title: 'Standard door widths and when to go wider', lastUsedAt: NOW - 4 * DAY },
  { id: 'tiles', name: 'Tile count', title: 'How many tiles for 12 square metres with 10 percent waste', lastUsedAt: NOW - 9 * DAY },
  { id: 'budget', name: 'Budget check', title: 'Where a small renovation budget usually goes', lastUsedAt: NOW - 20 * DAY },
];

const ANSWER_ONE = `A walkway between two facing counters works well at **105 to 120 cm**. Below 90 cm two people cannot pass, and an open oven door blocks the way.

### What decides the width

- **One cook:** 105 cm is enough.
- **Two cooks:** go to 120 cm so both can work back to back.
- **An appliance door opening into the walkway:** add the depth of the open door.

| Layout | Minimum | Comfortable |
| --- | --- | --- |
| One cook | 90 cm | 105 cm |
| Two cooks | 105 cm | 120 cm |
| With a wheelchair turn | 150 cm | 150 cm |

Measure from the front edge of the worktops, not from the cabinet doors. See the [planning guide](https://example.com/guides/walkways) for drawings.`;

const ANSWER_TWO = `Yes. Here is a small script that checks a list of walkways against those numbers:

\`\`\`typescript
type Walkway = { name: string; widthCm: number; cooks: 1 | 2 };

const MINIMUM = { 1: 90, 2: 105 } as const;

export function tooNarrow(walkways: Walkway[]): string[] {
  return walkways.filter((w) => w.widthCm < MINIMUM[w.cooks]).map((w) => w.name);
}
\`\`\`

It returns the names of the walkways that are below the minimum, so an empty list means every one passes.`;

export const SAMPLE_MESSAGES: readonly ChatMessage[] = [
  { id: 's1', kind: 'user', text: 'How wide should the walkway between two kitchen counters be?', at: NOW - 9 * 60_000 },
  {
    id: 's2',
    kind: 'assistant',
    text: ANSWER_ONE,
    at: NOW - 9 * 60_000 + 8000,
    model: { name: 'Demo model' },
    helpful: true,
    sources: [
      { id: 'a', title: 'Planning guide: walkways and clearances', link: 'https://example.com/guides/walkways' },
      { id: 'b', title: 'Kitchen layouts: the working triangle', link: 'https://example.com/guides/triangle' },
      { id: 'c', title: 'Accessible homes: turning circles', link: 'https://example.com/guides/turning' },
    ],
  },
  { id: 's3', kind: 'user', text: 'Can you give me that as a small check I can run on my list of rooms?', at: NOW - 2 * 60_000 },
  { id: 's4', kind: 'assistant', text: ANSWER_TWO, at: NOW - 2 * 60_000 + 6000, model: { name: 'Demo model' } },
];

const LONG_LINES = Array.from(
  { length: 40 },
  (_, index) => `Room ${index + 1}: walkway ${88 + ((index * 7) % 40)} cm, ${index % 3 === 0 ? 'two cooks' : 'one cook'}, door opens ${index % 2 === 0 ? 'in' : 'out'}`,
);

export const LONG_QUESTION: ChatMessage = {
  id: 's3',
  kind: 'user',
  text: `Here is my list of rooms. Which walkways are too narrow, and what is the cheapest way to fix each one?\n\n${LONG_LINES.join('\n')}`,
  at: NOW - 2 * 60_000,
};

export const SAMPLE_ANSWER =
  'For most rooms the answer is the same: keep at least 90 cm clear, and 105 cm where two people pass. Start by measuring from the front edge of the worktops. If a walkway is narrow, the cheapest fix is usually a shallower cabinet on one side, not moving a wall.';
